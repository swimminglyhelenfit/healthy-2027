-- Healthy 2027: the Sunday morning email. Run once in the SQL Editor, after the weekly-email function exists.

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net;

-- Remembers which weeks were sent, so a retry never sends twice. Only the email function can use it.
create table public.email_log (
  user_id uuid not null references auth.users (id) on delete cascade,
  week    date not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, week)
);
alter table public.email_log enable row level security;
revoke all on public.email_log from anon, authenticated;
grant select, insert, delete on public.email_log to service_role;
grant select on public.records to service_role;

-- A random password shared by the schedule and the email function. Nobody needs to see or copy it.
select vault.create_secret(gen_random_uuid()::text || gen_random_uuid()::text, 'weekly_email_secret');
create function public.weekly_secret_ok(given text) returns boolean language sql security definer set search_path = '' as $$
  select exists (select 1 from vault.decrypted_secrets where name = 'weekly_email_secret' and decrypted_secret = given);
$$;
revoke all on function public.weekly_secret_ok(text) from public, anon, authenticated;
grant execute on function public.weekly_secret_ok(text) to service_role;

create function public.send_weekly_email(test boolean default false) returns bigint language sql security definer set search_path = '' as $$
  select net.http_post(
    url := 'https://xdylipufynvdpoiriyfx.supabase.co/functions/v1/weekly-email',
    body := jsonb_build_object('test', test),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-weekly-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'weekly_email_secret')),
    timeout_milliseconds := 30000);
$$;
revoke all on function public.send_weekly_email(boolean) from public, anon, authenticated;

-- Saturday 21:00, 22:00 and 23:00 UTC is Sunday morning in Melbourne. The function waits for 8 am there, summer or winter,
-- sends once, and uses the later runs only if the first one failed.
select cron.schedule('weekly-email', '0 21-23 * * 6', 'select public.send_weekly_email()');
