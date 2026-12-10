-- Adds organizer names to the ratings settings.
-- Run this once in the Supabase SQL editor, on BOTH the test and the production project.
-- It is safe to run more than once.

alter table public.rating_settings
  add column if not exists voter_names text[] not null default '{}';
