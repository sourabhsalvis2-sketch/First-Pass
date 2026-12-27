import { headers } from 'next/headers';

// The site's own address: SITE_URL if it is set, otherwise the address this page was opened at.
export function siteUrl() {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, '');
  const h = headers();
  const host = h.get('x-forwarded-host') || h.get('host');
  if (!host) return '';
  return `${h.get('x-forwarded-proto') || (host.startsWith('localhost') ? 'http' : 'https')}://${host}`;
}

// The WhatsApp link for one match. Text only, so it works everywhere, and it opens that match's own page.
export function whatsappLink({ tournament, home, away, match, score, when, pens, names }) {
  const lines = [`⚽ ${tournament}${match.stage === 'final' ? ' · Final' : ''}`];
  lines.push(score ? `${home.name} ${score.home} – ${score.away} ${away.name}` : `${home.name} v ${away.name}`);
  if (pens) lines.push(pens);
  if (when) lines.push(when);
  if (names?.home.length) lines.push(`${home.name}: ${names.home.map((n) => n.who).join(', ')}`);
  if (names?.away.length) lines.push(`${away.name}: ${names.away.map((n) => n.who).join(', ')}`);
  const site = siteUrl();
  if (site) lines.push(`${site}/match/${match.id}`);
  return `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
}
