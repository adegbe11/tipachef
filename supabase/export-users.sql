-- Run once in the Supabase SQL editor so the move to Railway can copy
-- accounts with their passwords (stored as bcrypt hashes, never plain text).
-- Only the service role can call it. Drop it after the move:
--   drop function public.tipachef_export_users();

create or replace function public.tipachef_export_users()
returns table (
  id uuid,
  email text,
  password_hash text,
  email_confirmed_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz,
  last_sign_in_at timestamptz,
  meta jsonb,
  deleted_at timestamptz,
  google_sub text,
  apple_sub text
)
language sql
security definer
set search_path = ''
as $$
  select
    u.id,
    u.email::text,
    u.encrypted_password::text,
    u.email_confirmed_at,
    u.created_at,
    u.updated_at,
    u.last_sign_in_at,
    u.raw_user_meta_data,
    u.deleted_at,
    (select i.provider_id from auth.identities i where i.user_id = u.id and i.provider = 'google' limit 1),
    (select i.provider_id from auth.identities i where i.user_id = u.id and i.provider = 'apple' limit 1)
  from auth.users u;
$$;

revoke all on function public.tipachef_export_users() from public, anon, authenticated;
grant execute on function public.tipachef_export_users() to service_role;
