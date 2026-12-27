import Link from 'next/link';
import Icon from './Icon';
import Pair from './Pair';
import { byDay, pensLine, scoreOf, stateOf } from '@/lib/matches';
import { clock, dayWord } from '@/lib/time';

// Matches by day for scorers. Each one opens its match page, and tells how many assists are still empty.
export default function StaffDays({ matches, teamById, goals }) {
  const empty = (m) => {
    const n = stateOf(m) === 'done' ? goals.filter((g) => g.match_id === m.id && !g.assist_player_id && !g.own_goal).length : 0;
    return n ? `${n} empty ${n === 1 ? 'assist' : 'assists'}` : '';
  };
  return byDay(matches).map(({ day, list }) => (
    <div key={day}>
      <h3 className="day">{dayWord(list[0])}</h3>
      {list.map((m) => {
        const home = teamById.get(m.home_team_id);
        const away = teamById.get(m.away_team_id);
        const more = [m.stage === 'final' && 'Final', pensLine(m, home?.name, away?.name), empty(m)].filter(Boolean).join('. ');
        return (
          <Link key={m.id} href={`/admin/match/${m.id}`} className="row">
            <Pair home={home} away={away} score={scoreOf(m, goals)} more={more} />
            {stateOf(m) === 'next' && <span className="time">{clock(m.match_time)}</span>}
            <Icon name="go" size={20} />
          </Link>
        );
      })}
    </div>
  ));
}
