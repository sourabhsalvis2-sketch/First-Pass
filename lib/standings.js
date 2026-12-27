import { isDone } from './matches';

export const DEFAULT_RULES = { points_win: 3, points_draw: 1, points_loss: 0, tiebreakers: ['gd', 'gf', 'name'] };

export const TIEBREAK_OPTIONS = [
  { key: 'gd', label: 'Goal difference' },
  { key: 'gf', label: 'Goals scored' },
  { key: 'wins', label: 'Most wins' },
  { key: 'name', label: 'Team name (A–Z)' },
];

// Comparators: each returns negative when x should rank above y.
const CMP = {
  gd: (x, y) => y.gd - x.gd,
  gf: (x, y) => y.gf - x.gf,
  wins: (x, y) => y.w - x.w,
  name: (x, y) => x.team.name.localeCompare(y.team.name),
};

// League table using the tournament's own points and tiebreak order.
export function computeStandings(teams, matches, rules = DEFAULT_RULES) {
  const cfg = { ...DEFAULT_RULES, ...rules };
  const rows = new Map(
    teams.map((t) => [t.id, { team: t, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, gd: 0, pts: 0 }])
  );
  for (const m of matches) {
    // Only finished matches count, so the table never moves while a match is being played.
    if (m.stage !== 'league' || !isDone(m) || m.home_score == null || m.away_score == null) continue;
    const h = rows.get(m.home_team_id);
    const a = rows.get(m.away_team_id);
    if (!h || !a) continue;
    h.p++; a.p++;
    h.gf += m.home_score; h.ga += m.away_score;
    a.gf += m.away_score; a.ga += m.home_score;
    if (m.home_score > m.away_score) {
      h.w++; h.pts += cfg.points_win; a.l++; a.pts += cfg.points_loss;
    } else if (m.home_score < m.away_score) {
      a.w++; a.pts += cfg.points_win; h.l++; h.pts += cfg.points_loss;
    } else {
      h.d++; a.d++; h.pts += cfg.points_draw; a.pts += cfg.points_draw;
    }
  }
  const order = (cfg.tiebreakers || []).filter((k) => CMP[k]);
  if (!order.includes('name')) order.push('name');
  return [...rows.values()]
    .map((r) => ({ ...r, gd: r.gf - r.ga }))
    .sort((x, y) => {
      if (y.pts !== x.pts) return y.pts - x.pts;
      for (const k of order) {
        const c = CMP[k](x, y);
        if (c !== 0) return c;
      }
      return 0;
    });
}

const WORDS = { gd: 'goal difference', gf: 'goals scored', wins: 'wins' };
// "A win is 3 points and a draw is 1. Teams level on points are split by goal difference, then by goals scored."
export function pointsLine(rules) {
  const loss = rules.points_loss ? `, and a loss is ${rules.points_loss}` : '';
  return `A win is ${rules.points_win} ${rules.points_win === 1 ? 'point' : 'points'}${loss ? ',' : ' and'} a draw is ${rules.points_draw}${loss}.`;
}
export function tieLine(rules) {
  const by = (rules.tiebreakers || []).map((k) => WORDS[k]).filter(Boolean);
  return by.length ? `Teams level on points are split by ${by.join(', then by ')}.` : '';
}
