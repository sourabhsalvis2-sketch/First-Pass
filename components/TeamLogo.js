import { initials } from '@/lib/matches';

const JERSEY = 'M8.5 2.5h6.2c1 5.4 9.6 5.4 10.6 0h6.2c0 6.8 1.8 10.6 6 12.6v26.4a2 2 0 0 1-2 2h-31a2 2 0 0 1-2-2v-26.4c4.2-2 6-5.8 6-12.6z';

// A team's own logo, or a jersey in its colour when it has none.
// On a coloured band (tile) the logo sits on white, so any uploaded picture stays readable.
// `wide` is the size on a computer, when that is different.
export default function TeamLogo({ team, size = 30, wide, tile = false }) {
  const cls = ['logo', wide ? 'grows' : ''];
  const style = { '--w': `${size}px`, ...(wide ? { '--wd': `${wide}px` } : {}) };
  if (team?.logo_url) {
    if (tile) cls.push('tile', size >= 44 ? 'soft' : '');
    return <span className={cls.filter(Boolean).join(' ')} style={style}><img src={team.logo_url} alt="" /></span>;
  }
  const big = size >= 44;
  return (
    <span className={cls.filter(Boolean).join(' ')} style={style}>
      <svg viewBox="0 0 40 46" aria-hidden="true">
        {tile && <path d={JERSEY} fill="#fff" stroke="#fff" strokeWidth={big ? 6 : 9} strokeLinejoin="round" />}
        <path d={JERSEY} fill={team?.color || '#DDE2EC'} stroke="#14213F" strokeWidth={big ? 1.8 : 2.6} strokeLinejoin="round" />
        {big && <text x="19.5" y="33" textAnchor="middle" fontFamily="var(--score)" fontWeight="700" fontStyle="italic" fontSize="16" fill={team?.ink || '#14213F'}>{initials(team?.name)}</text>}
      </svg>
    </span>
  );
}
