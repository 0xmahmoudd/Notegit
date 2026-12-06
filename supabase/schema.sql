-- Notes app database schema for Supabase (Postgres + RLS)
-- Run this script in the Supabase SQL Editor.

create table notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  title text not null default '',
  content text not null default '',
  direction text not null default 'auto' check (direction in ('auto','rtl','ltr')),
  category text not null default '',
  updated_at timestamptz not null default now()
);

create table note_commits (
  id uuid primary key default gen_random_uuid(),
  note_id uuid not null references notes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  content text not null,
  message text,
  created_at timestamptz not null default now()
);

create index on notes (user_id, updated_at desc);
create index on notes (user_id, category, updated_at desc);
create index on note_commits (note_id, created_at desc);
create index on note_commits (user_id);

alter table notes enable row level security;
alter table note_commits enable row level security;

create policy "own notes" on notes
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "own commits" on note_commits
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Automatically keep notes.updated_at current on every update
create or replace function public.set_notes_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger notes_set_updated_at
  before update on notes
  for each row
  execute function public.set_notes_updated_at();
