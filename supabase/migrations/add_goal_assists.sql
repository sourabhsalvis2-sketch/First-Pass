-- Adds the optional assist to each goal (goal_events.assist_player_id).
-- Run this once in the Supabase SQL editor. It updates every schema that has a goal_events table
-- (the app's "test" and "production" schemas, and public if the tables live there).
-- It is safe to run more than once.
-- Until it is run, the site keeps working and shows scorers without assists.

do $$
declare
  s text;
  id_type text;
begin
  for s in
    select table_schema from information_schema.tables
    where table_name = 'goal_events' and table_schema in ('test', 'production', 'public')
  loop
    -- The assist uses the same type as players.id in that schema (uuid or a number).
    select format_type(a.atttypid, a.atttypmod) into id_type
    from pg_attribute a
    where a.attrelid = format('%I.players', s)::regclass and a.attname = 'id';

    execute format(
      'alter table %I.goal_events add column if not exists assist_player_id %s references %I.players(id) on delete set null',
      s, id_type, s
    );
  end loop;
end $$;

-- Lets the site see the new column straight away.
notify pgrst, 'reload schema';
