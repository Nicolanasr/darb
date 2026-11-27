-- Run this in your Supabase SQL Editor to enable cloud accounts, uploaded spots, bookmarks, comments, and GPX storage.

create table if not exists public.spots (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  region text not null,
  category text not null check (category in ('hiking', '4x4', 'camping')),
  difficulty text not null check (difficulty in ('Easy', 'Moderate', 'Hard')),
  distance_km numeric not null default 0,
  elevation_gain_m integer not null default 0,
  clearance_note text,
  description text not null default '',
  image_url text,
  ig_handle text,
  ig_post_url text,
  elevation_profile jsonb,
  landmarks jsonb,
  center jsonb not null,
  coordinates jsonb not null,
  gpx_storage_path text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.spots enable row level security;

create policy "Spots are publicly readable"
  on public.spots for select
  using (true);

create policy "Authenticated users can insert spots"
  on public.spots for insert
  to authenticated
  with check (auth.uid() = created_by);

create policy "Users can delete own spots"
  on public.spots for delete
  to authenticated
  using (auth.uid() = created_by);

-- Bookmarks per user
create table if not exists public.bookmarks (
  user_id uuid not null references auth.users(id) on delete cascade,
  spot_id text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, spot_id)
);

alter table public.bookmarks enable row level security;

create policy "Users read own bookmarks"
  on public.bookmarks for select
  to authenticated
  using (auth.uid() = user_id);

create policy "Users insert own bookmarks"
  on public.bookmarks for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Users delete own bookmarks"
  on public.bookmarks for delete
  to authenticated
  using (auth.uid() = user_id);

-- Trail condition reports & comments
create table if not exists public.spot_comments (
  id uuid primary key default gen_random_uuid(),
  spot_id text not null,
  user_id uuid references auth.users(id) on delete set null,
  author text not null,
  condition text not null check (condition in ('Clear', 'Muddy', 'Snow', 'Blocked')),
  text text not null,
  created_at timestamptz not null default now()
);

alter table public.spot_comments enable row level security;

create policy "Comments are publicly readable"
  on public.spot_comments for select
  using (true);

create policy "Authenticated users can post comments"
  on public.spot_comments for insert
  to authenticated
  with check (auth.uid() = user_id);

-- Storage bucket for raw uploaded .gpx files
insert into storage.buckets (id, name, public)
values ('gpx-files', 'gpx-files', true)
on conflict (id) do nothing;

create policy "GPX files are publicly readable"
  on storage.objects for select
  using (bucket_id = 'gpx-files');

create policy "Authenticated users can upload GPX files"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'gpx-files');
