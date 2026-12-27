// Builds the WhatsApp share link for a finished match. Text only, so it works everywhere.
export function whatsappLink({ tournament, home, away, match, scorers, siteUrl }) {
  const lines = [
    `⚽ ${tournament}${match.stage === 'final' ? ' · Final' : ''}`,
    `${home?.name} ${match.home_score} – ${match.away_score} ${away?.name}`,
  ];
  if (scorers.home.length || scorers.away.length) {
    if (scorers.home.length) lines.push(`${home?.name}: ${scorers.home.join(', ')}`);
    if (scorers.away.length) lines.push(`${away?.name}: ${scorers.away.join(', ')}`);
  }
  if (siteUrl) lines.push(siteUrl);
  return `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
}

export const siteUrl = () => (process.env.SITE_URL || '').replace(/\/$/, '');

// One goal as text: the scorer, then the assist in brackets when there is one.
export function goalLabel(name, assist) {
  return assist ? `${name} (assist: ${assist})` : name;
}

// Scorer names for one match, grouped by side. Goals are in the order they were saved.
export function scorersFor(goals, match) {
  const out = { home: [], away: [] };
  for (const g of goals) {
    if (g.match_id !== match.id) continue;
    const label = goalLabel(g.players?.name, g.assist?.name);
    if (g.team_id === match.home_team_id) out.home.push(label);
    else if (g.team_id === match.away_team_id) out.away.push(label);
  }
  return out;
}
