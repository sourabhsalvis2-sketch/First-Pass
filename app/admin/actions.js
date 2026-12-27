'use server';

import { randomUUID } from 'crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { db } from '@/lib/supabase';
import { SCHEMA } from '@/lib/config';
import { requireAdmin, requireStaff, setAdminCookie, clearAdminCookie } from '@/lib/admin';
import { hashPassword, verifyPassword } from '@/lib/auth';
import { isValidRating, tierFor } from '@/lib/tiers';
import { computeStandings } from '@/lib/standings';
import { getRules } from '@/lib/rules';
import { isDone, stateOf } from '@/lib/matches';
import { missingPairs } from '@/lib/pairs';

// Everything the admin and the scorers can change, apart from the scoring itself (app/admin/score/route.js).
// Every action answers with { ok, note } or { error }, in words for the person who pressed the button.

const text = (x, max = 200) => String(x ?? '').trim().slice(0, max);
const same = (a, b) => String(a) === String(b);
const some = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
// Cleans a pasted name: removes hidden characters and list numbers like "12." or "3)".
const cleanName = (s) => String(s ?? '').replace(/[\u200B-\u200F\u2060\uFEFF]/g, '').replace(/^\s*\d+\s*[.)-]\s*/, '').replace(/\s+/g, ' ').trim();

// A reason the person can do something about. Anything else is a fault and only its log says what it was.
class Stop extends Error {}
const stop = (message) => { throw new Stop(message); };
const NEEDS_SCRIPT = 'The site\'s database needs its one-time update for this (ui_overhaul.sql).';

async function run(query) {
  const { data, error } = await query;
  if (error?.code === 'PGRST202' || error?.code === 'PGRST204') stop(NEEDS_SCRIPT);
  if (error) throw new Error(`${error.code}: ${error.message}`);
  return data || [];
}
const one = async (query) => (await run(query))[0] || null;

async function answer(work) {
  try {
    const got = await work();
    // Shows the change on every page at once, also on the one that is open.
    revalidatePath('/', 'layout');
    return { ok: true, ...(typeof got === 'string' ? { note: got } : got) };
  } catch (e) {
    if (e instanceof Stop) return { error: e.message };
    console.error(e);
    return { error: 'That wasn\'t saved. Try again.' };
  }
}

const tournament = async (tid) => (await one(db().from('tournaments').select('*').eq('id', text(tid)))) || stop('This tournament isn\'t here any more.');
const team = async (id) => (await one(db().from('teams').select('*').eq('id', text(id)))) || stop('This team isn\'t here any more.');
const matchesOf = (tid) => run(db().from('matches').select('*').eq('tournament_id', tid));
// Squads can't change once the admin has locked them.
async function squadsOpen(tid) {
  if ((await tournament(tid)).squads_locked) stop('Squads are locked. Unlock them first.');
}

// ---------- your own account ----------
export async function logout() {
  clearAdminCookie();
  redirect('/admin/login?out=1');
}

export async function changePassword({ now, next, again }) {
  const acc = await requireStaff();
  return answer(async () => {
    if (!verifyPassword(String(now ?? ''), acc.password_hash)) stop('That isn\'t the password you use now.');
    if (String(next ?? '').length < 8) stop('The new password needs at least 8 characters.');
    if (next !== again) stop('The two new passwords are different.');
    if (next === now) stop('Pick a password you don\'t use now.');
    const password_hash = hashPassword(String(next));
    await run(db().from('admin_account').update({ password_hash }).eq('id', acc.id).select('id'));
    setAdminCookie({ id: acc.id, password_hash });
    return 'Your new password is saved.';
  });
}

// ---------- tournaments ----------
export async function createTournament({ name }) {
  await requireAdmin();
  return answer(async () => {
    const n = text(name, 80) || stop('Type a name first.');
    const t = await one(db().from('tournaments').insert({ name: n, voter_count: 4 }).select('id'));
    return { id: t.id };
  });
}

const SAID = {
  draft: (n) => `${n} is off the site. Only signed-in people see it.`,
  active: (n) => `${n} is on the site.`,
  final: (n) => `${n} is on the home page again.`,
  finished: (n) => `${n} is in the past tournaments now.`,
};
export async function setStatus({ tid, status }) {
  await requireAdmin();
  return answer(async () => {
    if (!Object.hasOwn(SAID, status)) stop('That isn\'t possible.');
    const t = await tournament(tid);
    await run(db().from('tournaments').update({ status }).eq('id', t.id).select('id'));
    return SAID[status](t.name);
  });
}

// Deletes a tournament with its teams, matches and goals. Players stay in the player list.
export async function deleteTournament({ tid, word }) {
  await requireAdmin();
  return answer(async () => {
    const t = await tournament(tid);
    if (text(word).toLowerCase() !== t.name.trim().toLowerCase()) stop(`Type ${t.name} exactly to delete it.`);
    const matches = (await matchesOf(t.id)).map((m) => m.id);
    const teams = (await run(db().from('teams').select('id').eq('tournament_id', t.id))).map((x) => x.id);
    if (matches.length) await run(db().from('goal_events').delete().in('match_id', matches).select('match_id'));
    await run(db().from('matches').delete().eq('tournament_id', t.id).select('id'));
    if (teams.length) await run(db().from('team_players').delete().in('team_id', teams).select('team_id'));
    await run(db().from('teams').delete().eq('tournament_id', t.id).select('id'));
    await run(db().from('tournaments').delete().eq('id', t.id).select('id'));
    return `${t.name} is deleted.`;
  });
}

// The same points and rules count for every tournament.
export async function saveRules({ win, draw, loss, words }) {
  await requireAdmin();
  return answer(async () => {
    const [w, d, l] = [win, draw, loss].map((x) => (Number.isInteger(x) && x >= 0 && x <= 10 ? x : stop('Points go from 0 to 10.')));
    await run(db().from('rule_settings').upsert({ id: 1, points_win: w, points_draw: d, points_loss: l, rules_text: text(words, 5000), updated_at: new Date().toISOString() }).select('id'));
    return `Saved. The table now uses ${w}, ${d} and ${l} points.`;
  });
}

// ---------- teams and squads ----------
const LOGO_TYPES = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
async function uploadLogo(file, tid) {
  if (!file || typeof file === 'string' || file.size === 0) return null;
  const ext = LOGO_TYPES[file.type] || stop('The logo has to be a PNG, JPG or WebP picture.');
  if (file.size > 2 * 1024 * 1024) stop('The logo has to be under 2 MB.');
  const path = `${SCHEMA}/${tid}/${randomUUID()}.${ext}`;
  const { error } = await db().storage.from('logos').upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type, upsert: false });
  if (error) throw new Error(error.message);
  return db().storage.from('logos').getPublicUrl(path).data.publicUrl;
}

export async function addTeam(form) {
  await requireAdmin();
  return answer(async () => {
    const tid = (await tournament(form.get('tid'))).id;
    await squadsOpen(tid);
    const name = text(form.get('name'), 60) || stop('Type the team\'s name first.');
    const logo_url = await uploadLogo(form.get('logo'), tid);
    const t = await one(db().from('teams').insert({ tournament_id: tid, name, logo_url }).select('id'));
    return { id: t.id, note: `${name} is added.` };
  });
}

export async function saveLogo(form) {
  await requireAdmin();
  return answer(async () => {
    const t = await team(form.get('id'));
    const logo_url = (await uploadLogo(form.get('logo'), t.tournament_id)) || stop('Pick a picture first.');
    await run(db().from('teams').update({ logo_url }).eq('id', t.id).select('id'));
    return 'The new logo is saved.';
  });
}

export async function renameTeam({ id, name }) {
  await requireAdmin();
  return answer(async () => {
    const n = text(name, 60) || stop('Type a name first.');
    await run(db().from('teams').update({ name: n }).eq('id', (await team(id)).id).select('id'));
    return 'The new name is saved.';
  });
}

export async function setTeamColor({ id, color }) {
  await requireAdmin();
  return answer(async () => {
    if (!/^#[0-9A-Fa-f]{6}$/.test(String(color))) stop('Pick a colour first.');
    await run(db().from('teams').update({ color }).eq('id', (await team(id)).id).select('id'));
    return 'The new colour is saved.';
  });
}

const playingNow = async (tid) => (await matchesOf(tid)).filter((m) => stateOf(m) === 'playing');
export async function deleteTeam({ id }) {
  await requireAdmin();
  return answer(async () => {
    const t = await team(id);
    await squadsOpen(t.tournament_id);
    if ((await playingNow(t.tournament_id)).some((m) => m.home_team_id === t.id || m.away_team_id === t.id)) stop(`${t.name} are playing now. End their match first.`);
    await run(db().from('teams').delete().eq('id', t.id).select('id'));
    return `${t.name} is deleted.`;
  });
}

export async function setSquadLock({ tid, locked }) {
  await requireAdmin();
  return answer(async () => {
    await run(db().from('tournaments').update({ squads_locked: Boolean(locked) }).eq('id', (await tournament(tid)).id).select('id'));
    return '';
  });
}

// Puts a player in a team of this tournament and takes them out of their old one. No team: only takes them out.
async function putInTeam(tid, player, to) {
  await squadsOpen(tid);
  const teams = await run(db().from('teams').select('id, name').eq('tournament_id', tid));
  const next = to ? teams.find((x) => same(x.id, to)) || stop('That team isn\'t in this tournament.') : null;
  await run(db().from('team_players').delete().in('team_id', teams.map((x) => x.id)).eq('player_id', player.id).select('team_id'));
  if (next) await run(db().from('team_players').insert({ team_id: next.id, player_id: player.id }).select('team_id'));
  return next;
}
const player = async (id) => (await one(db().from('players').select('id, name').eq('id', text(id)))) || stop('This player isn\'t here any more.');

export async function movePlayer({ tid, id, to }) {
  await requireAdmin();
  return answer(async () => {
    const p = await player(id);
    const next = await putInTeam((await tournament(tid)).id, p, to);
    return next ? `${p.name} plays for ${next.name} now.` : `${p.name} has no team now.`;
  });
}

// Adds someone from the player list to a team. A name that isn't in the list yet is added to it.
export async function addToTeam({ tid, team: to, name }) {
  await requireAdmin();
  return answer(async () => {
    const t = await tournament(tid);
    await squadsOpen(t.id);
    const n = cleanName(name).slice(0, 60) || stop('Type a name first.');
    const list = await run(db().from('players').select('id, name'));
    const p = list.find((x) => x.name.toLowerCase() === n.toLowerCase()) || await one(db().from('players').insert({ name: n }).select('id, name'));
    const next = await putInTeam(t.id, p, to);
    return `${p.name} plays for ${next.name} now.`;
  });
}

// ---------- players ----------
export async function addPlayers({ names }) {
  await requireAdmin();
  return answer(async () => {
    const list = [...new Set(String(names ?? '').split(/\r?\n/).map(cleanName).filter(Boolean))];
    if (!list.length) stop('Type at least one name.');
    if (list.length > 200) stop('Add up to 200 names at a time.');
    const long = list.find((n) => n.length > 60);
    if (long) stop(`"${long.slice(0, 30)}..." is too long. A name has up to 60 characters.`);
    const had = new Set((await run(db().from('players').select('name'))).map((p) => p.name.toLowerCase()));
    const fresh = list.filter((n) => !had.has(n.toLowerCase()));
    if (fresh.length) await run(db().from('players').upsert(fresh.map((name) => ({ name })), { onConflict: 'name', ignoreDuplicates: true }).select('id'));
    const old = list.length - fresh.length;
    return [fresh.length ? `${some(fresh.length, 'player')} added.` : 'Nobody was added.', old && (old === 1 ? '1 was in the list already.' : `${old} were in the list already.`)].filter(Boolean).join(' ');
  });
}

export async function renamePlayer({ id, name }) {
  await requireAdmin();
  return answer(async () => {
    const p = await player(id);
    const n = cleanName(name).slice(0, 60) || stop('Type a name first.');
    const twin = (await run(db().from('players').select('id, name'))).find((x) => x.id !== p.id && x.name.toLowerCase() === n.toLowerCase());
    if (twin) stop(`${twin.name} is in the list already.`);
    await run(db().from('players').update({ name: n }).eq('id', p.id).select('id'));
    return 'The new name is saved.';
  });
}

// Removing a player takes their goals along, so it has to wait while one of those goals is part of a running match.
async function notScoringNow(ids) {
  const on = (await run(db().from('matches').select('*'))).filter((m) => stateOf(m) === 'playing').map((m) => m.id);
  if (!on.length) return;
  let goals = db().from('goal_events').select('match_id').in('match_id', on);
  if (ids) goals = goals.in('player_id', ids);
  if ((await run(goals)).length) stop(ids ? 'This player scored in the match being played. Wait until it ends.' : 'A match is being played. Wait until it ends.');
}
export async function removePlayer({ id }) {
  await requireAdmin();
  return answer(async () => {
    const p = await player(id);
    await notScoringNow([p.id]);
    await run(db().from('players').delete().eq('id', p.id).select('id'));
    return `${p.name} is removed.`;
  });
}

// Clears the whole player list. Squads, ratings and goals of those players go too; teams, matches and scores stay.
export async function removeAllPlayers({ word }) {
  await requireAdmin();
  return answer(async () => {
    if (text(word) !== 'REMOVE ALL') stop('Type REMOVE ALL to go ahead.');
    await notScoringNow(null);
    await run(db().from('goal_events').delete().not('player_id', 'is', null).select('match_id'));
    await run(db().from('team_players').delete().not('player_id', 'is', null).select('team_id'));
    await run(db().from('rating_scores').delete().not('player_id', 'is', null).select('player_id'));
    await run(db().from('players').delete().not('id', 'is', null).select('id'));
    return 'All players are removed.';
  });
}

// ---------- ratings ----------
// A player's rating is the average of everyone's numbers, and the level follows from it.
const averageOf = (scores) => {
  if (!scores.length) return { final_rating: null, tier: null };
  const raw = scores.reduce((sum, x) => sum + Number(x), 0) / scores.length;
  return { final_rating: Math.round(raw * 10) / 10, tier: tierFor(raw) };
};

// One number from one organizer for one player. An empty one clears it. Scorers can only give their own.
// The ratings pages show the answer themselves, so nothing else is loaded again: that would lose their place.
export async function saveRating({ id, no, score }) {
  const acc = await requireStaff();
  try {
    const count = (await one(db().from('rating_settings').select('voter_count').eq('id', 1)))?.voter_count || 4;
    if (!Number.isInteger(no) || no < 1 || no > count) stop('Pick who is rating first.');
    if (acc.role !== 'admin' && acc.voter_no !== no) stop('You can only change your own ratings.');
    const p = await player(id);
    if (score !== null && !isValidRating(score)) stop('Ratings go from 5 to 10 in half points.');
    if (score === null) await run(db().from('rating_scores').delete().eq('player_id', p.id).eq('voter_no', no).select('player_id'));
    else {
      const had = await run(db().from('rating_scores').update({ score }).eq('player_id', p.id).eq('voter_no', no).select('player_id'));
      if (!had.length) await run(db().from('rating_scores').insert({ player_id: p.id, voter_no: no, score }).select('player_id'));
    }
    const all = await run(db().from('rating_scores').select('score').eq('player_id', p.id));
    const now = averageOf(all.map((x) => x.score));
    await run(db().from('players').update(now).eq('id', p.id).select('id'));
    return { ok: true, average: now.final_rating, level: now.tier };
  } catch (e) {
    if (e instanceof Stop) return { error: e.message };
    console.error(e);
    return { error: 'That rating wasn\'t saved. Try again.' };
  }
}

async function averageEveryone() {
  const [players, scores] = await Promise.all([run(db().from('players').select('id, final_rating, tier')), run(db().from('rating_scores').select('player_id, score'))]);
  const by = new Map();
  for (const s of scores) by.set(s.player_id, [...(by.get(s.player_id) || []), s.score]);
  for (const p of players) {
    const now = averageOf(by.get(p.id) || []);
    // eslint-disable-next-line no-await-in-loop
    if (now.final_rating !== (p.final_rating == null ? null : Number(p.final_rating)) || now.tier !== p.tier) await run(db().from('players').update(now).eq('id', p.id).select('id'));
  }
}

// ---------- matches ----------
// Every pair of teams plays twice, once with each team named first. Pairs that have their matches keep them.
export async function makeMatches({ tid, venue }) {
  await requireAdmin();
  return answer(async () => {
    const t = await tournament(tid);
    const [teams, matches] = await Promise.all([run(db().from('teams').select('id').eq('tournament_id', t.id).order('id')), matchesOf(t.id)]);
    if (teams.length < 2) stop('Add at least two teams first.');
    if (matches.some((m) => m.stage === 'final')) stop('The final is set already, so no league matches can be added.');
    const pairs = missingPairs(teams, matches);
    if (!pairs.length) stop('Every pair of teams has its matches already.');
    const place = text(venue, 120) || null;
    await run(db().from('matches').insert(pairs.map(([h, a]) => ({ tournament_id: t.id, stage: 'league', home_team_id: h, away_team_id: a, venue: place }))).select('id'));
    return `${some(pairs.length, 'match is', 'matches are')} made. Now give each one a date and time.`;
  });
}

// Date, time and venue of one or more matches that are still to be played.
export async function saveSchedule({ tid, rows }) {
  await requireAdmin();
  return answer(async () => {
    const t = await tournament(tid);
    if (!Array.isArray(rows) || !rows.length) stop('Nothing changed yet.');
    const mine = new Set((await matchesOf(t.id)).map((m) => String(m.id)));
    for (const r of rows) {
      if (!mine.has(String(r.id))) stop('One of these matches isn\'t here any more.');
      if ((r.date && !/^\d{4}-\d{2}-\d{2}$/.test(r.date)) || (r.time && !/^\d{2}:\d{2}/.test(r.time))) stop('Check the dates and times.');
    }
    await Promise.all(rows.map((r) => run(db().from('matches').update({ match_date: r.date || null, match_time: r.time || null, venue: text(r.venue, 120) || null }).eq('id', r.id).select('id'))));
    return rows.length === 1 ? 'Saved. Everyone sees the new time now.' : 'Saved. Everyone sees the new times now.';
  });
}

export async function setVenueForAll({ tid, venue }) {
  await requireAdmin();
  return answer(async () => {
    const t = await tournament(tid);
    const place = text(venue, 120) || stop('Type a venue first.');
    const left = (await matchesOf(t.id)).filter((m) => stateOf(m) === 'next').map((m) => m.id);
    if (!left.length) stop('No matches left to play.');
    await run(db().from('matches').update({ venue: place }).in('id', left).select('id'));
    return `Saved for the ${some(left.length, 'match', 'matches')} left to play.`;
  });
}

// The final: first and second in the table, once every league match is finished.
export async function setUpFinal({ tid, date, time, venue }) {
  await requireAdmin();
  return answer(async () => {
    const t = await tournament(tid);
    const [teams, matches, rules] = await Promise.all([run(db().from('teams').select('*').eq('tournament_id', t.id)), matchesOf(t.id), getRules()]);
    const league = matches.filter((m) => m.stage === 'league');
    if (matches.some((m) => m.stage === 'final')) stop('The final is set already.');
    if (!league.length || !league.every(isDone)) stop('Finish all league matches first.');
    const table = computeStandings(teams, league, rules);
    if (table.length < 2) stop('A final needs two teams.');
    await run(db().from('matches').insert({ tournament_id: t.id, stage: 'final', home_team_id: table[0].team.id, away_team_id: table[1].team.id, match_date: date || null, match_time: time || null, venue: text(venue, 120) || null }).select('id'));
    return 'The final is set. Everyone can see it now.';
  });
}

// ---------- people ----------
const checkUser = (u) => (/^[a-zA-Z0-9_.-]{3,30}$/.test(u) ? u : stop('A username has 3 to 30 letters or numbers, without spaces.'));
const checkPass = (p) => (String(p ?? '').length >= 8 ? String(p) : stop('The password needs at least 8 characters.'));
async function makeAccount({ username, password, no }) {
  const u = checkUser(text(username));
  const password_hash = hashPassword(checkPass(password));
  const all = await run(db().from('admin_account').select('id, username').order('id', { ascending: false }));
  if (all.some((a) => a.username.toLowerCase() === u.toLowerCase())) stop('That username is taken. Pick another one.');
  await run(db().from('admin_account').insert({ id: (all[0]?.id || 1) + 1, username: u, password_hash, role: 'scorer', voter_no: no }).select('id'));
}
async function organizers() {
  const s = await one(db().from('rating_settings').select('*').eq('id', 1));
  const count = s?.voter_count || 4;
  return { count, names: Array.from({ length: count }, (_, i) => s?.voter_names?.[i] || '') };
}
const saveOrganizers = (names) => run(db().from('rating_settings').upsert({ id: 1, voter_count: names.length, voter_names: names }).select('id'));
const scorer = async (id) => (await one(db().from('admin_account').select('*').eq('id', id).eq('role', 'scorer'))) || stop('This sign-in isn\'t here any more.');

// Someone who rates players, adds scores, or both.
export async function addPerson({ name, rates, username, password }) {
  await requireAdmin();
  return answer(async () => {
    const n = text(name, 20);
    const u = text(username);
    if (!rates && !u) stop('Give them a username, or let them rate players.');
    if (rates && !n) stop('Type their name first.');
    const { count, names } = await organizers();
    if (rates && count >= 20) stop('There can be up to 20 people rating.');
    if (u) await makeAccount({ username: u, password, no: rates ? count + 1 : null });
    if (rates) await saveOrganizers([...names, n]);
    return u ? `${n || u} can sign in now. Tell them the username and password yourself.` : `${n} is added.`;
  });
}

export async function giveSignIn({ no, username, password }) {
  await requireAdmin();
  return answer(async () => {
    const { count, names } = await organizers();
    if (!Number.isInteger(no) || no < 1 || no > count) stop('This person isn\'t here any more.');
    await makeAccount({ username, password, no });
    return `${names[no - 1] || `Organizer ${no}`} can sign in now. Tell them the username and password yourself.`;
  });
}

export async function renamePerson({ no, name }) {
  await requireAdmin();
  return answer(async () => {
    const { count, names } = await organizers();
    if (!Number.isInteger(no) || no < 1 || no > count) stop('This person isn\'t here any more.');
    names[no - 1] = text(name, 20) || stop('Type a name first.');
    await saveOrganizers(names);
    return 'The new name is saved.';
  });
}

// A new password for a scorer. It also ends a wait after wrong tries, and signs them out everywhere.
export async function resetPassword({ account, password }) {
  await requireAdmin();
  return answer(async () => {
    const a = await scorer(account);
    await run(db().from('admin_account').update({ password_hash: hashPassword(checkPass(password)), failed_attempts: 0, locked_until: null }).eq('id', a.id).select('id'));
    return `The new password for ${a.username} is saved. Tell them yourself.`;
  });
}

// Whose ratings a sign-in gives. Null: it only adds scores.
export async function setRatesAs({ account, no }) {
  await requireAdmin();
  return answer(async () => {
    const a = await scorer(account);
    const { count } = await organizers();
    if (no !== null && (!Number.isInteger(no) || no < 1 || no > count)) stop('Pick someone from the list.');
    await run(db().from('admin_account').update({ voter_no: no }).eq('id', a.id).select('id'));
    return 'Saved.';
  });
}

async function dropAccount(a) {
  // A match they are scoring stays open for anyone to go on with. Before the one-time update there is nothing to clear.
  await db().from('matches').update({ scorer_id: null }).eq('scorer_id', a.id);
  await run(db().from('admin_account').delete().eq('id', a.id).eq('role', 'scorer').select('id'));
}
export async function removeSignIn({ account }) {
  await requireAdmin();
  return answer(async () => {
    const a = await scorer(account);
    await dropAccount(a);
    return `${a.username} can't sign in any more.`;
  });
}

// Removes an organizer with their ratings, and their sign-in.
export async function removePerson({ no }) {
  await requireAdmin();
  return answer(async () => {
    const { count, names } = await organizers();
    if (!Number.isInteger(no) || no < 1 || no > count) stop('This person isn\'t here any more.');
    if (count === 1) stop('Someone has to rate the players. Add another person first.');
    const accounts = await run(db().from('admin_account').select('*').eq('voter_no', no).eq('role', 'scorer'));
    await run(db().rpc('remove_organizer', { p_no: no }));
    for (const a of accounts) await dropAccount(a); // eslint-disable-line no-await-in-loop
    await averageEveryone();
    return `${names[no - 1] || `Organizer ${no}`} is removed.`;
  });
}
