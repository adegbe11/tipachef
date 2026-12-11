-- Safety fixes, 2026-12-11. Run after migration-launch.sql.
-- Safe to run more than once.

-- ── Reviews come only through the server ─────────────────
-- /api/reviews checks the tip was really paid before it writes a review.
-- Without these drops anyone signed in could post or edit a review directly.
drop policy if exists "Author writes own review" on reviews;
drop policy if exists "Author edits own review" on reviews;

-- ── Chefs can change a booking's status, nothing else ─────
-- Quote, price and paid fields are written by the server only.
drop policy if exists "Chef updates own hire inquiries" on hire_inquiries;
revoke update on hire_inquiries from anon, authenticated;
grant update (status) on hire_inquiries to authenticated;
create policy "Chef updates own hire inquiries" on hire_inquiries
  for update using (auth.uid() = chef_id) with check (auth.uid() = chef_id);

alter table hire_inquiries add column if not exists refunded_at timestamptz;
alter table hire_inquiries add column if not exists blocked boolean not null default false;

-- ── Money records ─────────────────────────────────────────
alter table tips add column if not exists refunded_at timestamptz;
alter table tips add column if not exists disputed_at timestamptz;

-- ── Counters and payout fields only the server sets ───────
-- A chef's own session cannot raise their tip total, mark themselves
-- verified or swap the Stripe account. The service role can.
create or replace function public.guard_chef_server_fields()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  claims text := current_setting('request.jwt.claims', true);
  protected text[] := array['goal_current', 'follower_count', 'stripe_account_id', 'verified', 'deleted_at'];
  keep jsonb;
begin
  if claims is null or claims = '' or auth.role() = 'service_role' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    keep := '{"goal_current": 0, "follower_count": 0, "stripe_account_id": null, "verified": false, "deleted_at": null}'::jsonb;
  else
    select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) into keep
    from jsonb_each(to_jsonb(old)) where key = any(protected);
  end if;

  new := jsonb_populate_record(new, keep);
  return new;
end;
$$;

drop trigger if exists guard_chef_server_fields on public.chefs;
create trigger guard_chef_server_fields
  before insert or update on public.chefs
  for each row execute function public.guard_chef_server_fields();

-- ── Deleted accounts keep their money records ─────────────
-- Deleting an account clears the profile and keeps the row, so tips and
-- paid bookings stay on file and the handle cannot be claimed again.
alter table chefs add column if not exists deleted_at timestamptz;
alter table chefs drop constraint if exists chefs_id_fkey;

-- ── Blocked diners ────────────────────────────────────────
create table if not exists chef_blocks (
  chef_id    uuid references chefs(id) on delete cascade not null,
  email      text not null,
  created_at timestamptz not null default now(),
  primary key (chef_id, email)
);
alter table chef_blocks enable row level security;
drop policy if exists "Chef reads own blocks" on chef_blocks;
create policy "Chef reads own blocks" on chef_blocks for select using (auth.uid() = chef_id);

-- ── Reports can point at a message thread ────────────────
alter table reports drop constraint if exists reports_target_type_check;
alter table reports add constraint reports_target_type_check
  check (target_type in ('chef', 'post', 'review', 'extra', 'message'));
