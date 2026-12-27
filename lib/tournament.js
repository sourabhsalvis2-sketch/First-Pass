import { createHash } from 'crypto';
import { cache } from 'react';
import { db } from './supabase';
import { withColors } from './colors';
import { fetchGoals } from './goals';
import { inOrder } from './matches';
import { getRules } from './rules';
import { finalResult } from './final';

const rows = async (query) => {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data || [];
};

// Every tournament that is on the site, newest first.
export const shownTournaments = cache(async () =>
  rows(db().from('tournaments').select('*').neq('status', 'draft').order('created_at', { ascending: false })));

// The one a page is about: the one in the address, or else the one being played, or else the one just finished.
export async function pickTournament(id) {
  const all = await shownTournaments();
  const asked = id ? all.find((t) => String(t.id) === String(id)) : null;
  const now = all.find((t) => t.status === 'active') || all.find((t) => t.status === 'final') || null;
  return { t: id ? asked || null : now, all, isDefault: !id || (asked && now && asked.id === now.id), missing: Boolean(id && !asked) };
}

// Everything the public pages show about one tournament.
export async function loadTournament(t) {
  const [teams, matches, rules] = await Promise.all([
    rows(db().from('teams').select('*').eq('tournament_id', t.id)),
    rows(db().from('matches').select('*').eq('tournament_id', t.id)),
    getRules(),
  ]);
  const goals = matches.length ? inOrder(await fetchGoals((b) => b.in('match_id', matches.map((m) => m.id)))) : [];
  const colored = withColors(teams);
  return { t, teams: colored, teamById: new Map(colored.map((x) => [x.id, x])), matches, goals, rules, result: finalResult(colored, matches) };
}

// A fingerprint of everything that can change during a match. Open pages compare it to see if they are out of date.
export function stampOf(t, matches, goals) {
  const m = [...matches].sort((a, b) => String(a.id).localeCompare(String(b.id)))
    .map((x) => [x.id, x.state ?? null, x.home_score, x.away_score, x.home_pens ?? null, x.away_pens ?? null, x.match_date, x.match_time, x.venue]);
  const g = goals.map((x) => [x.match_id, x.goal_key ?? null, x.team_id, x.player_id, x.assist_player_id ?? null, Boolean(x.own_goal)].join())
    .sort();
  return createHash('sha256').update(JSON.stringify([t.status, m, g])).digest('hex').slice(0, 16);
}

// The newest goal of a match, for the goal moment. `age` is worked out here, on the server's clock,
// so a phone with the wrong time still knows how long ago it was.
export function latestGoal(m, goals) {
  const timed = goals.filter((g) => g.match_id === m.id && g.scored_at);
  const g = timed[timed.length - 1];
  if (!g) return null;
  const name = g.players?.name || '';
  return { key: g.goal_key, side: g.team_id === m.home_team_id ? 'home' : 'away', who: g.own_goal ? `Own goal, ${name}` : name, age: Date.now() - new Date(g.scored_at).getTime() };
}

export const scorerName = (g) => `${g.players?.name || 'Unknown'}${g.own_goal ? ' (own goal)' : ''}`;
// The scorers of a match by side, for under the score.
export function namesOf(m, goals) {
  const out = { home: [], away: [] };
  for (const g of goals) {
    if (g.match_id !== m.id) continue;
    out[g.team_id === m.home_team_id ? 'home' : 'away'].push({ key: g.goal_key, who: scorerName(g) });
  }
  return out;
}
