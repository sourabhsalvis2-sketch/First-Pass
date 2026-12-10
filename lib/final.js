// Winner and runner-up of a tournament, from its final match.
// Returns null until the final has a score, and when it is a draw (no decider).
export function finalResult(teams, matches) {
  const final = matches.find((m) => m.stage === 'final' && m.home_score != null && m.away_score != null);
  if (!final || final.home_score === final.away_score) return null;
  const homeWon = final.home_score > final.away_score;
  const winnerId = homeWon ? final.home_team_id : final.away_team_id;
  const runnerUpId = homeWon ? final.away_team_id : final.home_team_id;
  const nameOf = (id) => teams.find((t) => t.id === id)?.name || null;
  return { winner: nameOf(winnerId), runnerUp: nameOf(runnerUpId), score: `${final.home_score} – ${final.away_score}` };
}
