-- Add categories support to existing notes tables
alter table notes
  add column if not exists category text not null default '';

create index if not exists notes_user_category_idx
  on notes (user_id, category, updated_at desc);
