import Link from 'next/link';
import Icon from './Icon';
import KeepFresh from './KeepFresh';
import MatchHero from './MatchHero';
import Dots from './Dots';
import Standings, { playingNow } from './Standings';
import TeamLogo from './TeamLogo';
import { BottomNav, Brand, Calm, MatchDays, PastRow, People, Playing, Top } from './ui';
import { topScorers } from '@/lib/goals';
import { byKickoff, pensLine, scoreOf, stateOf } from '@/lib/matches';
import { computeStandings } from '@/lib/standings';
import { latestGoal, namesOf, stampOf } from '@/lib/tournament';
import { clock, clockOf, dayWord, fullDay, longDay, today, whenWords } from '@/lib/time';

const since = (m) => {
  const from = m.match_time ? clock(m.match_time) : clockOf(m.started_at);
  return [m.venue, from && `since ${from}`].filter(Boolean).join(', ');
};
const where = (m, day) => [m.venue, day].filter(Boolean).join(', ');

// One match at the top of the page, with everything a person at home wants to know about it.
function HeroMatch({ m, data }) {
  const { teamById, goals } = data;
  const home = teamById.get(m.home_team_id);
  const away = teamById.get(m.away_team_id);
  if (!home || !away) return null;
  const state = stateOf(m);
  const score = scoreOf(m, goals);
  return (
    <Link href={`/match/${m.id}`} className="hero-link" aria-label={score ? `${home.name} ${score.home}, ${away.name} ${score.away}. Open the match` : `${home.name} v ${away.name}. Open the match`}>
      <div className="state">
        {state === 'playing' && <><Playing /><span>{since(m)}</span></>}
        {state === 'next' && <><Calm>{whenWords(m)}</Calm><span>{m.venue}</span></>}
        {state === 'done' && <><Calm>Finished</Calm><span>{where(m, longDay(m.match_date))}</span></>}
      </div>
      <MatchHero home={home} away={away} score={score} kick={clock(m.match_time, true)} pens={pensLine(m, home.name, away.name)}
        scorers={state === 'next' ? null : namesOf(m, goals)} latest={state === 'playing' ? latestGoal(m, goals) : null} />
    </Link>
  );
}

const SPOTS = [[6, 104, 24, 0], [15, 142, -38, 1], [5, 190, 62, 2], [21, 206, 12, 0], [11, 238, -20, 1], [25, 116, 48, 2], [92, 110, -30, 1], [82, 146, 20, 0], [94, 186, -64, 0], [76, 214, 34, 2], [88, 240, 8, 1], [73, 118, -12, 0]];
const FLECKS = ['#F7BE2D', '#FFFFFF', '#14213F'];
const Confetti = () => SPOTS.map(([x, y, turn, c], i) => (
  <span key={i} className="fleck" aria-hidden="true" style={{ left: `${x}%`, top: y, transform: `rotate(${turn}deg)`, background: FLECKS[c], animationDelay: `${(i % 4) * 0.09}s`, animationDuration: `${0.9 + (i % 5) * 0.16}s` }} />
));

// The home page of a tournament that is over: the champions, the final, the table and the scorers.
export function Champions({ data, tid }) {
  const { t, teamById, matches, goals, rules, result, teams } = data;
  const { final, winner, loser, score } = result;
  const table = computeStandings(teams, matches, rules);
  const results = matches.filter((m) => stateOf(m) === 'done').sort(byKickoff).reverse();
  return (
    <div className="page">
      <header className="top">
        <Dots />
        <Confetti />
        <div className="in hero">
          <div className="bar">
            <Brand name={t.name} href={tid ? `/?t=${tid}` : '/'} />
            <Top.Menu on="/" tid={tid} />
          </div>
          <div className="champ-hero">
            <span className="grow"><TeamLogo team={winner} size={148} wide={200} tile /></span>
            <div>
              <span className="champ"><Icon name="cupFill" size={42} />Champions</span>
              <h1 className="title huge">{winner.name}</h1>
              <p className="sub large">Beat {loser?.name} {score} in the final</p>
            </div>
          </div>
        </div>
      </header>
      <section className="band" aria-label="The final"><Link href={`/match/${final.id}`}><span className="what"><strong>See the final</strong><span>{[final.match_date && fullDay(final.match_date), final.venue].filter(Boolean).join(', ')}</span></span><Icon name="go" size={20} /></Link></section>
      <main className="main">
        <div className="cols stack wide">
          <section className="w15">
            <h2 className="h2">Final table</h2>
            <div className="only-phone"><Standings rows={table} teamById={teamById} playing={new Map()} /></div>
            <div className="only-desk"><Standings rows={table} teamById={teamById} playing={new Map()} wide /></div>
            {table.length > 2 && <p className="final-note">The top two played the final</p>}
          </section>
          <div className="stack">
            <section>
              <h2 className="h2">Top scorers</h2>
              <People list={topScorers(goals)} teamById={teamById} limit={3} />
            </section>
            <Link href="/archive" className="link">All past tournaments</Link>
          </div>
        </div>
        <section>
          <h2 className="h2">Results</h2>
          <div className="day-grid"><MatchDays matches={results} teamById={teamById} goals={goals} words={false} /></div>
        </section>
      </main>
      <BottomNav on="/" tid={tid} />
      {t.status !== 'finished' && <KeepFresh tid={t.id} stamp={stampOf(t, matches, goals)} playing={false} />}
    </div>
  );
}

// The home page while a tournament is on: what is being played, what comes next, then the results.
export default function Home({ data, tid, others }) {
  const { t, teamById, matches, goals, rules, teams } = data;
  const now = today();
  const playing = matches.filter((m) => stateOf(m) === 'playing').sort(byKickoff);
  const coming = matches.filter((m) => stateOf(m) === 'next').sort(byKickoff);
  const results = matches.filter((m) => stateOf(m) === 'done').sort(byKickoff).reverse();
  // The first screen always answers "what is on?": the match being played, or else the next one, or else the last one.
  const heroes = playing.length ? playing : coming.length ? [coming.shift()] : results.slice(0, 1);
  const next = coming[0] && (playing.length || coming[0].match_date === heroes[0]?.match_date) ? coming.shift() : null;
  const table = computeStandings(teams, matches, rules);
  const on = playingNow(matches, stateOf);
  const scorers = topScorers(goals);
  const nextDay = next && (next.match_date === now ? dayWord(next).toLowerCase() : dayWord(next));
  return (
    <div className="page">
      {heroes.length === 0 && <Top name={t.name} on="/" tid={tid} h1Brand title="Matches soon" sub="The matches show here as soon as they are made." />}
      {heroes.map((m, i) => (
        <header key={m.id} className="top">
          <Dots />
          <div className="in hero">
            {i === 0 && <div className="bar"><Brand name={t.name} as="h1" href={tid ? `/?t=${tid}` : '/'} /><Top.Menu on="/" tid={tid} /></div>}
            <HeroMatch m={m} data={data} />
          </div>
        </header>
      ))}
      {next && (
        <section className="band" aria-label="Next match">
          <Link href={`/match/${next.id}`}>
            <span className="what"><strong>Next {nextDay}{next.match_time ? ` at ${clock(next.match_time)}` : ''}</strong><span>{teamById.get(next.home_team_id)?.name} v {teamById.get(next.away_team_id)?.name}</span></span>
            <span className="logos"><TeamLogo team={teamById.get(next.home_team_id)} size={40} tile /><TeamLogo team={teamById.get(next.away_team_id)} size={40} tile /></span>
          </Link>
        </section>
      )}
      <main className="main">
        <div className="cols three home-cols">
          {coming.length > 0 && <section><h2 className="h2">Coming up</h2><MatchDays matches={coming} teamById={teamById} goals={goals} /></section>}
          {results.length > 0 && <section><h2 className="h2">Results</h2><MatchDays matches={results} teamById={teamById} goals={goals} /></section>}
          {coming.length + results.length === 0 && heroes.length > 0 && <section><p className="quiet">No other matches yet.</p></section>}
          <div className="w13 only-desk side-col">
            <div className="stack wide">
              <section><h2 className="h2">Table</h2><Standings rows={table} teamById={teamById} playing={on} />{table.length > 2 && <p className="final-note">The top two play the final</p>}</section>
              <section>
                <h2 className="h2">Top scorers</h2>
                {scorers.length ? <People list={scorers} teamById={teamById} limit={3} /> : <p className="quiet">No goals yet.</p>}
                <Link href={tid ? `/scorers?t=${tid}` : '/scorers'} className="link">All scorers and assists</Link>
              </section>
            </div>
          </div>
        </div>
        {others.length > 0 && (
          <section>
            <h2 className="h2">Also being played</h2>
            {others.map((o) => <Link key={o.id} href={`/?t=${o.id}`} className="item"><span><strong>{o.name}</strong></span><Icon name="go" size={20} /></Link>)}
          </section>
        )}
      </main>
      <BottomNav on="/" tid={tid} />
      {t.status !== 'finished' && <KeepFresh tid={t.id} stamp={stampOf(t, matches, goals)} playing={playing.length > 0} />}
    </div>
  );
}

// Between tournaments: nothing to follow, so the last winner stands here.
export function NothingOn({ last }) {
  return (
    <div className="page">
      <Top title="Nothing on right now" sub="The next tournament shows here as soon as it is ready." huge on="/" />
      <main className="main">
        {last && <section><h2 className="h2">Last winner</h2><PastRow t={last.t} result={last.result} /></section>}
        {last && <Link href="/archive" className="link">All past tournaments</Link>}
      </main>
      <BottomNav on="/" />
    </div>
  );
}
