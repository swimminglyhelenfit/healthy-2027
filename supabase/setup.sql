-- Healthy 2027: private storage for workouts, streaks, notes and screenshots.
-- Run once in the Supabase SQL Editor.

create table public.records (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  kind       text        not null check (kind in ('days', 'sessions', 'notes', 'settings')),
  id         text        not null,
  data       jsonb       not null,
  updated_at timestamptz not null,
  synced_at  timestamptz not null default now(),
  primary key (user_id, kind, id)
);
create index records_synced on public.records (user_id, synced_at);

-- Only a signed-in person can reach the table, and only their own rows.
alter table public.records enable row level security;
revoke all on public.records from anon, authenticated;
grant select, insert, update, delete on public.records to authenticated;
create policy "own records only" on public.records for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- The newest edit wins, whichever order edits arrive in.
create function public.keep_newest() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then return null; end if;
  new.synced_at := clock_timestamp();
  return new;
end $$;
create trigger keep_newest before insert or update on public.records for each row execute function public.keep_newest();

-- A private folder for watch screenshots, one subfolder per person.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('shots', 'shots', false, 5242880, array['image/jpeg']);
create policy "own screenshots only" on storage.objects for all to authenticated
  using (bucket_id = 'shots' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'shots' and (storage.foldername(name))[1] = (select auth.uid())::text);
