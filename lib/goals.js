import { db } from '@/lib/supabase';

// Goal columns with the scorer's and the assist's names. players has two links from goal_events
// (scorer and assist), so each embed names the column it follows.
const WITH_ASSIST = 'match_id, team_id, player_id, assist_player_id, players!player_id(name), assist:players!assist_player_id(name)';
// The same goals without assists, for a database where add_goal_assists.sql has not been run yet.
const WITHOUT_ASSIST = 'match_id, team_id, player_id, players(name)';

// Loads goals with their assists. `where` adds the filter, e.g. (b) => b.eq('match_id', id).
// `extra` adds columns, e.g. 'matches!inner(tournament_id)'.
// If the assist column is missing, it loads the goals without assists, so pages keep their scorers
// (and a scorer saving a match never wipes goals it could not see).
export async function fetchGoals(where, extra = '') {
  const cols = (base) => (extra ? `${base}, ${extra}` : base);
  const supa = db();
  const first = await where(supa.from('goal_events').select(cols(WITH_ASSIST)));
  if (!first.error) return first.data || [];
  const fallback = await where(supa.from('goal_events').select(cols(WITHOUT_ASSIST)));
  if (fallback.error) throw new Error(fallback.error.message);
  return fallback.data || [];
}

// True when the database has the assist column (add_goal_assists.sql has been run).
export async function hasAssistColumn() {
  const { error } = await db().from('goal_events').select('assist_player_id').limit(1);
  return !error;
}
