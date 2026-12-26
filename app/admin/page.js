import Link from 'next/link';
import { requireStaff } from '@/lib/admin';
import { db } from '@/lib/supabase';
import { TIERS } from '@/lib/tiers';
import OrganizerNames from '@/components/OrganizerNames';
import RatingPopup from '@/components/RatingPopup';
import { computeStandings } from '@/lib/standings';
import { getRules } from '@/lib/rules';
import * as act from './actions';
import ConfirmForm from '@/components/ConfirmForm';
import { ClubBadge } from '@/components/FootballBall';
import MatchForm from '@/components/MatchForm';
import ScheduleForm from '@/components/ScheduleForm';
import TypeToConfirm from '@/components/TypeToConfirm';

export const dynamic = 'force-dynamic';

const q = (p) => p.then((r) => r.data || []);
const ALL_VIEWS = [
  { key: 'overview', label: 'Overview', master: true },
  { key: 'tournaments', label: 'Tournaments', master: false },
  { key: 'players', label: 'Players', master: true },
  { key: 'ratings', label: 'Ratings', master: false },
  { key: 'teams', label: 'Teams', master: true },
  { key: 'fixtures', label: 'Fixtures', master: false },
  { key: 'standings', label: 'Standings', master: true },
  { key: 'rules', label: 'Rules', master: true },
  { key: 'access', label: 'Access', master: true },
];

function Tier({ tier }) {
  if (!tier) return <span className="muted">—</span>;
  return <span className={`tier tier-${tier.toLowerCase()}`}>{tier}</span>;
}

export default async function AdminPage({ searchParams }) {
  const acc = await requireStaff();
  const isMaster = acc.role === 'admin';
  const views = ALL_VIEWS.filter((v) => isMaster || !v.master);
  const requested = searchParams?.v;
  const view = views.some((v) => v.key === requested) ? requested : views[0].key;

  const supa = db();
  const needPlayers = ['overview', 'players', 'ratings', 'teams'].includes(view);
  const [players, tournaments] = await Promise.all([
    needPlayers ? q(supa.from('players').select('*').order('name')) : Promise.resolve([]),
    q(supa.from('tournaments').select('*').order('created_at', { ascending: false })),
  ]);
  // No tournament is open until one is picked from the Tournaments list.
  const t = tournaments.find((x) => x.id === searchParams?.t);

  // Load only what this tab needs, and load it all at once (not one step after another).
  // Ratings are global: they do not depend on which tournament is selected.
  const needRatings = view === 'ratings';
  const needTeams = ['overview', 'players', 'teams', 'fixtures', 'standings'].includes(view);
  const needAccounts = isMaster && view === 'access';
  const [ratingScores, settings, teams, matches, rosters, goals, accounts, rules] = await Promise.all([
    needRatings ? q(supa.from('rating_scores').select('*')) : Promise.resolve([]),
    supa.from('rating_settings').select('voter_count, voter_names').eq('id', 1).maybeSingle(),
    t && needTeams ? q(supa.from('teams').select('*').eq('tournament_id', t.id).order('name')) : Promise.resolve([]),
    t ? q(supa.from('matches').select('*').eq('tournament_id', t.id).order('match_date', { ascending: true, nullsFirst: false })) : Promise.resolve([]),
    t && needTeams
      ? q(supa.from('team_players').select('team_id, player_id, players(name), teams!inner(tournament_id)').eq('teams.tournament_id', t.id))
      : Promise.resolve([]),
    t && needTeams
      ? q(supa.from('goal_events').select('match_id, team_id, players!player_id(name), assist:players!assist_player_id(name), matches!inner(tournament_id)').eq('matches.tournament_id', t.id))
      : Promise.resolve([]),
    needAccounts ? q(supa.from('admin_account').select('id, username, role, voter_no').order('id')) : Promise.resolve([]),
    getRules(),
  ]);
  const voterCount = settings.data?.voter_count || 4;
  const voterNames = settings.data?.voter_names || [];

  const scoreMap = new Map(ratingScores.map((s) => [`${s.player_id}:${s.voter_no}`, String(Number(s.score))]));
  const teamById = new Map(teams.map((x) => [x.id, x]));
  // Keep the fixture order fixed: by date (undated last), then by home and away team name.
  // Without this, saving a score could move a match to a different place in the list.
  const teamName = (id) => teamById.get(id)?.name ?? '';
  matches.sort((a, b) => {
    if (a.match_date !== b.match_date) {
      if (!a.match_date) return 1;
      if (!b.match_date) return -1;
      return a.match_date < b.match_date ? -1 : 1;
    }
    return teamName(a.home_team_id).localeCompare(teamName(b.home_team_id))
      || teamName(a.away_team_id).localeCompare(teamName(b.away_team_id));
  });
  const rosterByTeam = {};
  for (const r of rosters) (rosterByTeam[r.team_id] ||= []).push({ id: r.player_id, name: r.players?.name });
  const teamOfPlayer = new Map();
  for (const r of rosters) teamOfPlayer.set(r.player_id, teamById.get(r.team_id)?.name);
  const scorers = {};
  for (const g of goals) {
    const key = `${g.match_id}:${g.team_id}`;
    (scorers[key] ||= []).push({ name: g.players?.name, assist: g.assist?.name || '' });
  }
  const allVoters = Array.from({ length: voterCount }, (_, i) => i + 1);
  // Scorers see and save only their own organizer column.
  const voters = isMaster ? allVoters : allVoters.filter((n) => n === acc.voter_no);
  // League rules are global, so they are the same whichever tournament is selected.
  const table = computeStandings(teams, matches, rules);
  const playedCount = matches.filter((m) => m.home_score != null).length;
  const tq = t ? `&t=${t.id}` : '';
  // Fixtures tab has two parts: the schedule (date, time, venue) and the scores.
  const fixPart = searchParams?.part === 'scores' ? 'scores' : 'schedule';
  const RATING_TABS = [
    { key: 'rate', label: 'Rate players' },
    { key: 'list', label: 'Player list' },
    { key: 'tiers', label: 'By tier' },
  ];
  const ratingsTab = RATING_TABS.some((x) => x.key === searchParams?.rv) ? searchParams.rv : 'rate';

  return (
    <>
      <section className="card hero admin-hero">
        <div className="admin-hero-row">
          <div>
            <p className="eyebrow">{isMaster ? 'Admin · Match control' : 'Scorer · Results entry'}</p>
            <h1>{t ? t.name : 'Tournaments'}</h1>
          </div>
        </div>
      </section>

      {searchParams?.msg && (
        <p className={(searchParams.msg.startsWith('Scorer ') && !searchParams.msg.startsWith('Scorer password')) || searchParams.msg.startsWith('Status saved') || searchParams.msg.startsWith('Final created') ? 'success' : 'error'}>
          {searchParams.msg}
        </p>
      )}

      {/* With a tournament selected, its own tabs come first. Players, ratings, rules and access follow below. */}
      {(() => {
        const TOUR = ['teams', 'fixtures', 'standings', 'tournaments'];
        // Scorers get only the Fixtures tab inside a tournament (no Settings, Teams or Standings).
        const tourViews = t ? views.filter((v) => TOUR.includes(v.key) && (isMaster || v.key === 'fixtures')) : [];
        // Without an open tournament, only the tabs that do not depend on one are shown.
        const NO_TOURNAMENT = ['tournaments', 'players', 'ratings', 'rules', 'access'];
        // Inside a tournament, only its own tabs are shown.
        const generalViews = views.filter((v) => !t && NO_TOURNAMENT.includes(v.key));
        const tab = (v) => (
          <Link key={v.key} href={`/admin?v=${v.key}${tq}`} className={v.key === view ? 'view-tab active' : 'view-tab'}>
            {v.key === 'tournaments' && t ? 'Settings' : v.label}
          </Link>
        );
        return (
          <>
            {t && tourViews.length > 0 && (
              <nav className="view-tabs" aria-label="Tournament sections">
                <Link href="/admin?v=tournaments" className="view-tab">← All tournaments</Link>
                {tourViews.map(tab)}
              </nav>
            )}
            {!t && (
              <nav className="view-tabs" aria-label="General sections">
                {generalViews.map(tab)}
              </nav>
            )}
          </>
        );
      })()}


      {view === 'overview' && isMaster && (
        <div className="stats">
          <div className="stat"><small>Players</small><strong>{players.length}</strong></div>
          <div className="stat"><small>Tournaments</small><strong>{tournaments.length}</strong></div>
          <div className="stat"><small>Teams</small><strong>{teams.length}</strong></div>
          <div className="stat"><small>Matches played</small><strong>{playedCount}/{matches.length}</strong></div>
        </div>
      )}

      {view === 'tournaments' && (isMaster || !t) && (
        <section className="card">
          <div className="card-head"><h2>Tournaments</h2></div>
          {!t && (
            <div className="archive-grid section-gap">
              {tournaments.length === 0 && <p className="muted">No tournaments yet. Create one below.</p>}
              {tournaments.map((x) => (
                <Link key={x.id} href={`/admin?v=${isMaster ? 'teams' : 'fixtures'}&t=${x.id}`} className="card archive-card mini-tile">
                  <span className="eyebrow">{x.status}</span>
                  <h2>{x.name}</h2>
                  <p className="muted small">{x.squads_locked ? 'Squads locked' : 'Squads open'}</p>
                </Link>
              ))}
            </div>
          )}
          {!t && isMaster && (
            <form action={act.createTournament} className="row section-gap">
              <label>New tournament<input name="name" placeholder="e.g. Winter Cup 2026" required /></label>
              <div><button className="btn">Create</button></div>
            </form>
          )}
          {t && (
            <form action={act.setTournamentStatus} className="row section-gap">
              <input type="hidden" name="tid" value={t.id} />
              <label>Status for {t.name}
                <select name="status" defaultValue={t.status}>
                  <option value="draft">Draft</option>
                  <option value="active">Active</option>
                  <option value="final">Final over</option>
                  <option value="finished">Finished</option>
                </select>
              </label>
              <div><button className="btn">Save status</button></div>
            </form>
          )}
          {t && (
            <div className={t.squads_locked ? 'lock-bar locked section-gap' : 'lock-bar section-gap'}>
              <div>
                <strong>{t.squads_locked ? 'Squads are locked' : 'Squads are open'}</strong>
                <p className="muted small">
                  {t.squads_locked
                    ? 'Teams and players cannot change until you unlock.'
                    : 'Lock squads once the tournament starts so nobody changes a team by mistake.'}
                </p>
              </div>
              <form action={act.setSquadLock} className="no-busy">
                <input type="hidden" name="tid" value={t.id} />
                <input type="hidden" name="locked" value={t.squads_locked ? '' : 'on'} />
                <button className={t.squads_locked ? 'btn ghost' : 'btn'}>{t.squads_locked ? 'Unlock squads' : 'Lock squads'}</button>
              </form>
            </div>
          )}
          {t && (
            <div className="danger-zone section-gap">
              <div>
                <strong>Delete {t.name}</strong>
                <p className="muted small">Removes its teams, fixtures, goals and ratings. Players stay in the player list.</p>
              </div>
              <TypeToConfirm
                action={act.deleteTournament}
                phrase={t.name}
                buttonLabel="Delete tournament"
                title="Delete this tournament?"
                description="This permanently deletes the tournament with its teams, fixtures, goals and ratings. Players stay in the player list. It cannot be undone."
                confirmLabel="Delete tournament"
              >
                <input type="hidden" name="tid" value={t.id} />
              </TypeToConfirm>
            </div>
          )}
        </section>
      )}

      {view === 'players' && isMaster && (
        <section className="card">
          <div className="card-head"><h2>Players</h2></div>
          {(
            <div className="danger-zone">
              <div>
                <strong>Remove all players</strong>
                <p className="muted small">
                  Clears the player list, every team squad, ratings and goal records. Teams and fixtures stay.
                </p>
              </div>
              <TypeToConfirm
                action={act.removeAllPlayers}
                phrase="REMOVE ALL"
                buttonLabel="Remove all players"
                title={`Remove all ${players.length} players?`}
                description="This clears the player list, every team squad, all ratings and all goal records. Teams and fixtures stay. It cannot be undone."
                confirmLabel="Remove all players"
                disabled={players.length === 0}
              />
            </div>
          )}
          <div className="grid two">
            <form action={act.addPlayersBulk} className="match stack">
              <strong>Add many players</strong>
              <p className="muted small">Paste one name per line. Numbers like "1." and hidden characters are removed automatically.</p>
              <textarea name="names" rows={8} placeholder={'Rahul Sharma\nAmit Verma\nRohit Singh'} required />
              <div><button className="btn">Add players</button></div>
            </form>
            <form action={act.addPlayer} className="match stack">
              <strong>Add one player</strong>
              <label>Name<input name="name" placeholder="Full name" required maxLength={60} /></label>
              <div><button className="btn ghost">Add player</button></div>
            </form>
          </div>
          <div className="table-wrap section-gap">
            <table>
              <thead><tr><th>Name</th><th>Final rating</th><th>Tier</th><th>Team</th><th></th></tr></thead>
              <tbody>
                {players.map((p) => (
                  <tr key={p.id} data-row>
                    <td>{p.name}</td>
                    <td>{p.final_rating ?? '—'}</td>
                    <td><Tier tier={p.tier} /></td>
                    <td>{teamOfPlayer.get(p.id) ?? <span className="muted">—</span>}</td>
                    <td>
                      <ConfirmForm action={act.removePlayer} message={`Remove ${p.name} from the player list?`}>
                        <input type="hidden" name="id" value={p.id} />
                        <button className="btn danger">Remove</button>
                      </ConfirmForm>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {view === 'ratings' && (
        <section className="card">
          <div className="card-head">
            <h2>Ratings</h2>
          </div>
          <nav className="view-tabs" aria-label="Ratings sections">
            {RATING_TABS.map((tab) => (
              <Link key={tab.key} href={`/admin?v=ratings&rv=${tab.key}`} className={`view-tab${ratingsTab === tab.key ? ' active' : ''}`}>
                {tab.label}
              </Link>
            ))}
          </nav>

          {ratingsTab === 'rate' && (
            <div className="section-gap stack">
              <div className="tier-legend">
                {TIERS.map((x) => (
                  <span key={x.name} className={`tier tier-${x.name.toLowerCase()}`}>{x.name} <b>{x.range}</b></span>
                ))}
              </div>
              {isMaster && (
                <form action={act.setVoterCount} className="row">
                  <label>Organizers who rate each player
                    <input name="voter_count" type="number" min="1" max="20" defaultValue={voterCount} />
                  </label>
                  <div><button className="btn ghost">Save organizers</button></div>
                </form>
              )}
              {isMaster && (
                <OrganizerNames
                  organizers={allVoters.map((n) => ({ no: n, name: voterNames[n - 1] || '' }))}
                  action={act.setVoterNames}
                />
              )}
              <div className="row">
                <RatingPopup
                  players={players.map((p) => ({ id: p.id, name: p.name }))}
                  organizers={voters.map((n) => ({ no: n, name: voterNames[n - 1] || `Org ${n}` }))}
                  lockedVoter={isMaster ? null : (voters[0] ?? null)}
                />
              </div>
            </div>
          )}

          {ratingsTab === 'list' && (
            <div className="section-gap stack">
              <div className="table-wrap">
                <table className="score-grid">
                  <thead><tr><th>Player</th>{voters.map((n) => <th key={n}>{voterNames[n - 1] || `Org ${n}`}</th>)}<th>Final</th><th>Tier</th></tr></thead>
                  <tbody>
                    {players.map((p) => (
                      <tr key={p.id}>
                        <td>{p.name}</td>
                        {voters.map((n) => (
                          <td key={n}>{scoreMap.get(`${p.id}:${n}`) ?? '—'}</td>
                        ))}
                        <td className="pts">{p.final_rating ?? '—'}</td>
                        <td><Tier tier={p.tier} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="muted small">Final = average of all organizers' ratings.</p>
            </div>
          )}

          {ratingsTab === 'tiers' && (
            <div className="section-gap stack">
              {TIERS.map((x) => {
                const group = players.filter((p) => String(p.tier || '').toLowerCase() === x.name.toLowerCase());
                return (
                  <div key={x.name} className="stack">
                    <div className="row">
                      <strong className={`tier tier-${x.name.toLowerCase()}`}>{x.name}</strong>
                      <span className="muted small">{x.range} · {group.length} {group.length === 1 ? 'player' : 'players'}</span>
                    </div>
                    {group.length ? (
                      <ul className="org-list">
                        {group.map((p) => (
                          <li key={p.id}><span>{p.name}</span><b>{p.final_rating}</b></li>
                        ))}
                      </ul>
                    ) : (
                      <p className="muted small">No players in this tier yet.</p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {view === 'teams' && isMaster && (
        <section className="card">
          {!t ? (
            <p className="muted">Open a tournament from the Tournaments tab first.</p>
          ) : (
            <>
              <div className="card-head"><h2>Teams</h2></div>

              <form action={act.createTeam} className="match stack section-gap" encType="multipart/form-data">
                <input type="hidden" name="tid" value={t.id} />
                <strong>Add a team</strong>
                <div className="row">
                  <label>Team name<input name="name" required disabled={t.squads_locked} /></label>
                  <label>Logo (PNG, JPG or WebP, under 2 MB)<input name="logo" type="file" accept="image/png,image/jpeg,image/webp" disabled={t.squads_locked} /></label>
                  <div><button className="btn" disabled={t.squads_locked}>Add team</button></div>
                </div>
              </form>

              <div className="team-grid section-gap">
                {teams.map((tm) => {
                  const squad = rosterByTeam[tm.id] || [];
                  const inSquad = new Set(squad.map((p) => p.id));
                  const available = players.filter((p) => !inSquad.has(p.id));
                  const locked = t.squads_locked;
                  return (
                    <div key={tm.id} className="match stack team-card">
                      <div className="team-head">
                        <span className="team">
                          {tm.logo_url
                            ? <img src={tm.logo_url} alt="" className="logo-xl" />
                            : <ClubBadge />}
                          <span className="team-name">
                            <strong>{tm.name}</strong>
                            <span className="muted small">{squad.length} players</span>
                          </span>
                        </span>
                        <ConfirmForm className="team-del" action={act.deleteTeam} message={`Delete the team ${tm.name}? Its squad will be removed.`}>
                          <input type="hidden" name="id" value={tm.id} />
                          <button className="btn danger trash-btn" disabled={locked} aria-label={`Delete ${tm.name}`} title="Delete team">
                            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="M6 6l1 14h10l1-14" /><path d="M10 11v6M14 11v6" />
                            </svg>
                          </button>
                        </ConfirmForm>
                      </div>

                      <details className="squad-drop" name="teams">
                        <summary>
                          <span>Players ({squad.length})</span>
                          <span className="chev" aria-hidden="true">▾</span>
                        </summary>
                      <div className="squad-rows">
                        {squad.length === 0 && <span className="muted small">No players yet</span>}
                        {squad.map((p) => (
                          <form key={p.id} action={act.removeTeamPlayer} className="squad-row">
                            <input type="hidden" name="teamId" value={tm.id} />
                            <input type="hidden" name="playerId" value={p.id} />
                            <span>{p.name}</span>
                            <button className="chip-x" aria-label={`Remove ${p.name}`} disabled={locked}>×</button>
                          </form>
                        ))}
                      </div>

                      <form action={act.addTeamPlayer} className="row add-player">
                        <input type="hidden" name="tid" value={t.id} />
                        <input type="hidden" name="teamId" value={tm.id} />
                        <label>Add player
                          <select name="playerId" defaultValue="" required disabled={locked}>
                            <option value="" disabled>Choose a player</option>
                            {available.map((p) => {
                              const other = teamOfPlayer.get(p.id);
                              return (
                                <option key={p.id} value={p.id}>
                                  {p.name}{other ? ` (in ${other})` : ''}
                                </option>
                              );
                            })}
                          </select>
                        </label>
                        <div><button className="btn ghost" disabled={locked}>Add</button></div>
                      </form>
                      </details>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </section>
      )}

      {view === 'rules' && isMaster && (
        <section className="card">
          {(
            <form action={act.saveRules} className="stack">
              <div className="card-head"><h2>Rules page</h2></div>

              <div className="grid three">
                <label>Points for a win<input name="points_win" type="number" min="0" max="10" defaultValue={rules.points_win} /></label>
                <label>Points for a draw<input name="points_draw" type="number" min="0" max="10" defaultValue={rules.points_draw} /></label>
                <label>Points for a loss<input name="points_loss" type="number" min="0" max="10" defaultValue={rules.points_loss} /></label>
              </div>

              <label>Additional rules (shown as written)
                <textarea name="rules_text" rows={8} defaultValue={rules.rules_text} placeholder={'e.g.\nFair play points are not used.\nMatches last 2 × 25 minutes.\nSubstitutions are unlimited.'} />
              </label>
              <div><button className="btn">Save rules</button></div>
            </form>
          )}
        </section>
      )}

      {view === 'access' && isMaster && (
        <section className="card">
          <div className="card-head"><h2>Scorer accounts</h2></div>
          <form action={act.createScorer} className="match stack">
            <strong>Create a scorer</strong>
            <div className="row">
              <label>Username<input name="username" placeholder="e.g. ravi_scorer" required maxLength={30} /></label>
              <label>Starting password<input name="password" type="password" minLength={8} required /></label>              <div><button className="btn">Create scorer</button></div>
            </div>
          </form>
          <div className="stack section-gap">
            {accounts.filter((a) => a.role === 'scorer').length === 0 && <p className="muted">No scorer accounts yet.</p>}
            {accounts.filter((a) => a.role === 'scorer').map((a) => (
              <div key={a.id} className="list-row">
                <span>
                  <strong>{a.username}</strong>{' '}
                  <span className="muted small">{a.voter_no ? `rates as Organizer ${a.voter_no}` : 'no organizer number'}</span>
                </span>
                <form action={act.setScorerSlot} className="slot-form">
                  <input type="hidden" name="id" value={a.id} />
                  <input name="voter_no" type="number" min="1" max="20" defaultValue={a.voter_no ?? ''} placeholder="Org #" aria-label="Organizer number" />
                  <button className="btn ghost">Save</button>
                </form>
                <form action={act.resetScorerPassword} className="slot-form">
                  <input type="hidden" name="id" value={a.id} />
                  <input name="password" type="password" minLength={8} placeholder="New password" aria-label={`New password for ${a.username}`} required />
                  <button className="btn ghost">Reset password</button>
                </form>
                <ConfirmForm action={act.removeScorer} message={`Remove the scorer account ${a.username}?`}>
                  <input type="hidden" name="id" value={a.id} />
                  <button className="btn danger">Remove</button>
                </ConfirmForm>
              </div>
            ))}
          </div>
        </section>
      )}

      {view === 'fixtures' && (
        <section className="card">
          {!t ? (
            <p className="muted">Open a tournament from the Tournaments tab first.</p>
          ) : (
            <>
              <div className="card-head"><h2>Fixtures</h2></div>
              {isMaster && (
                <div className="row">
                  <form action={act.generateFixtures}>
                    <input type="hidden" name="tid" value={t.id} />
                    <button className="btn">Generate round robin</button>
                  </form>
                  <form action={act.createFinal}>
                    <input type="hidden" name="tid" value={t.id} />
                    <button className="btn">Create final from top two</button>
                  </form>
                </div>
              )}
              <nav className="view-tabs section-gap" aria-label="Fixture parts">
                <Link href={`/admin?v=fixtures&t=${t.id}&part=schedule`} className={fixPart === 'schedule' ? 'view-tab active' : 'view-tab'}>Schedule</Link>
                <Link href={`/admin?v=fixtures&t=${t.id}&part=scores`} className={fixPart === 'scores' ? 'view-tab active' : 'view-tab'}>Scores</Link>
              </nav>

              {fixPart === 'schedule' ? (
                <div className="stack section-gap">
                  {isMaster && matches.length > 0 && (
                    <form action={act.setVenueForAll} className="card stack">
                      <input type="hidden" name="tid" value={t.id} />
                      <strong>One venue for all matches</strong>
                      <div className="row">
                        <label>Venue<input name="venue" placeholder="Ground or court" /></label>
                        <div><button className="btn ghost">Set for all matches</button></div>
                      </div>
                    </form>
                  )}
                  {matches.length === 0 && <p className="muted">No fixtures yet.</p>}
                  {matches.map((m) => {
                    const home = teamById.get(m.home_team_id);
                    const away = teamById.get(m.away_team_id);
                    return (
                      <ScheduleForm
                        key={m.id}
                        action={act.updateSchedule}
                        mid={m.id}
                        title={`${m.stage === 'final' ? '🏆 Final · ' : ''}${home?.name ?? 'TBD'} vs ${away?.name ?? 'TBD'}`}
                        homeName={home?.name ?? 'Home'}
                        awayName={away?.name ?? 'Away'}
                        homeLogo={home?.logo_url}
                        awayLogo={away?.logo_url}
                        initial={{
                          date: m.match_date ?? '',
                          time: m.match_time?.slice(0, 5) ?? '',
                          venue: m.venue ?? '',
                        }}
                      />
                    );
                  })}
                </div>
              ) : (
                <div className="stack section-gap">
                  {matches.length === 0 && <p className="muted">No fixtures yet.</p>}
                  {matches.map((m) => {
                    const home = teamById.get(m.home_team_id);
                    const away = teamById.get(m.away_team_id);
                    return (
                      <MatchForm
                        key={`${m.id}:${m.home_score}:${m.away_score}:${(scorers[`${m.id}:${m.home_team_id}`] || []).map((g) => `${g.name}>${g.assist}`).join('|')}:${(scorers[`${m.id}:${m.away_team_id}`] || []).map((g) => `${g.name}>${g.assist}`).join('|')}`}
                        action={act.updateMatch}
                        mid={m.id}
                        title={`${m.stage === 'final' ? '🏆 Final · ' : ''}${home?.name ?? 'TBD'} vs ${away?.name ?? 'TBD'}`}
                        meta={`${m.match_date ?? 'Date TBA'} · ${m.match_time?.slice(0, 5) ?? 'Time TBA'}`}
                        homeName={home?.name ?? 'Home'}
                        awayName={away?.name ?? 'Away'}
                        homeLogo={home?.logo_url}
                        awayLogo={away?.logo_url}
                        homeSquad={(rosterByTeam[m.home_team_id] || []).map((p) => p.name).sort()}
                        awaySquad={(rosterByTeam[m.away_team_id] || []).map((p) => p.name).sort()}
                        initial={{
                          homeScore: m.home_score ?? '',
                          awayScore: m.away_score ?? '',
                          homeScorers: scorers[`${m.id}:${m.home_team_id}`] || [],
                          awayScorers: scorers[`${m.id}:${m.away_team_id}`] || [],
                        }}
                      />
                    );
                  })}
                </div>
              )}
            </>
          )}
        </section>
      )}

      {view === 'standings' && (
        <section className="card">
          {!t ? (
            <p className="muted">Open a tournament from the Tournaments tab first.</p>
          ) : (
            <>
              <div className="card-head">
                <h2>Standings</h2>
              </div>
              <div className="table-wrap section-gap">
                <table>
                  <thead><tr><th>#</th><th>Team</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GF</th><th>GA</th><th>GD</th><th>Pts</th></tr></thead>
                  <tbody>
                    {table.map((r, i) => (
                      <tr key={r.team.id}>
                        <td>{i + 1}</td>
                        <td>
                          <span className="team">
                            {r.team.logo_url ? <img src={r.team.logo_url} alt="" /> : <ClubBadge />}
                            <span>{r.team.name}</span>
                          </span>
                        </td>
                        <td>{r.p}</td><td>{r.w}</td><td>{r.d}</td><td>{r.l}</td>
                        <td>{r.gf}</td><td>{r.ga}</td><td>{r.gd > 0 ? `+${r.gd}` : r.gd}</td>
                        <td className="pts">{r.pts}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      )}
    </>
  );
}
