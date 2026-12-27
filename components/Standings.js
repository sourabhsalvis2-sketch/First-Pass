import Link from 'next/link';
import TeamLogo from './TeamLogo';

const COLS = [['P', 'Played', 'p'], ['W', 'Won', 'w'], ['D', 'Drawn', 'd'], ['L', 'Lost', 'l'], ['GF', 'Goals for', 'gf'], ['GA', 'Goals against', 'ga'], ['GD', 'Goal difference', 'gd']];
const cell = (r, k) => (k === 'gd' ? (r.gd > 0 ? `+${r.gd}` : String(r.gd).replace('-', '−')) : r[k]);

const OnNow = ({ id }) => <Link href={`/match/${id}`} className="on-now">Playing</Link>;

// The league table. On a phone the team stays in place and the numbers scroll sideways, points first.
// `playing` maps a team to the match it is playing now. The yellow line marks who reaches the final.
export default function Standings({ rows, teamById, playing, wide = false }) {
  const pts = (r) => <td key="pts" className="pts">{r.pts}</td>;
  const head = <th key="pts" scope="col" abbr="Points" className="pts">Pts</th>;
  const cols = COLS.map(([k, full]) => <th key={k} scope="col" abbr={full}>{k}</th>);
  const table = (
    <table className={wide ? 't wide-t' : 't'}>
      <thead><tr><th scope="col">Team</th>{wide ? [...cols, head] : [head, ...cols]}</tr></thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={r.team.id} className={i === 1 && rows.length > 2 ? 'cut' : ''}>
            <th scope="row">
              <div className="side">
                <span className="no">{i + 1}</span>
                <TeamLogo team={teamById.get(r.team.id)} size={wide ? 38 : 28} />
                <div className="nm"><span>{r.team.name}</span>{playing.has(r.team.id) && <OnNow id={playing.get(r.team.id)} />}</div>
              </div>
            </th>
            {(() => {
              const cells = COLS.map(([k, , f]) => <td key={k}>{cell(r, f)}</td>);
              return wide ? [...cells, pts(r)] : [pts(r), ...cells];
            })()}
          </tr>
        ))}
      </tbody>
    </table>
  );
  if (wide) return table;
  return <div className="slide" role="region" aria-label="Table. Scroll sideways for more columns." tabIndex={0}>{table}</div>;
}

// Which teams are playing right now, and in which match.
export function playingNow(matches, stateOf) {
  const map = new Map();
  for (const m of matches) if (stateOf(m) === 'playing') { map.set(m.home_team_id, m.id); map.set(m.away_team_id, m.id); }
  return map;
}
