// Which league matches are still missing: every pair of teams plays twice, once with each team named first.
export function missingPairs(teams, matches) {
  const has = new Set(matches.filter((m) => m.stage === 'league').map((m) => `${m.home_team_id}/${m.away_team_id}`));
  const out = [];
  teams.forEach((x, i) => teams.slice(i + 1).forEach((y) => {
    for (const [h, a] of [[x.id, y.id], [y.id, x.id]]) if (!has.has(`${h}/${a}`)) out.push([h, a]);
  }));
  return out;
}
