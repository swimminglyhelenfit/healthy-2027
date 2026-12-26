-- Healthy 2027: lets your own Google script read your entries for the Sunday email.
-- Run in the SQL Editor. The result is your private code. Running it again makes a new code and stops the old one.

-- Clears the earlier version of the email, if any of it was set up.
do $$ begin
  if to_regclass('cron.job') is not null then execute 'select cron.unschedule(jobid) from cron.job where jobname = ''weekly-email'''; end if;
end $$;
drop function if exists public.send_weekly_email(boolean);
drop function if exists public.weekly_secret_ok(text);
drop table if exists public.email_log;

-- Only a scrambled copy of the code is kept, and nobody can read it through the app's address.
create table if not exists public.email_code (
  user_id uuid primary key references auth.users (id) on delete cascade,
  hash    bytea not null
);
alter table public.email_code enable row level security;
revoke all on public.email_code from public, anon, authenticated;

-- Hands over the entries, read only and without notes, to whoever has the code.
create or replace function public.weekly_entries(code text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare owner uuid;
begin
  select c.user_id into owner from public.email_code c where c.hash = sha256(convert_to(code, 'UTF8'));
  if owner is null then raise exception 'That private code is not right'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('kind', r.kind, 'id', r.id, 'data', r.data)), '[]'::jsonb) from public.records r where r.user_id = owner and r.kind <> 'notes');
end $$;
revoke all on function public.weekly_entries(text) from public, authenticated;
grant execute on function public.weekly_entries(text) to anon;

create or replace function public.new_email_code() returns text language plpgsql set search_path = '' as $$
declare code text := gen_random_uuid()::text || gen_random_uuid()::text; owner uuid;
begin
  select u.id into owner from auth.users u order by (select count(*) from public.records r where r.user_id = u.id) desc, u.created_at limit 1;
  if owner is null then raise exception 'Create your login under Authentication, Users first'; end if;
  delete from public.email_code where true;
  insert into public.email_code values (owner, sha256(convert_to(code, 'UTF8')));
  return code;
end $$;
revoke all on function public.new_email_code() from public, anon, authenticated;

select public.new_email_code() as your_private_code;
