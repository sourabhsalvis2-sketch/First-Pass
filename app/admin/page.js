import Link from 'next/link';
import Icon from '@/components/Icon';
import Pair from '@/components/Pair';
import { StaffNav, StaffTop } from '@/components/Staff';
import StaffDays from '@/components/StaffDays';
import Unsent from '@/components/Unsent';
import { staffPage } from '@/lib/admin';
import { byKickoff, scoreOf, stateOf } from '@/lib/matches';
import { loadPeople } from '@/lib/people';
import { clock, dayWord, longDay, today } from '@/lib/time';
import { loadTournament } from '@/lib/tournament';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Scores' };

// Scores: the matches of today first, in kick-off order, with the one being played on top.
export default async function ScoresPage({ searchParams }) {
  const { acc, isMaster, rates, t, all } = await staffPage(searchParams);
  const who = { isMaster, rates, tname: t?.name };
  const site = <Link href="/" className="aside">Public site</Link>;
  if (!t) {
    return (
      <div className="page">
        <StaffTop who={who} on="/admin" title="Scores" sub="No tournament yet" aside={site} />
        <main className="main"><p className="p">{isMaster ? 'Make a tournament first, then its teams and matches.' : 'The admin hasn\'t made a tournament yet.'}</p>{isMaster && <Link href="/admin/tournaments" className="btn navy desk-fit">Tournaments</Link>}</main>
        <StaffNav who={who} on="/admin" />
      </div>
    );
  }
  const [{ matches, goals, teamById }, people] = await Promise.all([loadTournament(t), loadPeople()]);
  const now = today();
  const order = [...matches].sort(byKickoff);
  const on = order.filter((m) => stateOf(m) === 'playing');
  const later = order.filter((m) => stateOf(m) === 'next');
  const tonight = later.filter((m) => m.match_date === now);
  // On a day without matches, the next match day stands here, so it is ready early.
  const nextDay = on.length || tonight.length ? null : later.find((m) => m.match_date && m.match_date > now)?.match_date;
  const start = nextDay ? later.filter((m) => m.match_date === nextDay) : tonight;
  const rest = later.filter((m) => !start.includes(m));
  const finished = order.filter((m) => stateOf(m) === 'done').reverse();
  const first = on[0] || start[0];
  const title = nextDay ? 'Next match day' : first ? (first.match_date === now ? dayWord(on.concat(start).find((m) => dayWord(m) === 'Tonight') || first) : 'Playing now') : 'Scores';
  const venues = [...new Set([...on, ...start].map((m) => m.venue).filter(Boolean))];
  const sub = first ? [longDay(nextDay || now), venues.length === 1 && venues[0]].filter(Boolean).join(', ') : matches.length ? 'No match today' : 'No matches yet';
  const open = (m, inner) => <Link href={`/admin/match/${m.id}`} className="row bare">{inner}<Icon name="go" size={20} /></Link>;
  const pair = (m) => <Pair home={teamById.get(m.home_team_id)} away={teamById.get(m.away_team_id)} score={scoreOf(m, goals)} more={m.stage === 'final' ? 'Final' : ''} />;

  return (
    <div className="page">
      <StaffTop who={who} on="/admin" title={title} sub={sub} aside={site} />
      <main className="main">
        <div className="cols staff-cols">
          <div className="stack w125 tonight">
            <Unsent />
            {on.map((m) => {
              const mine = m.scorer_id === acc.id || m.scorer_id == null;
              return (
                <section key={m.id} className="card-now">
                  <div className="state"><span className="live">Playing now</span><span>{mine ? 'You\'re scoring' : `${people.nameById.get(m.scorer_id) || 'Someone'} is scoring`}</span></div>
                  {open(m, pair(m))}
                  <Link href={`/admin/match/${m.id}`} className={mine ? 'btn' : 'btn line'}>{mine ? 'Add a goal' : 'Open the match'}</Link>
                </section>
              );
            })}
            {start.map((m) => (
              <section key={m.id} className="card-next">
                <span className="calm">{m.match_time ? `Starts at ${clock(m.match_time)}` : 'Time to be set'}</span>
                {open(m, pair(m))}
                <Link href={`/admin/match/${m.id}`} className="btn line">Start match</Link>
              </section>
            ))}
            {!first && <p className="p">{matches.length ? 'Nothing left to play. Finished scores can still be corrected.' : isMaster ? 'The matches show here once they are made.' : 'The matches show here once the admin has made them.'}</p>}
            {!first && !matches.length && isMaster && <Link href="/admin/tournament" className="btn navy">Go to the tournament</Link>}
            <Link href="/admin/matches" className="item ruled only-phone"><span><strong>All matches</strong><small>Other days and finished scores</small></span><Icon name="go" size={20} /></Link>
            {all.length > 1 && <Link href="/admin/tournaments" className="link">Another tournament</Link>}
          </div>
          <section className="only-desk"><h2 className="h2">Finished</h2>{finished.length ? <StaffDays matches={finished} teamById={teamById} goals={goals} /> : <p className="quiet">No finished matches yet.</p>}</section>
          <section className="only-desk"><h2 className="h2">Still to play</h2>{rest.length ? <StaffDays matches={rest} teamById={teamById} goals={goals} /> : <p className="quiet">No other matches.</p>}{isMaster && later.length > 0 && <Link href="/admin/schedule" className="link">Change dates and times</Link>}</section>
        </div>
      </main>
      <StaffNav who={who} on="/admin" />
    </div>
  );
}
