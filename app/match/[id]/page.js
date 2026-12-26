import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db } from '@/lib/supabase';
import { whatsappLink, siteUrl, scorersFor } from '@/lib/share';

export const dynamic = 'force-dynamic';

function fmtDate(d) {
  if (!d) return 'Date TBA';
  return new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
}

export default async function MatchCard({ params }) {
  const supa = db();
  const { data: m } = await supa.from('matches').select('*').eq('id', params.id).maybeSingle();
  if (!m) notFound();

  const [{ data: t }, { data: teams }, { data: goals }] = await Promise.all([
    supa.from('tournaments').select('name').eq('id', m.tournament_id).single(),
    supa.from('teams').select('id, name, logo_url').in('id', [m.home_team_id, m.away_team_id]),
    supa.from('goal_events').select('match_id, team_id, players!player_id(name), assist:players!assist_player_id(name)').eq('match_id', m.id),
  ]);
  const home = teams?.find((x) => x.id === m.home_team_id);
  const away = teams?.find((x) => x.id === m.away_team_id);
  const scorers = scorersFor(goals || [], m);
  const played = m.home_score != null;

  const badge = (team) =>
    team?.logo_url ? <img src={team.logo_url} alt="" className="match-logo" /> : <span className="ph match-logo">{team?.name?.[0]}</span>;

  return (
    <>
      <section className="card match-card">
        <p className="eyebrow">{t?.name}{m.stage === 'final' ? ' · Final' : ''}</p>

        <div className="match-teams">
          <div className="match-side">{badge(home)}<strong>{home?.name}</strong></div>
          <div className="match-score">
            {played ? <>{m.home_score}<span>–</span>{m.away_score}</> : <span className="vs-big">vs</span>}
          </div>
          <div className="match-side">{badge(away)}<strong>{away?.name}</strong></div>
        </div>

        <p className="muted match-meta">
          {fmtDate(m.match_date)}{m.match_time ? ` · ${m.match_time.slice(0, 5)}` : ''}{m.venue ? ` · ${m.venue}` : ''}
        </p>

        {played && (
          <div className="scorer-cols">
            <div>
              <small>{home?.name}</small>
              {scorers.home.length ? scorers.home.map((n, i) => <span key={i} className="goal">⚽ {n}</span>) : <span className="muted small">No scorers listed</span>}
            </div>
            <div>
              <small>{away?.name}</small>
              {scorers.away.length ? scorers.away.map((n, i) => <span key={i} className="goal">⚽ {n}</span>) : <span className="muted small">No scorers listed</span>}
            </div>
          </div>
        )}

        {played && (
          <a
            className="btn share-btn"
            href={whatsappLink({ tournament: t?.name, home, away, match: m, scorers, siteUrl: siteUrl() })}
            target="_blank"
            rel="noopener noreferrer"
          >
            Share on WhatsApp
          </a>
        )}
      </section>

      <p className="center"><Link href={`/?t=${m.tournament_id}`} className="pill">Back to the league</Link></p>
    </>
  );
}
