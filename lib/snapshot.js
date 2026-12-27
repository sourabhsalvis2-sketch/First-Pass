import { db } from './supabase';
import { withColors } from './colors';
import { fetchGoals } from './goals';
import { byKickoff, inOrder, scoreOf, shortName, stateOf } from './matches';
import { loadPeople } from './people';
import { getRules } from './rules';
import { computeStandings } from './standings';
import { clock, clockOf, dayWord, longDay, today } from './time';
import { whatsappLink } from './share';
import { scorerName } from './tournament';

const list = async (query) => (await query).data || [];

// Where to go from a match: the next one tonight, the one being played, or the table.
function nextUp({ m, state, matches, goals, teamById, table }) {
  const names = (x) => `${teamById.get(x.home_team_id)?.name} v ${teamById.get(x.away_team_id)?.name}`;
  const others = matches.filter((x) => x.id !== m.id).sort(byKickoff);
  const on = others.find((x) => stateOf(x) === 'playing');
  if (on && state !== 'playing') {
    const s = scoreOf(on, goals);
    return { href: `/admin/match/${on.id}`, title: 'Playing now', sub: `${teamById.get(on.home_team_id)?.name} ${s.home}–${s.away} ${teamById.get(on.away_team_id)?.name}`, short: 'Match being played' };
  }
  const now = today();
  const next = others.find((x) => stateOf(x) === 'next' && x.match_date === (state === 'done' ? now : m.match_date || now));
  if (next) return { href: `/admin/match/${next.id}`, title: `Next ${next.match_date === now ? dayWord(next).toLowerCase() : longDay(next.match_date)}${next.match_time ? `, ${clock(next.match_time)}` : ''}`, sub: names(next), short: 'Next match' };
  if (state === 'done' && m.stage === 'league' && table[0]?.p) return { href: '/table', title: 'See the table', sub: `${table[0].team.name} are first`, short: 'Table' };
  return { href: '/admin/matches', title: 'All matches', sub: 'Other days and finished scores', short: 'All matches' };
}

// Everything the match page for scorers shows, worked out for the person who is signed in.
// The page asks for it again every few seconds, so a second phone always sees the same match.
export async function matchSnapshot(id, acc) {
  const { data: m } = await db().from('matches').select('*').eq('id', id).maybeSingle();
  if (!m) return null;
  // Until ui_overhaul.sql has been run, there is nowhere to keep a match that is being played.
  const ready = 'state' in m;
  const [{ data: t }, teams, matches, roster, people, rules, late] = await Promise.all([
    db().from('tournaments').select('*').eq('id', m.tournament_id).single(),
    list(db().from('teams').select('*').eq('tournament_id', m.tournament_id)),
    list(db().from('matches').select('*').eq('tournament_id', m.tournament_id)),
    list(db().from('team_players').select('team_id, player_id, players(name)').in('team_id', [m.home_team_id, m.away_team_id])),
    loadPeople(),
    getRules(),
    ready ? list(db().from('late_goals').select('*, players!player_id(name), assist:players!assist_player_id(name)').eq('match_id', m.id).is('answer', null).order('scored_at')) : [],
  ]);
  const goals = inOrder(await fetchGoals((b) => b.in('match_id', matches.map((x) => x.id))));
  const colored = withColors(teams);
  const teamById = new Map(colored.map((x) => [x.id, x]));
  const state = stateOf(m);
  const mine = goals.filter((g) => g.match_id === m.id);

  const squad = (team) => roster.filter((r) => r.team_id === team && r.players).map((r) => ({ id: r.player_id, name: r.players.name })).sort((a, b) => a.name.localeCompare(b.name));
  const side = (team) => {
    const x = teamById.get(team);
    return { id: team, name: x?.name || 'To be decided', short: shortName(x?.name || ''), logo_url: x?.logo_url || null, color: x?.color || '#DDE2EC', ink: x?.ink || '#14213F', squad: squad(team) };
  };
  const sideOf = (g) => (g.team_id === m.home_team_id ? 'home' : 'away');
  const view = (g) => ({
    key: g.goal_key, side: sideOf(g), playerId: g.player_id, who: g.players?.name || 'Unknown',
    assistId: g.assist_player_id ?? null, assist: g.assist?.name || '', own: Boolean(g.own_goal),
  });
  const list_ = mine.map(view);
  const score = scoreOf(m, goals);
  const bare = { home: 0, away: 0 };
  if (state === 'done') for (const s of ['home', 'away']) bare[s] = Math.max(0, score[s] - list_.filter((g) => g.side === s).length);

  const nameOf = (account) => people.nameById.get(account) || 'Someone';
  const near = (x) => mine.find((g) => g.player_id === x.player_id && g.team_id === x.team_id && g.scored_at && Math.abs(new Date(g.scored_at) - new Date(x.scored_at)) < 10 * 60 * 1000);
  const waiting = late.map((x) => {
    const same = near(x);
    return {
      ...view({ ...x, goal_key: x.goal_key }), at: clockOf(x.scored_at), sentBy: nameOf(x.sent_by), byMe: x.sent_by === acc.id,
      same: same ? `${same.added_by === acc.id ? 'You' : nameOf(same.added_by)} added the same scorer at ${clockOf(same.scored_at)}.` : '',
    };
  });
  const table = computeStandings(colored, matches, rules);
  const names = { home: [], away: [] };
  for (const g of mine) names[sideOf(g)].push({ who: scorerName(g) });
  const home = side(m.home_team_id);
  const away = side(m.away_team_id);
  const day = longDay(m.match_date);
  const time = clock(m.match_time);

  return {
    ready, id: m.id, tid: m.tournament_id, tname: t?.name || '', final: m.stage === 'final', state, home, away, score,
    pens: m.home_pens != null && m.away_pens != null ? { home: m.home_pens, away: m.away_pens } : null,
    goals: list_, bare, late: waiting,
    scorer: state === 'playing' ? { name: nameOf(m.scorer_id), mine: m.scorer_id === acc.id || m.scorer_id == null } : null,
    points: { win: rules.points_win, draw: rules.points_draw },
    day, time, kick: clock(m.match_time, true), venue: m.venue || '', date: m.match_date || '', clock: m.match_time ? String(m.match_time).slice(0, 5) : '',
    next: nextUp({ m, state, matches, goals, teamById, table }),
    share: whatsappLink({ tournament: t?.name, home, away, match: m, score, names: score ? names : null, when: state === 'next' ? [m.match_date && day, time, m.venue].filter(Boolean).join(', ') : '' }),
  };
}
