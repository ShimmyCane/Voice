-- Voice 0.6: family database tables (Family Supabase project, prefix voice_).
-- Access follows the family pattern: signed-in family members only (no anon access).
-- Profile names are first names only. No surnames, schools, places or health details.
-- Campaign-mode saves are not included yet; they need a definition first.

create table if not exists public.voice_profiles (
  id uuid primary key default gen_random_uuid(),
  name text not null,                       -- first name only
  avatar text,
  color text,
  created_at timestamptz not null default now()
);

create table if not exists public.voice_stories (
  id text primary key,                      -- matches stories/<id>.js
  title text not null,
  lang text not null default 'en',
  group_id text,
  current_version integer,
  updated_at timestamptz not null default now()
);

create table if not exists public.voice_versions (
  id uuid primary key default gen_random_uuid(),
  story_id text not null references public.voice_stories(id) on delete cascade,
  version integer not null,
  script jsonb not null,                    -- the lines, as in stories/<id>.js
  voice text,
  audio_path text,                          -- object path in bucket voice-audio
  timings jsonb,                            -- word timings, from the maker
  status text not null default 'waiting'
    check (status in ('waiting', 'making', 'ready', 'failed')),
  note text,
  created_at timestamptz not null default now(),
  unique (story_id, version)
);

create table if not exists public.voice_notes (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references public.voice_profiles(id) on delete set null,
  story_id text references public.voice_stories(id) on delete cascade,
  line_no integer,
  body text not null,
  status text not null default 'open' check (status in ('open', 'done')),
  created_at timestamptz not null default now()
);

alter table public.voice_profiles enable row level security;
alter table public.voice_stories enable row level security;
alter table public.voice_versions enable row level security;
alter table public.voice_notes enable row level security;

create policy "Authenticated can manage voice_profiles"
  on public.voice_profiles for all to authenticated using (true) with check (true);
create policy "Authenticated can manage voice_stories"
  on public.voice_stories for all to authenticated using (true) with check (true);
create policy "Authenticated can manage voice_versions"
  on public.voice_versions for all to authenticated using (true) with check (true);
create policy "Authenticated can manage voice_notes"
  on public.voice_notes for all to authenticated using (true) with check (true);

-- Private audio bucket (MP3 files). Signed-in read and write only.
insert into storage.buckets (id, name, public)
values ('voice-audio', 'voice-audio', false)
on conflict (id) do nothing;

create policy "Authenticated can read voice-audio"
  on storage.objects for select to authenticated
  using (bucket_id = 'voice-audio');
create policy "Authenticated can write voice-audio"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'voice-audio');

-- Registry rows, as for the other apps.
insert into public.app_table_registry (app, object_name, object_type, access, repo, description) values
  ('voice', 'voice_profiles', 'table', 'owner', 'ShimmyCane/Voice', 'Voice: a profile per phone or child (first name), e.g. Jimmy.'),
  ('voice', 'voice_stories', 'table', 'owner', 'ShimmyCane/Voice', 'Voice: one row per story (id matches stories/<id>.js).'),
  ('voice', 'voice_versions', 'table', 'owner', 'ShimmyCane/Voice', 'Voice: each version of a story (text, voice, audio path, word timings). Never overwritten.'),
  ('voice', 'voice_notes', 'table', 'owner', 'ShimmyCane/Voice', 'Voice: notes for improvement, with open or done status.');
