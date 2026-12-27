'use client';

import Icon from './Icon';

const luck = (n) => {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};
// Confetti leaves the net as the ball goes in, spreads and falls. Its colours stand out on the team's own.
const BITS = Array.from({ length: 64 }, (_, i) => {
  const angle = luck(i + 1) * 2 * Math.PI;
  const far = 46 + luck(i + 101) * 200;
  return {
    width: 7 + Math.round(luck(i + 201) * 5),
    height: 11 + Math.round(luck(i + 301) * 6),
    '--x': `calc(${Math.round(Math.cos(angle) * far)}px * var(--far, 1))`,
    '--y': `calc(${Math.round(Math.sin(angle) * far * 0.6 - 40)}px * var(--far, 1))`,
    '--turn': `${Math.round((luck(i + 401) - 0.5) * 1100)}deg`,
    animationDuration: `${(1.4 + luck(i + 501) * 0.6).toFixed(2)}s`,
    animationDelay: `${(0.46 + luck(i + 601) * 0.18).toFixed(2)}s`,
  };
});

// How long the goal moment stays over the score.
export const CHEER_MS = 2400;

// The goal moment: the team's colour slides over the score, the ball hits the net and confetti flies out.
// It fills the nearest header.
export default function Cheer({ team, who }) {
  const bits = team.ink === '#FFFFFF' ? ['#FFFFFF', '#F7BE2D', '#14213F'] : ['#FFFFFF', '#14213F', '#D0281C'];
  return (
    <div className="cheer" style={{ '--team': team.color, '--ink': team.ink }}>
      <div className="words">
        <div className="goal-word">Goal!</div>
        <div className="goal-who">{who}</div>
      </div>
      <span className="net">
        <svg viewBox="0 0 150 108" fill="none" stroke="currentColor" aria-hidden="true">
          <g className="mesh" strokeWidth="2" opacity="0.5">
            {[30, 53, 75, 97, 120].map((x) => <path key={x} d={`M${x} 9V100`} />)}
            {[30, 52, 74].map((y) => <path key={y} d={`M9 ${y}H141`} />)}
          </g>
          <path d="M9 104V8h132v96" strokeWidth="8" strokeLinejoin="round" />
        </svg>
        <span className="ball"><Icon name="ballFill" /></span>
      </span>
      {BITS.map((b, i) => <span key={i} className="bit" style={{ ...b, background: bits[i % 3] }} aria-hidden="true" />)}
    </div>
  );
}
