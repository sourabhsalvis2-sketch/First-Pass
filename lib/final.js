import { isDone, winnerOf } from './matches';

// Winner and runner-up of a tournament, from its final. Null until the final is finished and has a winner.
export function finalResult(teams, matches) {
  const final = matches.find((m) => m.stage === 'final' && isDone(m));
  const side = final && winnerOf(final);
  if (!side) return null;
  const home = teams.find((t) => t.id === final.home_team_id);
  const away = teams.find((t) => t.id === final.away_team_id);
  const [winner, loser] = side === 'home' ? [home, away] : [away, home];
  const pens = final.home_score === final.away_score;
  const [a, b] = pens ? [final.home_pens, final.away_pens] : [final.home_score, final.away_score];
  const score = `${Math.max(a, b)}–${Math.min(a, b)}${pens ? ' on penalties' : ''}`;
  return { final, winner, loser, score };
}
