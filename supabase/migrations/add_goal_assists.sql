-- Adds the optional assist to each goal. Safe to run more than once.
alter table goal_events add column if not exists assist_player_id uuid references players(id) on delete set null;
