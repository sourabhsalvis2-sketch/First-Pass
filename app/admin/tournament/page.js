import Link from 'next/link';
import { redirect } from 'next/navigation';
import Icon from '@/components/Icon';
import NewTournament from '@/components/NewTournament';
import Pair from '@/components/Pair';
import { StaffNav, StaffTop } from '@/components/Staff';
import TeamLogo from '@/components/TeamLogo';
import { NextStep, QuietLinks } from '@/components/TournamentTools';
import { staffPage } from '@/lib/admin';
import { byKickoff, isDone, scoreOf, stateOf } from '@/lib/matches';
import { tournamentOverview } from '@/lib/overview';
import { loadSquads } from '@/lib/squads';
import { computeStandings } from '@/lib/standings';
import { clock, dayWord, whenWords } from '@/lib/time';
import { loadTournament } from '@/lib/tournament';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Tournament' };

const some = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const WHERE = { draft: 'Not on the site yet', active: 'On the site for everyone', final: 'Over, with its winner on the home page', finished: 'In the past tournaments' };

export default async function TournamentPage({ searchParams }) {
  const { isMaster, rates, t, all } = await staffPage(searchParams, { master: true });
  if (!t) redirect('/admin/tournaments');
  const [{ teams, teamById, matches, goals, rules, result }, others] = await Promise.all([loadTournament(t), tournamentOverview(all.filter((x) => x.id !== t.id))]);
  const squads = await loadSquads(teams);
  const players = [...squads.values()].reduce((n, x) => n + x.length, 0);
  const league = matches.filter((m) => m.stage === 'league');
  const final = matches.find((m) => m.stage === 'final');
  const done = league.filter(isDone).length;
  const on = league.filter((m) => stateOf(m) === 'playing').length;
  const left = matches.filter((m) => stateOf(m) === 'next').sort(byKickoff);
  const all12 = league.length > 0 && done === league.length;
  const table = computeStandings(teams, matches, rules);
  const finalWords = () => {
    if (!final) return all12 ? 'Ready to set up' : `The top two play it when all${league.length ? ` ${league.length}` : ''} are finished`;
    const names = [final.home_team_id, final.away_team_id].map((id) => teamById.get(id)?.name);
    const s = scoreOf(final, goals);
    return s ? `${names[0]} ${s.home}–${s.away} ${names[1]}${isDone(final) ? '' : ', being played'}` : `${names.join(' v ')}, ${whenWords(final).replace(/^(Tonight|Today)/, (w) => w.toLowerCase())}`;
  };
  const steps = [
    ['Teams and matches ready', teams.length ? `${some(teams.length, 'team')}, ${league.length ? some(league.length, 'match', 'matches') : 'no matches yet'}` : 'No teams yet', league.length > 0],
    ['League matches', all12 ? `All ${league.length} finished` : league.length ? `${done} of ${league.length} finished${on ? `, ${on} being played` : ''}` : 'They come after the teams', all12],
    ['Final', finalWords(), Boolean(final && isDone(final))],
    ['Winner', result ? result.winner.name : 'Shown on the home page after the final', Boolean(result)],
  ];
  const at = steps.findIndex((x) => !x[2]);
  const stage = t.status === 'final' ? 'over' : result ? '' : !league.length ? (teams.length < 2 ? 'teams' : 'matches') : all12 && !final ? 'final' : t.status === 'draft' ? 'publish' : '';
  const venue = [...matches].sort(byKickoff).reverse().find((m) => m.venue)?.venue || '';
  const who = { isMaster, rates, tname: t.name };
  const points = `Win ${rules.points_win}, draw ${rules.points_draw}, loss ${rules.points_loss}`;
  const about = [some(teams.length, 'team'), some(matches.length, 'match', 'matches')].join(', ');

  return (
    <div className="page">
      <StaffTop who={who} on="/admin/tournament" title="Tournament" sub={all12 && !final && t.status !== 'finished' ? `All ${league.length} league matches are finished` : WHERE[t.status]} aside={<Link href="/admin/tournaments" className="aside">All tournaments</Link>} />
      <main className="main">
        <div className="cols stack wide" style={{ '--gap': '64px' }}>
          <div className="stack wide">
            <NextStep t={{ id: t.id, name: t.name }} stage={stage} final={stage === 'final' ? { home: table[0].team, away: table[1].team, venue } : null} />
            <section>
              <h2 className="h2">Where it stands</h2>
              <ol className="steps">
                {steps.map(([name, line, ok], i) => (
                  <li key={name} className={ok ? 'ok' : i === at ? 'now' : ''}>
                    <span className="dot">{ok && <Icon name="tick" size={18} />}</span>
                    <div><strong>{name}{ok && <span className="sr">, done</span>}</strong><small>{line}</small></div>
                  </li>
                ))}
              </ol>
            </section>
            <section className="ruled only-phone">
              <Link href="/admin/teams" className="item"><span><strong>Teams</strong><small>{some(teams.length, 'team')}, {some(players, 'player')}</small></span><Icon name="go" size={20} /></Link>
              <Link href="/admin/schedule" className="item"><span><strong>Schedule</strong><small>{!matches.length ? 'No matches yet' : left.length ? `${some(left.length, 'match', 'matches')} left to play` : 'Every match is played'}</small></span><Icon name="go" size={20} /></Link>
              <Link href="/admin/rules" className="item"><span><strong>Rules and points</strong><small>{points}</small></span><Icon name="go" size={20} /></Link>
            </section>
            <QuietLinks t={{ id: t.id, name: t.name, status: t.status }} hasFinal={Boolean(result)} about={about} />
            <section className="only-desk">
              <h2 className="h2">Other tournaments</h2>
              {others.map((x) => (
                <Link key={x.t.id} href={`/admin/tournament?t=${x.t.id}`} prefetch={false} className="item">{x.winner && <TeamLogo team={x.winner} size={36} />}<span><strong>{x.t.name}</strong><small>{x.line}</small></span><Icon name="go" size={20} /></Link>
              ))}
              <div className="below"><NewTournament className="btn line fit" /></div>
            </section>
          </div>
          <div className="stack w15 only-desk as-flex" style={{ gap: 36 }}>
            <section>
              <h2 className="h2">Teams</h2>
              {teams.length === 0 && <p className="quiet">No teams yet.</p>}
              <div className="tiles">{[...teams].sort((a, b) => a.name.localeCompare(b.name)).map((x) => <Link key={x.id} href={`/admin/teams/${x.id}`}><TeamLogo team={x} size={76} /><b>{x.name}</b></Link>)}</div>
              <Link href="/admin/teams" className="link">{teams.length ? 'Change teams and squads' : 'Add the teams'}</Link>
            </section>
            <section>
              <h2 className="h2">Next matches</h2>
              {left.length === 0 && <p className="quiet">{matches.length ? 'Every match is played.' : 'No matches yet.'}</p>}
              {left.slice(0, 3).map((m) => (
                <Link key={m.id} href={`/admin/match/${m.id}`} className="row"><Pair home={teamById.get(m.home_team_id)} away={teamById.get(m.away_team_id)} more={m.stage === 'final' ? 'Final' : ''} /><span className="when"><b>{clock(m.match_time)}</b><small>{dayWord(m)}</small></span></Link>
              ))}
              <Link href="/admin/schedule" className="link">{matches.length ? 'Change dates, times and venues' : 'Make the matches'}</Link>
            </section>
            <section>
              <h2 className="h2">Rules and points</h2>
              <p className="p">{points}. The top two play the final.</p>
              <Link href="/admin/settings" className="link">Change the rules</Link>
            </section>
          </div>
        </div>
      </main>
      <StaffNav who={who} on="/admin/tournament" />
    </div>
  );
}
