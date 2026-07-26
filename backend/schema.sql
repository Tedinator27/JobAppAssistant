-- Run this in your Supabase project's SQL editor

create table public.profiles (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid references auth.users(id) on delete cascade unique not null,
  resume     text,
  linkedin   text,
  github     text,
  updated_at timestamptz default now()
);

create table public.applications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid references auth.users(id) on delete cascade not null,
  kind       text not null,
  company    text,
  role       text,
  output     text not null,
  created_at timestamptz default now()
);

alter table public.profiles enable row level security;
alter table public.applications enable row level security;

-- Policies: even though the API currently uses the service-role key (which
-- bypasses RLS), these give the database itself a backstop so that a future
-- bug or route that forgets a user_id filter can't leak or corrupt another
-- user's data. If/when routes are switched to a user-scoped client (using
-- the caller's JWT instead of the service key), these become the actual
-- enforcement mechanism rather than just a backstop.

create policy "profiles: select own"
  on public.profiles for select
  using (auth.uid() = user_id);

create policy "profiles: insert own"
  on public.profiles for insert
  with check (auth.uid() = user_id);

create policy "profiles: update own"
  on public.profiles for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "profiles: delete own"
  on public.profiles for delete
  using (auth.uid() = user_id);

create policy "applications: select own"
  on public.applications for select
  using (auth.uid() = user_id);

create policy "applications: insert own"
  on public.applications for insert
  with check (auth.uid() = user_id);

create policy "applications: update own"
  on public.applications for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "applications: delete own"
  on public.applications for delete
  using (auth.uid() = user_id);
