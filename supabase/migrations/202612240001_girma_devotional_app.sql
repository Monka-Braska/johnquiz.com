-- Girma — daily devotional & Bible study app
-- Optional cloud layer. The app is local-first: everything works on-device
-- without Supabase. When the VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
-- environment variables are set, Supabase Auth handles accounts and each
-- signed-in user's progress is synced as a private JSON snapshot.
--
-- Security notes:
--   * Row Level Security is enabled and every policy restricts rows to the
--     authenticated owner (auth.uid() = user_id).
--   * The browser only receives the anon (publishable) key. Never expose a
--     service_role / secret key through VITE_ variables.

create table if not exists public.user_snapshots (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.user_snapshots is
  'Private per-user Girma progress snapshot (devotionals, plans, quizzes, prayers, notes, settings). Synced from the local-first client.';

create index if not exists user_snapshots_updated_at_idx
  on public.user_snapshots (updated_at desc);

alter table public.user_snapshots enable row level security;

-- Remove any prior policies so this migration is idempotent.
drop policy if exists "Users can read their own snapshot" on public.user_snapshots;
drop policy if exists "Users can insert their own snapshot" on public.user_snapshots;
drop policy if exists "Users can update their own snapshot" on public.user_snapshots;
drop policy if exists "Users can delete their own snapshot" on public.user_snapshots;

create policy "Users can read their own snapshot"
  on public.user_snapshots
  for select
  to authenticated
  using (auth.uid() = user_id);

create policy "Users can insert their own snapshot"
  on public.user_snapshots
  for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Users can update their own snapshot"
  on public.user_snapshots
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own snapshot"
  on public.user_snapshots
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- Least-privilege grants. Anonymous visitors (guest mode) never touch the
-- cloud; guests keep their data in localStorage only.
revoke all on public.user_snapshots from public, anon, authenticated;
grant select, insert, update, delete on public.user_snapshots to authenticated;
grant all on public.user_snapshots to service_role;

notify pgrst, 'reload schema';
