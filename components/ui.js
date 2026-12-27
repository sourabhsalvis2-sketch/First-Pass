// Pieces that the public pages share. Nothing here needs the browser.
import Link from 'next/link';
import Dots from './Dots';
import Icon from './Icon';
import Pair from './Pair';
import TeamLogo from './TeamLogo';

export { default as Squads } from './Squads';
import { byDay, pensLine, scoreOf, stateOf, winnerOf } from '@/lib/matches';
import { clock, dayWord, longDay } from '@/lib/time';

export const CREST = process.env.COMMUNITY_LOGO_URL || '/crest.png';

const NAV = [['/', 'Matches', 'ball'], ['/table', 'Table', 'table'], ['/scorers', 'Scorers', 'boot'], ['/more', 'More', 'more']];
// Pages about an older tournament keep its id in every link, so the menu stays inside it.
const keep = (href, tid) => (tid ? `${href}?t=${tid}` : href);

export function Brand({ name, as: Tag = 'span', href = '/' }) {
  return (
    <Link href={href} className="brand">
      <img src={CREST} alt="First Pass crest" />
      <span><strong>First Pass</strong>{name && <Tag style={{ margin: 0, font: 'inherit' }}><span>{name}</span></Tag>}</span>
    </Link>
  );
}

function Menu({ on, tid }) {
  return (
    <nav className="menu only-desk as-flex" aria-label="Main">
      {NAV.map(([href, label]) => <Link key={href} href={keep(href, tid)} aria-current={href === on ? 'page' : undefined}>{label}</Link>)}
    </nav>
  );
}

// The red header. On a phone a match page opens with a way back instead of the crest.
export function Top({ name, on, tid, title, titleDesk, sub, back, hero, h1Brand, huge }) {
  return (
    <header className="top">
      <Dots />
      <div className={`in${hero ? ' hero' : ''}${back ? ' back-first' : ''}`}>
        {back && <Link href={back[0]} className="back only-phone as-back"><Icon name="back" />{back[1]}</Link>}
        <div className={back ? 'bar only-desk as-flex' : 'bar'}>
          <Brand name={name} as={h1Brand ? 'h1' : 'span'} href={keep('/', tid)} />
          <Menu on={on} tid={tid} />
        </div>
        {title && (
          <div className="title-row">
            <h1 className={huge ? 'title huge' : 'title'}>{titleDesk ? <><span className="only-phone">{title}</span><span className="only-desk">{titleDesk}</span></> : title}</h1>
            {sub && <p className={huge ? 'sub large' : 'sub'}>{sub}</p>}
          </div>
        )}
        {hero}
      </div>
    </header>
  );
}

Top.Menu = Menu;

export function BottomNav({ on, tid }) {
  return (
    <nav className="nav only-phone" aria-label="Main">
      {NAV.map(([href, label, icon]) => (
        <Link key={href} href={keep(href, tid)} aria-current={href === on ? 'page' : undefined}>
          <Icon name={href === on ? `${icon}Fill` : icon} size={27} /><span>{label}</span>
        </Link>
      ))}
    </nav>
  );
}

export const Playing = () => <span className="live">Playing now</span>;
export const Calm = ({ children }) => <span className="calm">{children}</span>;

export function MatchRow({ m, teamById, goals, right }) {
  const home = teamById.get(m.home_team_id);
  const away = teamById.get(m.away_team_id);
  const score = scoreOf(m, goals);
  const won = winnerOf(m);
  const more = [m.stage === 'final' && 'Final', pensLine(m, home?.name, away?.name)].filter(Boolean).join(': ');
  return (
    <Link href={`/match/${m.id}`} className="row">
      <Pair home={home} away={away} score={score} lost={won === 'home' ? 'away' : won === 'away' ? 'home' : ''} more={more} />
      {right ?? (stateOf(m) === 'next' && <span className="time">{clock(m.match_time)}</span>)}
    </Link>
  );
}

export function MatchDays({ matches, teamById, goals, words = true }) {
  return byDay(matches).map(({ day, list }) => (
    <div key={day}>
      <h3 className="day">{words ? dayWord(list[0]) : longDay(day)}</h3>
      {list.map((m) => <MatchRow key={m.id} m={m} teamById={teamById} goals={goals} />)}
    </div>
  ));
}

// Goals or assists by player. Everyone level at the top gets the larger number.
export function People({ list, teamById, limit = 999 }) {
  return (
    <ol className="people">
      {list.slice(0, limit).map((p) => {
        const top = p.n === list[0].n;
        return (
          <li key={p.id} className={top ? 'first' : ''}>
            <TeamLogo team={teamById.get(p.teamId)} size={top ? 40 : 30} />
            <span className="who">{p.name}<small>{teamById.get(p.teamId)?.name}</small></span>
            <span className="c">{p.n}</span>
          </li>
        );
      })}
    </ol>
  );
}

// One past tournament: who won it and how.
export function PastRow({ t, result }) {
  return (
    <Link href={`/?t=${t.id}`} className="past">
      <TeamLogo team={result?.winner || null} size={64} />
      <div>
        <strong>{result ? result.winner.name : t.name}</strong>
        {result && <b>{t.name}</b>}
        <small>{result ? `Beat ${result.loser?.name} ${result.score}` : 'No winner was saved'}</small>
      </div>
      <Icon name="go" size={20} />
    </Link>
  );
}
