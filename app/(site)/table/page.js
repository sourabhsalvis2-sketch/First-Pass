import { notFound } from 'next/navigation';
import KeepFresh from '@/components/KeepFresh';
import Standings, { playingNow } from '@/components/Standings';
import TeamLogo from '@/components/TeamLogo';
import { NothingOn } from '@/components/Home';
import { BottomNav, Top } from '@/components/ui';
import { pastTournaments } from '@/lib/past';
import { byKickoff, scoreOf, shortName, stateOf } from '@/lib/matches';
import { computeStandings, pointsLine, tieLine } from '@/lib/standings';
import { dayWord, shortDay, today } from '@/lib/time';
import { loadTournament, pickTournament, stampOf } from '@/lib/tournament';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Table' };

// Every pair of teams plays twice, so each square holds the results so far and the match still to come.
function EachPair({ order, matches, goals, teamById }) {
  const now = today();
  const square = (a, b) => {
    const met = matches.filter((m) => m.stage === 'league' && ((m.home_team_id === a.id && m.away_team_id === b.id) || (m.home_team_id === b.id && m.away_team_id === a.id))).sort(byKickoff);
    const read = (m) => { const s = scoreOf(m, goals); return m.home_team_id === a.id ? `${s.home}–${s.away}` : `${s.away}–${s.home}`; };
    const done = met.filter((m) => stateOf(m) !== 'next');
    const next = met.find((m) => stateOf(m) === 'next');
    return (
      <td key={b.id}>
        {done.map((m, i) => <b key={m.id}>{i > 0 && ', '}{read(m)}{stateOf(m) === 'playing' && <span className="sofar"> so far</span>}</b>)}
        {next && <small>Next: {next.match_date === now ? dayWord(next) : shortDay(next.match_date)}</small>}
        {!next && done.length > 1 && <small>Both played</small>}
      </td>
    );
  };
  return (
    <div className="scroll-x">
      <table className="t met">
        <thead><tr><th scope="col">Team</th>{order.map((t) => <th key={t.id} scope="col">{shortName(t.name)}</th>)}</tr></thead>
        <tbody>
          {order.map((a) => (
            <tr key={a.id}>
              <th scope="row"><div className="side"><TeamLogo team={teamById.get(a.id)} size={32} /><span>{a.name}</span></div></th>
              {order.map((b) => (a.id === b.id ? <td key={b.id} className="self" /> : square(a, b)))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function TablePage({ searchParams }) {
  const { t, isDefault, missing } = await pickTournament(searchParams?.t);
  if (missing) notFound();
  if (!t) return <NothingOn last={(await pastTournaments(1))[0]} />;
  const { teams, teamById, matches, goals, rules, result } = await loadTournament(t);
  const tid = isDefault ? null : t.id;
  const rows = computeStandings(teams, matches, rules);
  const league = matches.filter((m) => m.stage === 'league');
  const done = league.filter((m) => stateOf(m) === 'done').length;
  const playing = playingNow(matches, stateOf);
  const note = rows.length > 2 && <p className="final-note">The top two {result ? 'played' : 'play'} the final</p>;
  const words = `${pointsLine(rules)} ${tieLine(rules)}`;
  return (
    <div className="page">
      <Top name={t.name} on="/table" tid={tid} title="Table" sub={league.length ? `${done} of ${league.length} matches finished` : 'No matches yet'} />
      <main className="main">
        {rows.length === 0 ? <p className="quiet">The teams show here as soon as they are picked.</p> : (
          <>
            <div className="only-phone"><div className="stack"><div><Standings rows={rows} teamById={teamById} playing={playing} />{note}</div><p className="quiet">{words}</p></div></div>
            <div className="only-desk"><Standings rows={rows} teamById={teamById} playing={playing} wide /><div className="notes">{note}<p className="quiet">{words}</p></div></div>
            {league.length > 0 && (
              <section className="only-desk">
                <h2 className="h2">Each pair of teams</h2>
                <p className="quiet" style={{ margin: '2px 0 8px' }}>Every pair plays twice. Read across: the first number is the team on the left.</p>
                <EachPair order={rows.map((r) => r.team)} matches={matches} goals={goals} teamById={teamById} />
              </section>
            )}
          </>
        )}
      </main>
      <BottomNav on="/table" tid={tid} />
      {t.status !== 'finished' && <KeepFresh tid={t.id} stamp={stampOf(t, matches, goals)} playing={playing.size > 0} />}
    </div>
  );
}
