import Link from 'next/link';
import Dots from './Dots';
import Icon from './Icon';

// The navy header and the menu of the scorer and admin pages. Used by pages and by the match page in the browser.
const ITEMS = [['/admin', 'Scores', 'ball'], ['/admin/tournament', 'Tournament', 'cup', 'master'], ['/admin/players', 'Players', 'people', 'rates'], ['/admin/settings', 'Settings', 'sliders']];
const shown = (who) => ITEMS.filter(([, , , need]) => !need || (need === 'master' ? who.isMaster : who.rates));

export function StaffTop({ who, on, title, sub, back, aside, right, hero, children }) {
  return (
    <header className="top staff">
      <Dots dark />
      <div className={hero ? 'in hero' : 'in'}>
        <div className="top-links only-phone as-row">
          {back
            ? <Link href={back[0]} className="back">{<Icon name="back" />}{back[1]}</Link>
            : <span className="tname"><img src="/crest.png" alt="" /><span>{who.tname || 'First Pass'}</span></span>}
          {aside}
        </div>
        <div className="bar only-desk as-flex">
          <Link href="/admin" className="brand"><img src="/crest.png" alt="First Pass crest" /><span><strong>First Pass</strong><span><span>{who.tname}</span></span></span></Link>
          <nav className="menu" aria-label="Main">
            {shown(who).map(([href, label]) => <Link key={href} href={href} aria-current={href === on ? 'page' : undefined}>{label}</Link>)}
            <Link href={who.publicHref || '/'}>Public site</Link>
          </nav>
        </div>
        {title && (
          <div className="title-row with">
            <div><h1 className="title">{title}</h1>{sub && <p className="sub">{sub}</p>}</div>
            {right && <div className="only-desk as-flex top-right">{right}</div>}
          </div>
        )}
        {hero}
      </div>
      {children}
    </header>
  );
}

export function StaffNav({ who, on }) {
  return (
    <nav className="nav staff only-phone" aria-label="Scorers and admin">
      {shown(who).map(([href, label, icon]) => (
        <Link key={href} href={href} aria-current={href === on ? 'page' : undefined}><Icon name={href === on ? `${icon}Fill` : icon} size={27} /><span>{label}</span></Link>
      ))}
    </nav>
  );
}
