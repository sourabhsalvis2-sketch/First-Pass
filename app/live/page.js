import Link from 'next/link';
import { ClubBadge } from '@/components/FootballBall';
import { finalResult } from '@/lib/final';
import { computeStandings } from '@/lib/standings';
import { getRules } from '@/lib/rules';
import { goalLabel } from '@/lib/share';
import { db } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

const VIEWS = ['fixtures', 'standings', 'scorers'];

function fmtDate(d) {
  if (!d) return 'Date TBA';
  return new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
}

// "17 JUNE, 10:45 PM" style date and time for a fixture (TBA where not set).
function fmtWhen(m) {
  const day = m.match_date
    ? new Date(m.match_date + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }).toUpperCase()
    : 'DATE TBA';
  if (!m.match_time) return `${day}, TIME TBA`;
  const [hh, mm] = m.match_time.split(':').map(Number);
  const ampm = hh >= 12 ? 'PM' : 'AM';
  const h12 = hh % 12 || 12;
  return `${day}, ${h12}:${String(mm).padStart(2, '0')} ${ampm}`;
}

// One side of a fixture card: big logo with the name in capitals below it.
function FixSide({ team }) {
  if (!team) return <div className="fixture-side"><span className="fixture-name">TBD</span></div>;
  return (
    <div className="fixture-side">
      {team.logo_url ? <img src={team.logo_url} alt="" /> : <ClubBadge />}
      <span className="fixture-name">{team.name}</span>
    </div>
  );
}

// Team shown in a fixture: logo on top, small name below.
function FixTeam({ team }) {
  if (!team) return <span className="fx-team muted small">TBD</span>;
  return (
    <span className="fx-team">
      {team.logo_url ? <img src={team.logo_url} alt="" /> : <ClubBadge />}
      <span className="fx-name">{team.name}</span>
    </span>
  );
}

// Live Tournament: no tournament chosen -> list of live ones. One chosen -> tabs for fixtures, standings and top scorers.
export default async function LivePage({ searchParams }) {
  const supa = db();
  const tid = searchParams?.t;

  if (!tid) {
    const { data } = await supa
      .from('tournaments')
      .select('id, name, status, created_at')
      .in('status', ['active', 'final'])
      .order('created_at', { ascending: false });
    const live = data || [];
    return (
      <section>
        <h2 className="section-title">Live now</h2>
        {live.length === 0 ? (
          <section className="card empty">
            <p className="muted">No tournament is live right now.</p>
          </section>
        ) : (
          <div className="archive-grid">
            {live.map((t) => (
              <Link key={t.id} href={`/live?t=${t.id}`} className="card archive-card">
                <h2>{t.name}</h2>
                <p className="muted small">Fixtures, standings and top scorers</p>
              </Link>
            ))}
          </div>
        )}
      </section>
    );
  }

  const { data: t } = await supa.from('tournaments').select('id, name, status').eq('id', tid).maybeSingle();
  if (!t || t.status === 'draft') {
    return (
      <section className="card empty">
        <p className="muted">That tournament is not available.</p>
        <p className="center"><Link href="/live" className="pill">Back to live tournaments</Link></p>
      </section>
    );
  }

  const view = VIEWS.includes(searchParams?.view) ? searchParams.view : 'fixtures';
  const rules = await getRules();

  const teams = (await supa.from('teams').select('id, name, logo_url').eq('tournament_id', t.id)).data || [];
  const matches = (await supa.from('matches').select('*').eq('tournament_id', t.id)).data || [];
  const matchIds = matches.map((m) => m.id);
  const goals = matchIds.length
    ? (await supa.from('goal_events').select('match_id, team_id, player_id, players!player_id(name), assist_player_id, assist:players!assist_player_id(name)').in('match_id', matchIds)).data || []
    : [];

  const teamById = new Map(teams.map((x) => [x.id, x]));
  const matchById = new Map(matches.map((m) => [m.id, m]));
  const played = matches.filter((m) => m.home_score != null).length;
  // The winner shows only once the tournament is "Final over" or "Finished", never while it is still active.
  const result = t.status === 'final' || t.status === 'finished' ? finalResult(teams, matches) : null;
  const standings = computeStandings(teams, matches, rules);
  const fixtures = [...matches].sort(
    (a, b) =>
      (a.match_date || '9999-12-31').localeCompare(b.match_date || '9999-12-31') ||
      (a.match_time || '').localeCompare(b.match_time || '')
  );

  // Scorers for each match, split by side, in the order the goals were saved.
  const scorersByMatch = new Map();
  for (const g of goals) {
    const m = matchById.get(g.match_id);
    if (!m) continue;
    const side = g.team_id === m.home_team_id ? 'home' : 'away';
    const entry = scorersByMatch.get(g.match_id) || { home: [], away: [] };
    entry[side].push(goalLabel(g.players?.name || 'Unknown', g.assist?.name));
    scorersByMatch.set(g.match_id, entry);
  }

  const tally = new Map();
  for (const g of goals) {
    const e = tally.get(g.player_id) || { name: g.players?.name || 'Unknown', team: teamById.get(g.team_id)?.name || '', goals: 0 };
    e.goals++;
    tally.set(g.player_id, e);
  }
  const scorers = [...tally.values()].sort((a, b) => b.goals - a.goals || a.name.localeCompare(b.name));

  const assistTally = new Map();
  for (const g of goals) {
    if (!g.assist_player_id) continue;
    const e = assistTally.get(g.assist_player_id) || { name: g.assist?.name || 'Unknown', team: teamById.get(g.team_id)?.name || '', assists: 0 };
    e.assists++;
    assistTally.set(g.assist_player_id, e);
  }
  const assisters = [...assistTally.values()].sort((a, b) => b.assists - a.assists || a.name.localeCompare(b.name));

  const tabHref = (v) => `/live?t=${t.id}&view=${v}`;

  return (
    <>
      <section className="card hero admin-hero">
        <p className="eyebrow">{t.status === 'active' ? 'Live now' : t.status === 'final' ? 'Final over' : 'Finished'}</p>
        <h1>{t.name}</h1>
        <p className="muted">{played} of {matches.length} matches played</p>
      </section>

      {result && (
        <section className="card result-card">
          <p className="eyebrow">Tournament result</p>
          <h2>🏆 Winner: {result.winner}</h2>
          <p className="muted">Runner-up: {result.runnerUp} · Final {result.score}</p>
        </section>
      )}

      <nav className="view-tabs section-gap" aria-label="Tournament sections">
        <Link href={tabHref('fixtures')} className={view === 'fixtures' ? 'view-tab active' : 'view-tab'}>Fixtures</Link>
        <Link href={tabHref('standings')} className={view === 'standings' ? 'view-tab active' : 'view-tab'}>Standings</Link>
        <Link href={tabHref('scorers')} className={view === 'scorers' ? 'view-tab active' : 'view-tab'}>Top scorers</Link>
      </nav>

      {view === 'fixtures' && (
        <section className="card">
          <div className="card-head"><h2>Fixtures</h2><p>Every match, in date order</p></div>
          {fixtures.length === 0 ? (
            <p className="muted section-gap">No fixtures yet.</p>
          ) : (
            <div className="fixture-list section-gap">
              {fixtures.map((m) => {
                const home = teamById.get(m.home_team_id);
                const away = teamById.get(m.away_team_id);
                const isPlayed = m.home_score != null;
                const sc = scorersByMatch.get(m.id) || { home: [], away: [] };
                return (
                  <div key={m.id} className="fixture-block">
                    <div className="fixture-card">
                      <FixSide team={home} />
                      <div className="fixture-mid">
                        {isPlayed ? (
                          <div className="fixture-scorerow">
                            <span className="fixture-score">{m.home_score} – {m.away_score}</span>
                            {(sc.home.length > 0 || sc.away.length > 0) && (
                              <details className="fixture-info">
                                <summary aria-label="Show goal scorers">i</summary>
                                <div className="fixture-scorers">
                                  <ul>{sc.home.map((n, i) => <li key={`h${i}`}>{n}</li>)}</ul>
                                  <ul>{sc.away.map((n, i) => <li key={`a${i}`}>{n}</li>)}</ul>
                                </div>
                              </details>
                            )}
                          </div>
                        ) : (
                          <span className="fixture-vs">VS</span>
                        )}
                        {m.venue && <span className="fixture-venue">{m.venue}</span>}
                        <span className="fixture-when">{fmtWhen(m)}</span>
                        {m.stage === 'final' && <span className="fixture-tag">Final</span>}
                      </div>
                      <FixSide team={away} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {view === 'standings' && (
        <section className="card">
          <div className="card-head"><h2>Standings</h2><p>Points, then goal difference</p></div>
          {standings.length === 0 ? (
            <p className="muted section-gap">No teams yet.</p>
          ) : (
            <div className="table-wrap section-gap">
              <table className="standings">
                <thead>
                  <tr><th>Team</th><th>Pts</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GF</th><th>GA</th><th>GD</th></tr>
                </thead>
                <tbody>
                  {standings.map((r, i) => (
                    <tr key={r.team.id}>
                      <td className="name-cell">
                        <span className="rank-no">{i + 1}.</span> <FixTeam team={teamById.get(r.team.id)} />
                      </td>
                      <td className="pts">{r.pts}</td>
                      <td>{r.p}</td>
                      <td>{r.w}</td>
                      <td>{r.d}</td>
                      <td>{r.l}</td>
                      <td>{r.gf}</td>
                      <td>{r.ga}</td>
                      <td>{r.gd}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {view === 'scorers' && (
        <section className="card">
          <div className="card-head"><h2>Top scorers</h2><p>Goals so far</p></div>
          {scorers.length === 0 ? (
            <p className="muted section-gap">No goals yet.</p>
          ) : (
            <div className="table-wrap section-gap">
              <table>
                <thead>
                  <tr><th>Player</th><th>Goals</th></tr>
                </thead>
                <tbody>
                  {scorers.map((s, i) => (
                    <tr key={`${s.name}-${i}`}>
                      <td className="name-cell">
                        <span className="rank-no">{i + 1}.</span> {s.name}{' '}
                        <span className="name-team">({s.team})</span>
                      </td>
                      <td className="pts">{s.goals}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {view === 'scorers' && (
        <section className="card">
          <div className="card-head"><h2>Top assists</h2><p>Assists so far</p></div>
          {assisters.length === 0 ? (
            <p className="muted section-gap">No assists yet.</p>
          ) : (
            <div className="table-wrap section-gap">
              <table>
                <thead>
                  <tr><th>Player</th><th>Assists</th></tr>
                </thead>
                <tbody>
                  {assisters.map((s, i) => (
                    <tr key={`${s.name}-a${i}`}>
                      <td className="name-cell">
                        <span className="rank-no">{i + 1}.</span> {s.name}{' '}
                        <span className="name-team">({s.team})</span>
                      </td>
                      <td className="pts">{s.assists}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </>
  );
}
