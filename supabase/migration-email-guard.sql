-- Email guard: refuse sign-ups whose confirmation email would bounce.
--
-- The website and the app both check addresses before signing up
-- (lib/email-check.ts), but anything can call Supabase Auth directly with the
-- public key. This hook runs inside Supabase before every new user is created,
-- so a mistyped, fake or throwaway address never gets a confirmation email.
-- Keep the domain lists in step with lib/email-check.ts.
--
-- To switch on: run this file in the SQL editor, then
-- Authentication -> Hooks -> "Before User Created" -> Postgres function
-- public.hook_before_user_created -> Enable.

create or replace function public.hook_before_user_created(event jsonb)
returns jsonb
language plpgsql
stable
as $$
declare
  email  text := lower(trim(coalesce(event #>> '{user,email}', '')));
  domain text := split_part(email, '@', 2);
  typos  jsonb := '{
    "gmial.com":"gmail.com","gmai.com":"gmail.com","gmal.com":"gmail.com","gamil.com":"gmail.com",
    "gmail.co":"gmail.com","gmail.con":"gmail.com","gmail.cm":"gmail.com","gmail.om":"gmail.com",
    "gmaill.com":"gmail.com","gnail.com":"gmail.com","gmail.comm":"gmail.com","gmali.com":"gmail.com",
    "yaho.com":"yahoo.com","yahooo.com":"yahoo.com","yahoo.co":"yahoo.com","yahoo.con":"yahoo.com",
    "hotmal.com":"hotmail.com","hotmial.com":"hotmail.com","hotmail.co":"hotmail.com","hotmail.con":"hotmail.com",
    "outlok.com":"outlook.com","outloo.com":"outlook.com","outlook.co":"outlook.com","outlook.con":"outlook.com",
    "iclod.com":"icloud.com","icloud.co":"icloud.com","icoud.com":"icloud.com","icloud.con":"icloud.com"
  }';
  disposable text[] := array[
    'mailinator.com','guerrillamail.com','10minutemail.com','tempmail.com','temp-mail.org','yopmail.com',
    'trashmail.com','sharklasers.com','getnada.com','dispostable.com','maildrop.cc','fakeinbox.com',
    'throwawaymail.com','mintemail.com','emailondeck.com','mohmal.com','tempail.com','burnermail.io','euploading.com'
  ];
  reason text;
begin
  -- Phone and OAuth sign-ups without an email are not this hook's business.
  if email = '' then
    return '{}'::jsonb;
  end if;

  if email !~ '^[a-z0-9.!#$%&''*+/=?^_`{|}~-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$'
     or email ~ '(^\.|\.@|\.\.)' then
    reason := 'Enter a full email address, like name@gmail.com.';
  elsif typos ? domain then
    reason := 'Did you mean ' || split_part(email, '@', 1) || '@' || (typos ->> domain) || '?';
  elsif domain ~ '(^|\.)(example\.(com|org|net)|test|invalid|localhost|local)$' then
    reason := 'Use an email address you can open.';
  elsif domain = any(disposable) then
    reason := 'Temporary email addresses can''t be used. Use one you''ll keep.';
  end if;

  if reason is not null then
    return jsonb_build_object('error', jsonb_build_object('http_code', 400, 'message', reason));
  end if;
  return '{}'::jsonb;
end;
$$;

-- Only Supabase Auth may call the hook.
grant execute on function public.hook_before_user_created(jsonb) to supabase_auth_admin;
revoke execute on function public.hook_before_user_created(jsonb) from authenticated, anon, public;
