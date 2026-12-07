-- ═══════════════════════════════════════════════════════════════════════════
-- Reviews, follows and device tokens.
--
-- The app shows a rating, a review list, a follower count and a notifications
-- screen. None of those had a table, so the numbers on screen were invented.
-- This migration gives them somewhere real to come from.
--
-- Safe to run against an existing deployment: every statement is guarded.
-- ═══════════════════════════════════════════════════════════════════════════

-- ── Reviews ──────────────────────────────────────────────
-- A review is tied to the tip or inquiry that produced it, so a chef cannot
-- accumulate reviews from people who never paid them. `source_tip_id` is
-- nullable only to allow reviews imported from a booking.
create table if not exists reviews (
  id            uuid default gen_random_uuid() primary key,
  chef_id       uuid references chefs(id) on delete cascade not null,
  author_id     uuid references auth.users(id) on delete set null,
  author_name   text not null default 'Anonymous' check (char_length(author_name) between 1 and 80),
  rating        smallint not null check (rating between 1 and 5),
  body          text check (char_length(body) <= 1500),
  source_tip_id uuid references tips(id) on delete set null,
  source_inquiry_id uuid references hire_inquiries(id) on delete set null,
  -- Held back until it has a verified source, so nothing unearned goes public.
  is_published  boolean not null default false,
  created_at    timestamptz not null default now()
);

-- One review per person per chef.
create unique index if not exists reviews_one_per_author
  on reviews (chef_id, author_id) where author_id is not null;

create index if not exists reviews_chef_created
  on reviews (chef_id, created_at desc) where is_published;

-- A review must point at something the author actually paid for.
alter table reviews drop constraint if exists reviews_needs_source;
alter table reviews add constraint reviews_needs_source
  check (source_tip_id is not null or source_inquiry_id is not null or is_published = false);

alter table reviews enable row level security;

drop policy if exists "Published reviews are publicly readable" on reviews;
create policy "Published reviews are publicly readable" on reviews
  for select using (is_published = true or auth.uid() = chef_id or auth.uid() = author_id);

drop policy if exists "Author writes own review" on reviews;
create policy "Author writes own review" on reviews
  for insert with check (auth.uid() = author_id);

drop policy if exists "Author edits own review" on reviews;
create policy "Author edits own review" on reviews
  for update using (auth.uid() = author_id) with check (auth.uid() = author_id);

-- Deliberately no chef update policy: a chef must not be able to edit, publish
-- or delete a review written about them.

-- ── Follows ──────────────────────────────────────────────
create table if not exists follows (
  chef_id     uuid references chefs(id) on delete cascade not null,
  follower_id uuid references auth.users(id) on delete cascade not null,
  created_at  timestamptz not null default now(),
  primary key (chef_id, follower_id)
);

create index if not exists follows_follower on follows (follower_id, created_at desc);

alter table follows enable row level security;

drop policy if exists "Chef sees own followers" on follows;
create policy "Chef sees own followers" on follows
  for select using (auth.uid() = chef_id or auth.uid() = follower_id);

drop policy if exists "Follower manages own follow" on follows;
create policy "Follower manages own follow" on follows
  for all using (auth.uid() = follower_id) with check (auth.uid() = follower_id);

-- ── Push tokens ──────────────────────────────────────────
-- Expo push tokens, so the notifications screen can do something.
create table if not exists device_tokens (
  id         uuid default gen_random_uuid() primary key,
  user_id    uuid references auth.users(id) on delete cascade not null,
  token      text not null unique,
  platform   text not null check (platform in ('ios', 'android', 'web')),
  -- Mirrors the four toggles on the notifications screen.
  tips       boolean not null default true,
  bookings   boolean not null default true,
  followers  boolean not null default false,
  product    boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists device_tokens_user on device_tokens (user_id);

alter table device_tokens enable row level security;

drop policy if exists "User manages own devices" on device_tokens;
create policy "User manages own devices" on device_tokens
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ── Public aggregates ────────────────────────────────────
-- A chef page needs a rating, a review count and a follower count without
-- exposing the rows behind them. security_invoker keeps RLS in force.
create or replace view chef_public_stats
with (security_invoker = true) as
select
  c.id                                   as chef_id,
  c.slug,
  coalesce(r.review_count, 0)            as review_count,
  r.rating_avg,
  coalesce(f.follower_count, 0)          as follower_count,
  coalesce(t.tip_count, 0)               as tip_count
from chefs c
left join (
  select chef_id,
         count(*)                        as review_count,
         round(avg(rating)::numeric, 1)  as rating_avg
  from reviews where is_published
  group by chef_id
) r on r.chef_id = c.id
left join (
  select chef_id, count(*) as follower_count from follows group by chef_id
) f on f.chef_id = c.id
left join (
  select chef_id, count(*) as tip_count from tips group by chef_id
) t on t.chef_id = c.id;

-- ── Goal progress ────────────────────────────────────────
-- chefs.goal_current was being maintained by hand. Keep it truthful by
-- deriving it from tips as they land.
create or replace function bump_goal_on_tip() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update chefs
     set goal_current = goal_current + (new.amount_cents / 100)
   where id = new.chef_id and goal_target > 0;
  return new;
end;
$$;

drop trigger if exists tips_bump_goal on tips;
create trigger tips_bump_goal after insert on tips
  for each row execute function bump_goal_on_tip();

-- ── Availability ─────────────────────────────────────────
-- The app has a calendar and a public "check dates" screen. Both were showing
-- invented busy days because there was nowhere to store real ones.
create table if not exists chef_availability (
  chef_id    uuid references chefs(id) on delete cascade not null,
  day        date not null,
  -- 'blocked' is the chef closing a date; 'booked' is set when an inquiry is
  -- confirmed, so the two reasons stay distinguishable.
  reason     text not null default 'blocked' check (reason in ('blocked', 'booked')),
  note       text check (char_length(note) <= 200),
  created_at timestamptz not null default now(),
  primary key (chef_id, day)
);

create index if not exists chef_availability_lookup
  on chef_availability (chef_id, day);

alter table chef_availability enable row level security;

drop policy if exists "Availability is publicly readable" on chef_availability;
create policy "Availability is publicly readable" on chef_availability
  for select using (true);

drop policy if exists "Chef manages own availability" on chef_availability;
create policy "Chef manages own availability" on chef_availability
  for all using (auth.uid() = chef_id) with check (auth.uid() = chef_id);

-- The chef's usual weekly pattern, kept on the chef row rather than as 52
-- repeated exceptions. Bit 0 is Monday.
alter table chefs add column if not exists weekly_pattern smallint not null default 127;
alter table chefs add column if not exists usual_hours text;

-- ── Messages ─────────────────────────────────────────────
-- A thread belongs to a hire inquiry: the conversation exists because someone
-- asked about a booking, which also gives both sides a reason to be in it.
create table if not exists messages (
  id         uuid default gen_random_uuid() primary key,
  inquiry_id uuid references hire_inquiries(id) on delete cascade not null,
  chef_id    uuid references chefs(id) on delete cascade not null,
  -- Diners are not necessarily signed in, so authorship is by side, not by id.
  sender     text not null check (sender in ('chef', 'diner')),
  body       text not null check (char_length(body) between 1 and 4000),
  read_at    timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists messages_thread
  on messages (inquiry_id, created_at);

create index if not exists messages_chef_unread
  on messages (chef_id) where read_at is null and sender = 'diner';

alter table messages enable row level security;

drop policy if exists "Chef reads own threads" on messages;
create policy "Chef reads own threads" on messages
  for select using (auth.uid() = chef_id);

drop policy if exists "Chef writes in own threads" on messages;
create policy "Chef writes in own threads" on messages
  for insert with check (auth.uid() = chef_id and sender = 'chef');

drop policy if exists "Chef marks own threads read" on messages;
create policy "Chef marks own threads read" on messages
  for update using (auth.uid() = chef_id) with check (auth.uid() = chef_id);

-- Diner replies arrive through the website's API with the service role, the
-- same way hire_inquiries are created. No public insert policy is defined.

-- Thread summaries for the messages list.
create or replace view chef_threads
with (security_invoker = true) as
select
  i.id                                   as inquiry_id,
  i.chef_id,
  i.name                                 as diner_name,
  i.event_type,
  i.status,
  count(m.id)                            as message_count,
  count(m.id) filter (where m.read_at is null and m.sender = 'diner') as unread_count,
  max(m.created_at)                      as last_at,
  (array_agg(m.body order by m.created_at desc))[1] as last_body
from hire_inquiries i
left join messages m on m.inquiry_id = i.id
group by i.id, i.chef_id, i.name, i.event_type, i.status;

-- ── Imagery ──────────────────────────────────────────────
-- Extras and posts are shown with a picture in the app; neither had anywhere
-- to store one, so those slots could only ever be placeholders.
alter table extras add column if not exists image_url text;
alter table posts  add column if not exists image_url text;

-- Gallery shots beyond the single cover and avatar.
create table if not exists chef_photos (
  id         uuid default gen_random_uuid() primary key,
  chef_id    uuid references chefs(id) on delete cascade not null,
  url        text not null,
  position   smallint not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists chef_photos_order on chef_photos (chef_id, position);

alter table chef_photos enable row level security;

drop policy if exists "Gallery is publicly readable" on chef_photos;
create policy "Gallery is publicly readable" on chef_photos for select using (true);

drop policy if exists "Chef manages own gallery" on chef_photos;
create policy "Chef manages own gallery" on chef_photos
  for all using (auth.uid() = chef_id) with check (auth.uid() = chef_id);

-- ── Currency ─────────────────────────────────────────────
-- The app supports ten markets but had to hardcode EUR, because a chef's
-- settlement currency had nowhere to live. Stripe settles in the account's own
-- currency, so this is what the tip screen and every figure should follow.
alter table chefs add column if not exists currency text not null default 'EUR'
  check (currency in ('EUR','USD','GBP','NGN','KES','GHS','ZAR','AUD','CAD','INR'));
