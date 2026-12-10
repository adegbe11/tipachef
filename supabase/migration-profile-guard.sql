-- Profile guard, added 2026-12-10 after every chef name was overwritten with a script.
--
-- A chef's profile text can only be created or changed by that chef's own
-- signed-in session. Requests made with the service-role key or the anon key
-- can still move the counters and the Stripe id the server manages, but not
-- the name, handle, bio, photos or anything else a visitor sees.
-- Direct database sessions (the dashboard SQL editor, migrations) carry no
-- request claims and are not affected.

create or replace function public.guard_chef_profile()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  claims text := current_setting('request.jwt.claims', true);
  uid uuid := auth.uid();
  server_managed text[] := array['goal_current', 'follower_count', 'updated_at', 'stripe_account_id'];
begin
  if claims is null or claims = '' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if uid is distinct from new.id then
      raise exception 'Only the chef can create this profile' using errcode = '42501';
    end if;
    return new;
  end if;

  if (to_jsonb(new) - server_managed) is distinct from (to_jsonb(old) - server_managed)
     and uid is distinct from old.id then
    raise exception 'Only the chef can change this profile' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists guard_chef_profile on public.chefs;
create trigger guard_chef_profile
  before insert or update on public.chefs
  for each row execute function public.guard_chef_profile();

-- Names are plain text.
alter table public.chefs drop constraint if exists chefs_name_plain_text;
alter table public.chefs add constraint chefs_name_plain_text check (name !~ '[<>]');
