import { db } from '@/lib/supabase';

// Goal columns with the names of the scorer and the assist. players has two links from goal_events
// (scorer and assist), so each one names the column it follows.
const NAMES = 'players!player_id(name), assist:players!assist_player_id(name)';
const COLUMNS = [
  `match_id, team_id, player_id, assist_player_id, goal_key, goal_no, scored_at, own_goal, added_by, ${NAMES}`,
  // A database where ui_overhaul.sql has not been run yet.
  `match_id, team_id, player_id, assist_player_id, ${NAMES}`,
  // A database without assists either.
  'match_id, team_id, player_id, players!player_id(name)',
];
// "There is no such column" and "there is no such link", in the database's own codes.
const MISSING = new Set(['42703', 'PGRST200', 'PGRST204']);

// Loads goals in the order they were saved. `where` adds the filter, e.g. (b) => b.eq('match_id', id).
export async function fetchGoals(where) {
  let last;
  for (const [i, cols] of COLUMNS.entries()) {
    const { data, error } = await where(db().from('goal_events').select(cols));
    if (!error) return (data || []).map((g, n) => (i === 0 ? g : { ...g, goal_key: `old-${g.match_id}-${n}`, goal_no: n, scored_at: null, own_goal: false }));
    last = error;
    if (!MISSING.has(error.code)) break;
  }
  throw new Error(last.message);
}

const count = (goals, id, name) => {
  const all = new Map();
  for (const g of goals) {
    if (!id(g)) continue;
    const e = all.get(id(g)) || { id: id(g), name: name(g) || 'Unknown', teamId: g.team_id, n: 0 };
    e.n += 1;
    all.set(id(g), e);
  }
  return [...all.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
};
// Own goals count for the team, never for the player.
export const topScorers = (goals) => count(goals.filter((g) => !g.own_goal), (g) => g.player_id, (g) => g.players?.name);
export const topAssists = (goals) => count(goals, (g) => g.assist_player_id, (g) => g.assist?.name);
