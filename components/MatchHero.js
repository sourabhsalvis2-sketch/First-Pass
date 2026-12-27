'use client';

import { useEffect, useRef, useState } from 'react';
import Cheer, { CHEER_MS } from './Cheer';
import Icon from './Icon';
import TeamLogo from './TeamLogo';
import { hasCheered, rememberCheer, wantsCalm } from '@/lib/cheered';

// A goal counts as fresh for 2 minutes from when it was scored, not from when it reached the site.
const FRESH_MS = 2 * 60 * 1000;

const Names = ({ list, size = 18 }) => list.map((g) => (
  <span key={g.key} className="by"><Icon name="ballFill" size={size} label="Goal" /><span>{g.who}</span></span>
));

// The two teams with the score or the kick-off time between them, inside a header.
// When a goal comes in, or came in within the last 2 minutes, the goal moment plays over it once.
export default function MatchHero({ home, away, score, kick, pens, scorers, latest, large = false, enter = false, as: Tag = 'div' }) {
  const [cheer, setCheer] = useState(null);
  const [pop, setPop] = useState({ side: '', n: 0 });
  const first = useRef(true);
  const key = latest?.key;

  useEffect(() => {
    const opened = first.current;
    first.current = false;
    if (!key || latest.age >= FRESH_MS || hasCheered(key)) return undefined;
    rememberCheer(key);
    if (wantsCalm()) return undefined;
    const goal = latest;
    const start = setTimeout(() => setCheer(goal), opened ? 700 : 0);
    const stop = setTimeout(() => {
      setCheer(null);
      setPop((x) => ({ side: goal.side, n: x.n + 1 }));
    }, (opened ? 700 : 0) + CHEER_MS);
    return () => {
      clearTimeout(start);
      clearTimeout(stop);
      setCheer(null);
    };
    // Only a new goal starts it again, not every refresh of the page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const num = (side) => <span key={`${side}${pop.side === side ? pop.n : 0}`} className={pop.side === side ? 'pop' : ''}>{score[side]}</span>;
  const size = large ? 92 : 84;
  return (
    <>
      <Tag className={large ? 'duo match' : 'duo'}>
        <span className={enter ? 'duo-side from-left' : 'duo-side'}>
          <TeamLogo team={home} size={size} wide={116} tile />
          <span>
            <b>{home.name}</b>
            {scorers?.home.length > 0 && <span className="by-list only-desk as-flex"><Names list={scorers.home} size={20} /></span>}
          </span>
        </span>
        {score
          ? <span className={enter ? 'duo-mid grow' : 'duo-mid'} aria-live="polite">{num('home')}–{num('away')}</span>
          : <span className={enter ? 'duo-mid kick grow' : 'duo-mid kick'}>{kick || 'v'}</span>}
        <span className={enter ? 'duo-side from-right' : 'duo-side'}>
          <TeamLogo team={away} size={size} wide={116} tile />
          <span>
            <b>{away.name}</b>
            {scorers?.away.length > 0 && <span className="by-list only-desk as-flex"><Names list={scorers.away} size={20} /></span>}
          </span>
        </span>
      </Tag>
      {pens && <p className="pens">{pens}</p>}
      {scorers && (scorers.home.length > 0 || scorers.away.length > 0) && (
        <div className="duo-names only-phone">
          <div><Names list={scorers.home} /></div>
          <div><Names list={scorers.away} /></div>
        </div>
      )}
      {cheer && <Cheer team={cheer.side === 'home' ? home : away} who={cheer.who} />}
    </>
  );
}
