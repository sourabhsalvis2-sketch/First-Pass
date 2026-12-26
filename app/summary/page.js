import Link from 'next/link';
import { db } from '@/lib/supabase';
import { computeStandings } from '@/lib/standings';
import { getRules } from '@/lib/rules';
import { whatsappLink, siteUrl, scorersFor } from '@/lib/share';
import { ClubBadge } from '@/components/FootballBall';

export const dynamic = 'force-dynamic';

function fmtDate(d) {
  if (!d) return 'Date TBA';
  return new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
}
function fmtTime(t) {
  return t ? t.slice(0, 5) : 'Time TBA';
}

function TeamTag({ team }) {
  if (!team) return <span className="team">TBD</span>;
  return (
    <span className="team">
      {team.logo_url ? <img src={team.logo_url} alt="" /> : <ClubBadge />}
      <span>{team.name}</span>
    </span>
  );
}

export default async function Home({ searchParams }) {
  const supa = db();
  const { data: list } = await supa
    .from('tournaments')
    .select('*')
    .neq('status', 'draft')
    .order('created_at', { ascending: false });
  const all = list || [];
  const t = all.find((x) => x.id === searchParams?.t) || all.find((x) => x.status === 'active') || all[0];
  if (!t) {
    return (
      <section className="card empty">
        <h1>No tournament is live yet</h1>
        <p className="muted">Check back soon.</p>
      </section>
    );
  }

  const teams = (await supa.from('teams').select('*').eq('tournament_id', t.id)).data || [];
  const matches = (await supa.from('matches').select('*').eq('tournament_id', t.id)).data || [];
  const matchIds = matches.map((m) => m.id);
  const goals = matchIds.length
    ? (await supa.from('goal_events').select('match_id, team_id, player_id, players!player_id(name), assist_player_id, assist:players!assist_player_id(name)').in('match_id', matchIds)).data || []
    : [];

  const teamById = new Map(teams.map((x) => [x.id, x]));
  const tally = new Map();
  for (const g of goals) {
    const e = tally.get(g.player_id) || { name: g.players?.name, goals: 0 };
    e.goals++;
    tally.set(g.player_id, e);
  }
  const top = [...tally.values()].sort((a, b) => b.goals - a.goals)[0];
  const assistTally = new Map();
  for (const g of goals) {
    if (!g.assist_player_id) continue;
    const e = assistTally.get(g.assist_player_id) || { name: g.assist?.name, assists: 0 };
    e.assists++;
    assistTally.set(g.assist_player_id, e);
  }
  const topAssist = [...assistTally.values()].sort((a, b) => b.assists - a.assists)[0];

  const upcoming = matches
    .filter((m) => m.home_score == null)
    .sort(
      (a, b) =>
        (a.match_date || '9999-12-31').localeCompare(b.match_date || '9999-12-31') ||
        (a.match_time || '').localeCompare(b.match_time || '')
    )
    .slice(0, 8);
  const results = matches
    .filter((m) => m.home_score != null)
    .sort((a, b) => (b.match_date || '').localeCompare(a.match_date || ''))
    .slice(0, 6);

  const rules = await getRules();
  const standings = computeStandings(teams, matches, rules);
  const played = matches.filter((m) => m.home_score != null).length;
  const site = siteUrl();

  return (
    <>
      <section className="card hero">
        <p className="eyebrow">{t.status === 'active' ? 'Live now' : t.status === 'final' ? 'Final over' : t.status === 'finished' ? 'Finished' : 'Latest tournament'}</p>
        <h1>{t.name}</h1>
        <p className="muted">{played} of {matches.length} matches played</p>
      </section>

      <div className="grid two">
        <section className="card">
          <h2>Top scorer</h2>
          {top ? (
            <div className="big">
              {top.name}
              <span>{top.goals} goals</span>
            </div>
          ) : (
            <p className="muted">No goals yet</p>
          )}
        </section>

        <section className="card">
          <h2>Top assist</h2>
          {topAssist ? (
            <div className="big">
              {topAssist.name}
              <span>{topAssist.assists} assists</span>
            </div>
          ) : (
            <p className="muted">No assists yet</p>
          )}
        </section>

        <section className="card">
          <h2>Upcoming matches</h2>
          {upcoming.length === 0 ? (
            <p className="muted">No upcoming matches</p>
          ) : (
            <ul className="fixtures">
              {upcoming.map((m) => (
                <li key={m.id}>
                  <div className="meta">
                    <span>{m.stage === 'final' ? 'Final' : 'League'}</span>
                    <span>{fmtDate(m.match_date)} · {fmtTime(m.match_time)}</span>
                    {m.venue && <span>{m.venue}</span>}
                  </div>
                  <div className="vs">
                    <TeamTag team={teamById.get(m.home_team_id)} />
                    <b>vs</b>
                    <TeamTag team={teamById.get(m.away_team_id)} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="card">
        <div className="card-head"><h2>Results</h2><p>Tap a result to open its match card</p></div>
        {results.length === 0 ? (
          <p className="muted">No results yet</p>
        ) : (
          <ul className="results">
            {results.map((m) => {
              const home = teamById.get(m.home_team_id);
              const away = teamById.get(m.away_team_id);
              return (
                <li key={m.id}>
                  <Link href={`/match/${m.id}`} className="result-row">
                    <span className="result-team right">{home?.name}</span>
                    <span className="result-score">{m.home_score} – {m.away_score}</span>
                    <span className="result-team">{away?.name}</span>
                  </Link>
                  {(() => {
                    const sc = scorersFor(goals, m);
                    if (!sc.home.length && !sc.away.length) return null;
                    return (
                      <div className="muted small">
                        {sc.home.length > 0 && <span>{home?.name}: {sc.home.join(', ')} </span>}
                        {sc.away.length > 0 && <span>· {away?.name}: {sc.away.join(', ')}</span>}
                      </div>
                    );
                  })()}
                  <div className="result-foot">
                    <span className="muted small">{m.stage === 'final' ? 'Final' : fmtDate(m.match_date)}</span>
                    <a className="share" href={whatsappLink({
                      tournament: t.name,
                      home,
                      away,
                      match: m,
                      scorers: scorersFor(goals, m, teamById),
                      siteUrl: site,
                    })} target="_blank" rel="noopener noreferrer">Share on WhatsApp</a>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="card">
        <h2>Leaderboard</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>#</th><th>Team</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GF</th><th>GA</th><th>GD</th><th>Pts</th>
              </tr>
            </thead>
            <tbody>
              {standings.map((r, i) => (
                <tr key={r.team.id}>
                  <td>{i + 1}</td>
                  <td><TeamTag team={r.team} /></td>
                  <td>{r.p}</td><td>{r.w}</td><td>{r.d}</td><td>{r.l}</td>
                  <td>{r.gf}</td><td>{r.ga}</td><td>{r.gd > 0 ? `+${r.gd}` : r.gd}</td>
                  <td className="pts">{r.pts}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
