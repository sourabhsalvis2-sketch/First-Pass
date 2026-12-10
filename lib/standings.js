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
    if (m.stage !== 'league' || m.home_score == null || m.away_score == null) continue;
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

// Rules object from a tournament row.
export function rulesFrom(t) {
  return {
    points_win: t?.points_win ?? 3,
    points_draw: t?.points_draw ?? 1,
    points_loss: t?.points_loss ?? 0,
    tiebreakers: t?.tiebreakers?.length ? t.tiebreakers : ['gd', 'gf', 'name'],
  };
}
