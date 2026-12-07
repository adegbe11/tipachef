-- Tip a Chef: launch migration.
-- Run once in the Supabase SQL editor. Safe to run again: every statement
-- checks before it changes anything.

-- ── Currency ─────────────────────────────────────────────
-- Tips and bookings are charged in the chef's own currency. Until this column
-- exists every chef falls back to EUR.
alter table chefs add column if not exists currency text not null default 'EUR';
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'chefs_currency_allowed') then
    alter table chefs add constraint chefs_currency_allowed
      check (currency in ('EUR','USD','GBP','NGN','KES','GHS','ZAR','AUD','CAD','INR'));
  end if;
end $$;

-- ── Goal progress: exactly one trigger ───────────────────
-- schema.sql and migration-social.sql each added a trigger that adds a tip
-- to goal_current. With both present every tip counted twice.
create or replace function bump_goal_on_tip() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update chefs
     set goal_current = goal_current + (new.amount_cents / 100)
   where id = new.chef_id and goal_target > 0;
  return new;
end;
$$;

drop trigger if exists on_tip_created on tips;
drop trigger if exists tips_bump_goal on tips;
create trigger tips_bump_goal after insert on tips
  for each row execute function bump_goal_on_tip();

-- ── Reviews: one per payment ─────────────────────────────
create unique index if not exists reviews_one_per_tip
  on reviews (source_tip_id) where source_tip_id is not null;
create unique index if not exists reviews_one_per_booking
  on reviews (source_inquiry_id) where source_inquiry_id is not null;

-- ── Paid bookings ────────────────────────────────────────
-- A chef prices a request (quote), the diner pays through /pay/<id>, and the
-- webhook marks it paid.
alter table hire_inquiries add column if not exists quote_cents       integer;
alter table hire_inquiries add column if not exists quote_currency    text;
alter table hire_inquiries add column if not exists quote_note        text;
alter table hire_inquiries add column if not exists paid_cents        integer;
alter table hire_inquiries add column if not exists paid_at           timestamptz;
alter table hire_inquiries add column if not exists stripe_payment_id text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'hire_inquiries_quote_positive') then
    alter table hire_inquiries add constraint hire_inquiries_quote_positive
      check (quote_cents is null or quote_cents > 0);
  end if;
end $$;

create unique index if not exists hire_inquiries_payment
  on hire_inquiries (stripe_payment_id) where stripe_payment_id is not null;

-- ── Reserved handles ─────────────────────────────────────
-- tipachef.com/<handle> must not collide with a site page. NOT VALID keeps
-- any existing row as it is and checks every new or changed one.
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'chefs_slug_not_reserved') then
    alter table chefs add constraint chefs_slug_not_reserved check (
      slug not in ('about','admin','api','app','app-return','auth','blog','cheap-private-chef','chef','chefs','contact','cuisine','dashboard','embed','for-chefs','forgot-password','help','login','logout','og','onboarding','pay','personal-chef','privacy','private-chef','private-chef-for-birthday','private-chef-for-dinner-party','private-chef-for-two','private-chef-for-wedding','qr','reset-password','robots.txt','search','settings','signin','signup','sitemap.xml','support','team','terms','tip','tip-guide','tipachef','tipping','tips','tutorial','www')
      and slug not like 'private-chef%'
      and slug not like 'cheap-private-chef%'
    ) not valid;
  end if;
end $$;

-- ── Reports ──────────────────────────────────────────────
-- Anyone can flag a chef page, post, review or extra (App Store guideline
-- 1.2). Written and read only by the server, so no policies are defined.
create table if not exists reports (
  id          uuid default gen_random_uuid() primary key,
  target_type text not null check (target_type in ('chef', 'post', 'review', 'extra')),
  target_id   uuid not null,
  chef_id     uuid references chefs(id) on delete cascade,
  reason      text not null check (char_length(reason) between 1 and 60),
  details     text check (char_length(details) <= 1000),
  reporter_id uuid references auth.users(id) on delete set null,
  status      text not null default 'open' check (status in ('open', 'actioned', 'dismissed')),
  created_at  timestamptz not null default now()
);

create index if not exists reports_open on reports (created_at desc) where status = 'open';

alter table reports enable row level security;
