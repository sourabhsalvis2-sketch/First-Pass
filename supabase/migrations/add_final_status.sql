-- Adds the "final" tournament status (Final over): the final is played and its winner shows,
-- before the tournament is set to finished and moves to Past Tournaments.
alter table tournaments drop constraint if exists tournaments_status_check;
alter table tournaments add constraint tournaments_status_check
  check (status = any (array['draft'::text, 'active'::text, 'final'::text, 'finished'::text]));
