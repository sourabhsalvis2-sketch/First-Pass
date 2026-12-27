// What a match is doing and what the score is. No database here, so pages and phones share it.

// next, playing or done. Matches saved before the new design have no state, so the score tells.
export const stateOf = (m) => m.state || (m.home_score != null ? 'done' : 'next');
export const isDone = (m) => stateOf(m) === 'done';

// Goals in the order they were scored. A goal without a time (older goals, and goals added while
// correcting a finished match) stays after the goals that were saved before it.
export function inOrder(goals) {
  const bySave = [...goals].sort((a, b) => (a.goal_no ?? 0) - (b.goal_no ?? 0));
  let last = -Infinity;
  return bySave
    .map((g) => {
      const t = g.scored_at ? new Date(g.scored_at).getTime() : last;
      last = Math.max(last, t);
      return { g, t };
    })
    .sort((a, b) => (a.t === b.t ? 0 : a.t - b.t))
    .map((x) => x.g);
}

// The score to show. While a match is being played it is the number of goals; afterwards it is the saved score.
export function scoreOf(m, goals = []) {
  const state = stateOf(m);
  if (state === 'next') return null;
  if (state === 'done') return { home: m.home_score ?? 0, away: m.away_score ?? 0 };
  const mine = goals.filter((g) => g.match_id === m.id);
  return { home: mine.filter((g) => g.team_id === m.home_team_id).length, away: mine.filter((g) => g.team_id === m.away_team_id).length };
}

// The winning side of a finished match: home, away, or null when it is level.
export function winnerOf(m) {
  if (!isDone(m)) return null;
  if (m.home_score !== m.away_score) return m.home_score > m.away_score ? 'home' : 'away';
  if (m.home_pens != null && m.away_pens != null && m.home_pens !== m.away_pens) return m.home_pens > m.away_pens ? 'home' : 'away';
  return null;
}

// "Harbour Hawks win 4–3 on penalties", or nothing when there was no shoot-out.
export function pensLine(m, homeName, awayName) {
  if (m.home_pens == null || m.away_pens == null || m.home_pens === m.away_pens) return '';
  const home = m.home_pens > m.away_pens;
  return `${home ? homeName : awayName} win ${Math.max(m.home_pens, m.away_pens)}–${Math.min(m.home_pens, m.away_pens)} on penalties`;
}

// Kick-off order. Matches without a date come last.
export const byKickoff = (a, b) =>
  (a.match_date || '9999-12-31').localeCompare(b.match_date || '9999-12-31')
  || (a.match_time || '99:99').localeCompare(b.match_time || '99:99')
  || String(a.id).localeCompare(String(b.id));

// Matches in groups of one day each, in the order they come in.
export function byDay(matches) {
  const days = new Map();
  for (const m of matches) {
    const d = m.match_date || '';
    if (!days.has(d)) days.set(d, []);
    days.get(d).push(m);
  }
  return [...days.entries()].map(([day, list]) => ({ day, list }));
}

// A short name for tight places: "Rovers" for Railway Rovers, "Monsoon" for Monsoon United.
const PLAIN = new Set(['united', 'fc', 'sc', 'cf', 'city', 'town', 'club', 'team', 'xi', 'football', 'athletic', 'sporting']);
export function shortName(name = '') {
  const words = name.trim().split(/\s+/);
  if (words.length < 2) return name;
  const last = words[words.length - 1];
  if (!PLAIN.has(last.toLowerCase())) return last;
  return words.filter((w) => !PLAIN.has(w.toLowerCase())).join(' ') || name;
}
export const initials = (name = '') => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0] || '').join('').toUpperCase();
