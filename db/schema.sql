-- Tip a Chef database (Postgres on Railway). Replaces Supabase, 2026-12-11.
-- Ids are the same uuids Supabase issued, so every reference keeps working.
-- Nothing reads this database except our own server, so there is no
-- row level security: every rule lives in the API routes.
-- Apply with: node db/apply.mjs (safe to run again).

create extension if not exists pgcrypto;

-- ── Accounts ──────────────────────────────────────────────
create table if not exists users (
  id                 uuid primary key default gen_random_uuid(),
  email              text not null unique check (email = lower(email)),
  -- bcrypt ($2a$/$2b$, copied from Supabase) or scrypt (scrypt$N$r$p$salt$hash)
  password_hash      text,
  email_confirmed_at timestamptz,
  google_sub         text unique,
  apple_sub          text unique,
  full_name          text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  last_sign_in_at    timestamptz
);

-- Signed-in browsers and apps. Only a SHA-256 of the token is stored.
create table if not exists sessions (
  token_hash   text primary key,
  user_id      uuid not null references users(id) on delete cascade,
  kind         text not null default 'web' check (kind in ('web', 'app')),
  created_at   timestamptz not null default now(),
  expires_at   timestamptz not null,
  last_seen_at timestamptz not null default now()
);
create index if not exists sessions_user on sessions (user_id);

-- One-time email links. Only a SHA-256 is stored.
create table if not exists auth_tokens (
  token_hash text primary key,
  user_id    uuid not null references users(id) on delete cascade,
  purpose    text not null check (purpose in ('magic', 'signup', 'reset', 'email_change')),
  new_email  text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at    timestamptz
);

-- Outgoing account emails and failed passwords, for limits.
create table if not exists auth_email_log (
  id         bigserial primary key,
  email      text not null,
  purpose    text not null,
  created_at timestamptz not null default now()
);
create index if not exists auth_email_log_email on auth_email_log (email, created_at desc);

-- ── Chefs ─────────────────────────────────────────────────
-- chefs.id is the owner's user id. No foreign key: a deleted account keeps
-- its chef row (money records, reserved handle).
create table if not exists restaurants (
  id                 uuid primary key default gen_random_uuid(),
  google_place_id    text,
  name               text not null,
  cuisine            text,
  address            text,
  city               text,
  country            text,
  lat                double precision,
  lng                double precision,
  michelin_stars     integer,
  image_url          text,
  phone              text,
  website            text,
  rating             numeric,
  claimed            boolean not null default false,
  claim_email        text,
  stripe_account_id  text,
  owner_id           uuid,
  tip_count          integer not null default 0,
  total_tipped_cents integer not null default 0,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create table if not exists chefs (
  id                 uuid primary key default gen_random_uuid(),
  restaurant_id      uuid references restaurants(id) on delete set null,
  name               text not null check (name !~ '[<>]'),
  role               text,
  bio                text,
  image_url          text,
  michelin_stars     integer,
  years_experience   integer,
  appreciations      integer not null default 0,
  rating             numeric,
  awards             text[] not null default '{}',
  verified           boolean not null default false,
  stripe_account_id  text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  profile_id         uuid,
  slug               text unique,
  cover_url          text,
  signature_dishes   jsonb not null default '[]',
  instagram_handle   text,
  website            text,
  city               text,
  country            text,
  is_independent     boolean not null default false,
  follower_count     integer not null default 0,
  published          boolean not null default false,
  hook               text,
  goal_label         text,
  goal_target        integer default 0,
  goal_current       integer default 0,
  instagram_url      text,
  tiktok_url         text,
  youtube_url        text,
  tip_reward         text,
  cuisines           text,
  available_for_hire boolean default false,
  hire_event_types   text,
  hire_rate          text,
  hire_bio           text,
  weekly_pattern     smallint not null default 127,
  usual_hours        text,
  currency           text not null default 'EUR'
                     check (currency in ('EUR','USD','GBP','NGN','KES','GHS','ZAR','AUD','CAD','INR')),
  deleted_at         timestamptz
);
create index if not exists chefs_city on chefs (city);

-- ── Money ─────────────────────────────────────────────────
create table if not exists tips (
  id                       uuid primary key default gen_random_uuid(),
  user_id                  uuid,
  restaurant_id            uuid references restaurants(id) on delete set null,
  chef_id                  uuid references chefs(id) on delete cascade,
  amount_cents             integer not null,
  currency                 text not null default 'eur',
  message                  text,
  is_anonymous             boolean not null default false,
  stripe_payment_intent_id text,
  stripe_transfer_id       text,
  status                   text not null default 'pending'
                           check (status in ('pending','processing','completed','failed','refunded','escrowed')),
  receipt_url              text,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),
  tipper_name              text,
  stripe_payment_id        text unique,
  refunded_at              timestamptz,
  disputed_at              timestamptz
);
create index if not exists tips_chef on tips (chef_id, created_at desc);

create or replace function bump_goal_on_tip() returns trigger
language plpgsql as $$
begin
  update chefs set goal_current = goal_current + (new.amount_cents / 100)
   where id = new.chef_id and goal_target > 0;
  return new;
end;
$$;
drop trigger if exists tips_bump_goal on tips;
create trigger tips_bump_goal after insert on tips
  for each row execute function bump_goal_on_tip();

create table if not exists hire_inquiries (
  id                uuid primary key default gen_random_uuid(),
  chef_id           uuid references chefs(id) on delete cascade,
  name              text not null,
  email             text not null,
  event_type        text,
  event_date        text,
  guest_count       text,
  message           text,
  status            text default 'new' check (status in ('new', 'contacted', 'booked', 'closed')),
  created_at        timestamptz default now(),
  quote_cents       integer check (quote_cents is null or quote_cents > 0),
  quote_currency    text,
  quote_note        text,
  paid_cents        integer,
  paid_at           timestamptz,
  stripe_payment_id text unique,
  refunded_at       timestamptz,
  blocked           boolean not null default false
);
create index if not exists hire_inquiries_chef on hire_inquiries (chef_id, created_at desc);

create table if not exists messages (
  id         uuid primary key default gen_random_uuid(),
  inquiry_id uuid not null references hire_inquiries(id) on delete cascade,
  chef_id    uuid not null references chefs(id) on delete cascade,
  sender     text not null check (sender in ('chef', 'diner')),
  body       text not null check (char_length(body) between 1 and 4000),
  read_at    timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists messages_thread on messages (inquiry_id, created_at);

create table if not exists chef_blocks (
  chef_id    uuid not null references chefs(id) on delete cascade,
  email      text not null,
  created_at timestamptz not null default now(),
  primary key (chef_id, email)
);

-- ── Social ────────────────────────────────────────────────
create table if not exists reviews (
  id                uuid primary key default gen_random_uuid(),
  chef_id           uuid not null references chefs(id) on delete cascade,
  author_id         uuid,
  author_name       text not null default 'Anonymous' check (char_length(author_name) between 1 and 80),
  rating            smallint not null check (rating between 1 and 5),
  body              text check (char_length(body) <= 1500),
  source_tip_id     uuid references tips(id) on delete set null,
  source_inquiry_id uuid references hire_inquiries(id) on delete set null,
  is_published      boolean not null default false,
  created_at        timestamptz not null default now(),
  constraint reviews_needs_source check (source_tip_id is not null or source_inquiry_id is not null or is_published = false)
);
create unique index if not exists reviews_one_per_tip on reviews (source_tip_id) where source_tip_id is not null;
create unique index if not exists reviews_one_per_booking on reviews (source_inquiry_id) where source_inquiry_id is not null;
create index if not exists reviews_chef_created on reviews (chef_id, created_at desc) where is_published;

create table if not exists follows (
  follower_id uuid not null,
  chef_id     uuid not null references chefs(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (follower_id, chef_id)
);

create table if not exists posts (
  id          uuid primary key default gen_random_uuid(),
  chef_id     uuid not null references chefs(id) on delete cascade,
  title       text not null,
  body        text,
  post_type   text default 'update',
  ingredients text,
  prep_time   text,
  cook_time   text,
  servings    text,
  is_public   boolean default true,
  created_at  timestamptz default now(),
  image_url   text
);
create index if not exists posts_chef on posts (chef_id, created_at desc);

create table if not exists extras (
  id          uuid primary key default gen_random_uuid(),
  chef_id     uuid not null references chefs(id) on delete cascade,
  title       text not null,
  description text,
  price_cents integer not null default 0,
  emoji       text default '📄',
  tag         text,
  active      boolean default true,
  created_at  timestamptz default now(),
  image_url   text
);

create table if not exists chef_photos (
  id         uuid primary key default gen_random_uuid(),
  chef_id    uuid not null references chefs(id) on delete cascade,
  url        text not null,
  position   smallint not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists chef_availability (
  chef_id    uuid not null references chefs(id) on delete cascade,
  day        date not null,
  reason     text not null default 'blocked',
  note       text,
  created_at timestamptz not null default now(),
  primary key (chef_id, day)
);

create table if not exists device_tokens (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null,
  token      text not null unique,
  platform   text not null,
  tips       boolean not null default true,
  bookings   boolean not null default true,
  followers  boolean not null default false,
  product    boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists device_tokens_user on device_tokens (user_id);

create table if not exists reports (
  id          uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('chef', 'post', 'review', 'extra', 'message')),
  target_id   uuid not null,
  chef_id     uuid references chefs(id) on delete cascade,
  reason      text not null check (char_length(reason) between 1 and 60),
  details     text check (char_length(details) <= 1000),
  reporter_id uuid,
  status      text not null default 'open' check (status in ('open', 'actioned', 'dismissed')),
  created_at  timestamptz not null default now()
);

-- Older tables kept so nothing is lost in the move.
create table if not exists profiles (
  id                 uuid primary key,
  email              text not null,
  name               text,
  avatar_url         text,
  stripe_customer_id text,
  total_tipped_cents integer not null default 0,
  tip_count          integer not null default 0,
  countries_tipped   text[] not null default '{}',
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  roles              text[] not null default '{}',
  username           text,
  bio                text
);

create table if not exists notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null,
  type       text not null,
  title      text not null,
  message    text not null,
  data       jsonb not null default '{}',
  read       boolean not null default false,
  created_at timestamptz not null default now()
);

-- ── Views ─────────────────────────────────────────────────
create or replace view chef_public_stats as
select
  c.id                          as chef_id,
  c.slug,
  coalesce(r.review_count, 0)   as review_count,
  r.rating_avg,
  coalesce(f.follower_count, 0) as follower_count,
  coalesce(t.tip_count, 0)      as tip_count
from chefs c
left join (select chef_id, count(*) as review_count, round(avg(rating)::numeric, 1) as rating_avg
             from reviews where is_published group by chef_id) r on r.chef_id = c.id
left join (select chef_id, count(*) as follower_count from follows group by chef_id) f on f.chef_id = c.id
left join (select chef_id, count(*) as tip_count from tips group by chef_id) t on t.chef_id = c.id;

create or replace view chef_threads as
select
  i.id         as inquiry_id,
  i.chef_id,
  i.name       as diner_name,
  i.event_type,
  i.status,
  count(m.id)  as message_count,
  count(m.id) filter (where m.read_at is null and m.sender = 'diner') as unread_count,
  max(m.created_at) as last_at,
  (array_agg(m.body order by m.created_at desc))[1] as last_body
from hire_inquiries i
left join messages m on m.inquiry_id = i.id
group by i.id, i.chef_id, i.name, i.event_type, i.status;
