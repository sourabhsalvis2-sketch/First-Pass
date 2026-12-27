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
import { hasAssistColumn } from '@/lib/goals';

const str = (fd, k) => String(fd.get(k) ?? '').trim();
// Cleans a pasted name: removes hidden invisible characters and list numbers like "12." or "3)".
const cleanName = (s) =>
  String(s)
    .replace(/[​-‏⁠﻿]/g, '')
    .replace(/^\s*\d+\s*[.)-]\s*/, '')
    .replace(/\s+/g, ' ')
    .trim();
const fail = (msg) => {
  throw new Error(msg);
};
async function q(builder) {
  const { data, error } = await builder;
  if (error) fail(error.message);
  return data || [];
}
// Refreshes every page (public and admin) after a save, so each change shows at once
// on every screen, not only after a second refresh.
const publicPages = () => {
  revalidatePath('/', 'layout');
};
function parseScore(raw) {
  if (raw === '') return null;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 0 || n > 99) fail('Scores must be whole numbers from 0 to 99');
  return n;
}
function parseNames(raw) {
  return raw.split(',').map((s) => s.trim()).filter(Boolean);
}
async function tournamentOf(table, id) {
  const { data } = await db().from(table).select('tournament_id').eq('id', id).single();
  if (!data) fail('Not found');
  return data.tournament_id;
}
// Squads cannot change once the admin locks them.
async function assertSquadsOpen(tid) {
  const { data: t } = await db().from('tournaments').select('squads_locked').eq('id', tid).single();
  if (t?.squads_locked) fail('Squads are locked. Unlock them in the Teams tab to make changes.');
}

const LOGO_TYPES = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
async function uploadLogo(file, tid) {
  if (!file || typeof file === 'string' || file.size === 0) return null;
  const ext = LOGO_TYPES[file.type];
  if (!ext) fail('Logo must be a PNG, JPG or WebP image');
  if (file.size > 2 * 1024 * 1024) fail('Logo must be under 2 MB');
  const path = `${SCHEMA}/${tid}/${randomUUID()}.${ext}`;
  const supa = db();
  const { error } = await supa.storage
    .from('logos')
    .upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type, upsert: false });
  if (error) fail(error.message);
  return supa.storage.from('logos').getPublicUrl(path).data.publicUrl;
}

export async function logout() {
  clearAdminCookie();
  redirect('/admin/login');
}

// Any signed-in account (admin or scorer) can change its own password. Returns a result for the popup.
export async function changePassword(fd) {
  const acc = await requireStaff();
  const current = str(fd, 'current');
  const next = str(fd, 'next');
  const confirm = str(fd, 'confirm');
  if (!verifyPassword(current, acc.password_hash)) return { error: 'Current password is wrong.' };
  if (next.length < 8) return { error: 'New password must be at least 8 characters.' };
  if (next !== confirm) return { error: 'New passwords do not match.' };
  if (next === current) return { error: 'Choose a password different from the current one.' };
  const hash = hashPassword(next);
  await q(db().from('admin_account').update({ password_hash: hash }).eq('id', acc.id).select());
  setAdminCookie({ id: acc.id, password_hash: hash });
  return { ok: true };
}

// ----- Scorer accounts (master admin only) -----
export async function createScorer(fd) {
  await requireAdmin();
  const username = str(fd, 'username');
  const password = String(fd.get('password') || '');
  const slotRaw = str(fd, 'voter_no');
  const voter_no = slotRaw === '' ? null : Number(slotRaw);
  let msg;
  if (voter_no !== null && (!Number.isInteger(voter_no) || voter_no < 1 || voter_no > 20)) {
    msg = 'Organizer number must be 1 to 20';
  } else if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(username)) {
    msg = 'Username must be 3–30 letters, numbers, dot, dash or underscore';
  } else if (password.length < 8) {
    msg = 'Scorer password must be at least 8 characters';
  } else {
    const { data: existing } = await db().from('admin_account').select('id').eq('username', username).maybeSingle();
    if (existing) {
      msg = 'That username is already taken';
    } else {
      const top = await q(db().from('admin_account').select('id').order('id', { ascending: false }).limit(1));
      const id = (top[0]?.id || 1) + 1;
      const { error } = await db()
        .from('admin_account')
        .insert({ id, username, password_hash: hashPassword(password), role: 'scorer', voter_no });
      msg = error ? `Could not add scorer: ${error.message}` : `Scorer ${username} added`;
    }
  }
  // Refresh every page first, so the new scorer shows the first time.
  publicPages();
  // Report on the page instead of crashing, so the admin sees the reason.
  redirect(`/admin?v=access&msg=${encodeURIComponent(msg)}`);
}

// Sets which organizer column a scorer rates in. Blank removes it.
export async function setScorerSlot(fd) {
  await requireAdmin();
  const raw = str(fd, 'voter_no');
  const n = raw === '' ? null : Number(raw);
  if (n !== null && (!Number.isInteger(n) || n < 1 || n > 20)) fail('Organizer number must be 1 to 20');
  await q(db().from('admin_account').update({ voter_no: n }).eq('id', str(fd, 'id')).eq('role', 'scorer').select());
  publicPages();
}

// Master admin sets a new password for a scorer. Clears any lock and signs the scorer out everywhere.
export async function resetScorerPassword(fd) {
  await requireAdmin();
  const id = str(fd, 'id');
  const password = String(fd.get('password') || '');
  if (password.length < 8) fail('New scorer password must be at least 8 characters');
  await q(
    db()
      .from('admin_account')
      .update({ password_hash: hashPassword(password), failed_attempts: 0, locked_until: null })
      .eq('id', id)
      .eq('role', 'scorer')
      .select()
  );
  publicPages();
}

export async function removeScorer(fd) {
  await requireAdmin();
  await q(db().from('admin_account').delete().eq('id', str(fd, 'id')).eq('role', 'scorer').select());
  publicPages();
}

// ----- Players -----
export async function addPlayer(fd) {
  await requireAdmin();
  const name = cleanName(str(fd, 'name'));
  if (!name || name.length > 60) fail('Enter a name up to 60 characters');
  await q(db().from('players').insert({ name }).select());
  publicPages();
}

// Paste many names, one per line. Names already in the list are skipped.
export async function addPlayersBulk(fd) {
  await requireAdmin();
  const names = [...new Set(String(fd.get('names') ?? '').split(/\r?\n/).map(cleanName).filter(Boolean))];
  if (!names.length) fail('Paste at least one name');
  if (names.length > 200) fail('Add up to 200 names at a time');
  if (names.some((n) => n.length > 60)) fail('Each name must be 60 characters or fewer');
  await q(db().from('players').upsert(names.map((name) => ({ name })), { onConflict: 'name', ignoreDuplicates: true }).select());
  publicPages();
}

// Clears the whole player list. Squads, ratings and goal records of those players go with them.
// Teams and fixtures stay, but their goal records are removed.
export async function removeAllPlayers() {
  await requireAdmin();
  await q(db().from('goal_events').delete().not('player_id', 'is', null).select());
  await q(db().from('team_players').delete().not('player_id', 'is', null).select());
  await q(db().from('rating_scores').delete().not('player_id', 'is', null).select());
  await q(db().from('players').delete().not('id', 'is', null).select());
  publicPages();
}

export async function removePlayer(fd) {
  await requireAdmin();
  await q(db().from('players').delete().eq('id', str(fd, 'id')).select());
  publicPages();
}

// ----- Tournaments -----
export async function createTournament(fd) {
  await requireAdmin();
  const name = str(fd, 'name');
  const voters = 4;
  if (!name) fail('Name is required');
  if (!Number.isInteger(voters) || voters < 1 || voters > 20) fail('Voter count must be 1 to 20');
  await q(db().from('tournaments').insert({ name, voter_count: voters }).select());
  publicPages();
}

export async function setTournamentStatus(fd) {
  await requireAdmin();
  const status = str(fd, 'status');
  const tid = str(fd, 'tid');
  const labels = { draft: 'Draft', active: 'Active', final: 'Final over', finished: 'Finished' };
  let msg;
  try {
    if (!labels[status]) fail('Invalid status');
    await q(db().from('tournaments').update({ status }).eq('id', tid).select());
    publicPages();
    msg = `Status saved: ${labels[status]}`;
  } catch (err) {
    msg = `Could not save status: ${err.message}`;
  }
  redirect(`/admin?v=tournaments&t=${tid}&msg=${encodeURIComponent(msg)}`);
}

// Deletes a tournament with its teams, fixtures, goals and ratings. Players stay in the player list.
export async function deleteTournament(fd) {
  await requireAdmin();
  const tid = str(fd, 'tid');
  const matchIds = (await q(db().from('matches').select('id').eq('tournament_id', tid))).map((m) => m.id);
  const teamIds = (await q(db().from('teams').select('id').eq('tournament_id', tid))).map((t) => t.id);
  if (matchIds.length) await q(db().from('goal_events').delete().in('match_id', matchIds).select());
  await q(db().from('matches').delete().eq('tournament_id', tid).select());
  if (teamIds.length) await q(db().from('team_players').delete().in('team_id', teamIds).select());
  await q(db().from('teams').delete().eq('tournament_id', tid).select());
  await q(db().from('tournaments').delete().eq('id', tid).select());
  publicPages();
}

// League rules (global, same for every tournament): points, tiebreak order and free text.
export async function saveRules(fd) {
  await requireAdmin();
  const pts = ['points_win', 'points_draw', 'points_loss'].map((k) => {
    const n = Number(str(fd, k));
    if (!Number.isInteger(n) || n < 0 || n > 10) fail('Points must be whole numbers from 0 to 10');
    return n;
  });
  const rules_text = str(fd, 'rules_text').slice(0, 5000);
  await q(
    db()
      .from('rule_settings')
      .upsert({
        id: 1,
        points_win: pts[0],
        points_draw: pts[1],
        points_loss: pts[2],
        rules_text,
        updated_at: new Date().toISOString(),
      })
      .select()
  );
  publicPages();
}

// Locks or unlocks squads. While locked, teams and players cannot change.
export async function setSquadLock(fd) {
  await requireAdmin();
  const locked = str(fd, 'locked') === 'on';
  await q(db().from('tournaments').update({ squads_locked: locked }).eq('id', str(fd, 'tid')).select());
  publicPages();
}

// ----- Ratings -----
// One rating session: every organizer picks a half-point score for every player.
// Final rating = average of all picks. Tier is set from the average.
// Number of organizers rating players. Ratings belong to the whole site, not to one tournament.
async function getVoterCount() {
  const { data } = await db().from('rating_settings').select('voter_count').eq('id', 1).maybeSingle();
  return data?.voter_count || 4;
}

// Sets how many organizers rate each player.
export async function setVoterCount(fd) {
  await requireAdmin();
  const n = Number(str(fd, 'voter_count'));
  if (!Number.isInteger(n) || n < 1 || n > 20) fail('Organizers must be 1 to 20');
  await q(db().from('rating_settings').upsert({ id: 1, voter_count: n }).select());
  publicPages();
}

// Saves the organizer names, in order: the first box is organizer 1, and so on. Blank = "Org n".
export async function setVoterNames(fd) {
  await requireAdmin();
  const names = fd.getAll('voter_name').map((v) => String(v).trim().slice(0, 20));
  await q(db().from('rating_settings').upsert({ id: 1, voter_names: names }).select());
  publicPages();
}

// Admins save every organizer column. A scorer saves only their own organizer column.
// Each save replaces only the columns it covers, and final = average of all organizers' picks.
// Saves one organizer's rating for one player. A blank rating clears it. The pop-up keeps itself open, so
// this returns a result instead of throwing. Scorers can only save their own organizer.
export async function saveOneRating(input) {
  const acc = await requireStaff();
  const voterCount = await getVoterCount();
  const voter = Number(input?.voter_no);
  const playerId = String(input?.player_id || '');
  const raw = String(input?.score ?? '').trim();

  if (!Number.isInteger(voter) || voter < 1 || voter > voterCount) return { ok: false, message: 'Pick an organizer.' };
  if (acc.role !== 'admin' && acc.voter_no !== voter) return { ok: false, message: 'You can only rate for your own organizer.' };
  if (!playerId) return { ok: false, message: 'Pick a player.' };
  const found = await q(db().from('players').select('id').eq('id', playerId));
  if (!found.length) return { ok: false, message: 'Player not found.' };

  let value = null;
  if (raw !== '') {
    value = Number(raw);
    if (!isValidRating(value)) return { ok: false, message: 'Ratings must be between 5 and 10 in steps of 0.5.' };
  }
  await q(db().from('rating_scores').delete().eq('player_id', playerId).eq('voter_no', voter).select());
  if (value !== null) {
    await q(db().from('rating_scores').insert({ player_id: playerId, voter_no: voter, score: value }).select());
  }
  await recomputeFinal(playerId);
  // No page refresh here: it would reset the rating pop-up after every save. Public pages refresh on Close.
  return { ok: true };
}

// Called when the rating pop-up is closed, so the public pages show the new ratings.
export async function refreshPublicRatings() {
  await requireStaff();
  publicPages();
}

// Final rating of one player = average of all organizers' picks for that player. Tier follows the average.
// Only the rated player changes, so this is one read and one update (fast enough for the pop-up).
async function recomputeFinal(playerId) {
  const rows = await q(db().from('rating_scores').select('score').eq('player_id', playerId));
  if (rows.length) {
    const raw = rows.reduce((sum, r) => sum + Number(r.score), 0) / rows.length;
    await q(db().from('players').update({ final_rating: Math.round(raw * 10) / 10, tier: tierFor(raw) }).eq('id', playerId).select());
  } else {
    await q(db().from('players').update({ final_rating: null, tier: null }).eq('id', playerId).select());
  }
}

// Final rating of every player = average of all organizers' picks. Used by the older bulk save.
async function recomputeFinals() {
  const players = await q(db().from('players').select('id'));
  const all = await q(db().from('rating_scores').select('player_id, score'));
  const perPlayer = new Map();
  for (const s of all) perPlayer.set(s.player_id, [...(perPlayer.get(s.player_id) || []), Number(s.score)]);
  for (const p of players) {
    const arr = perPlayer.get(p.id);
    if (arr?.length) {
      const raw = arr.reduce((a, b) => a + b, 0) / arr.length;
      await q(db().from('players').update({ final_rating: Math.round(raw * 10) / 10, tier: tierFor(raw) }).eq('id', p.id).select());
    } else {
      await q(db().from('players').update({ final_rating: null, tier: null }).eq('id', p.id).select());
    }
  }
}

export async function saveRatings(fd) {
  const acc = await requireStaff();
  const voterCount = await getVoterCount();

  let voters;
  if (acc.role === 'admin') {
    voters = Array.from({ length: voterCount }, (_, i) => i + 1);
  } else {
    if (!acc.voter_no || acc.voter_no > voterCount) {
      fail('Your account has no organizer number for this tournament. Ask the master admin in the Access tab.');
    }
    voters = [acc.voter_no];
  }

  const players = await q(db().from('players').select('id'));
  for (const n of voters) {
    const rows = [];
    for (const p of players) {
      const raw = str(fd, `s_${p.id}_${n}`);
      if (raw === '') continue;
      const v = Number(raw);
      if (!isValidRating(v)) fail('Ratings must be between 5 and 10 in steps of 0.5');
      rows.push({ player_id: p.id, voter_no: n, score: v });
    }
    await q(db().from('rating_scores').delete().eq('voter_no', n).select());
    if (rows.length) await q(db().from('rating_scores').insert(rows).select());
  }

  const all = await q(db().from('rating_scores').select('player_id, score'));
  const perPlayer = new Map();
  for (const s of all) perPlayer.set(s.player_id, [...(perPlayer.get(s.player_id) || []), Number(s.score)]);
  for (const p of players) {
    const arr = perPlayer.get(p.id);
    if (arr?.length) {
      const raw = arr.reduce((a, b) => a + b, 0) / arr.length;
      await q(db().from('players').update({ final_rating: Math.round(raw * 10) / 10, tier: tierFor(raw) }).eq('id', p.id).select());
    } else {
      await q(db().from('players').update({ final_rating: null, tier: null }).eq('id', p.id).select());
    }
  }
  publicPages();
}

// ----- Teams and squads -----
export async function createTeam(fd) {
  await requireAdmin();
  const tid = str(fd, 'tid');
  await assertSquadsOpen(tid);
  const name = str(fd, 'name');
  if (!name) fail('Team name is required');
  const logoUrl = await uploadLogo(fd.get('logo'), tid);
  await q(db().from('teams').insert({ tournament_id: tid, name, logo_url: logoUrl }).select());
  publicPages();
}

export async function deleteTeam(fd) {
  await requireAdmin();
  const id = str(fd, 'id');
  await assertSquadsOpen(await tournamentOf('teams', id));
  await q(db().from('teams').delete().eq('id', id).select());
  publicPages();
}

// Adds one player to a team. If the player is already in another team of this tournament, they move.
export async function addTeamPlayer(fd) {
  await requireAdmin();
  const tid = str(fd, 'tid');
  const teamId = str(fd, 'teamId');
  const playerId = str(fd, 'playerId');
  await assertSquadsOpen(tid);
  if (!playerId) fail('Pick a player to add');
  const teamIds = (await q(db().from('teams').select('id').eq('tournament_id', tid))).map((t) => t.id);
  if (!teamIds.includes(teamId)) fail('Team is not in this tournament');
  await q(db().from('team_players').delete().in('team_id', teamIds).eq('player_id', playerId).select());
  await q(db().from('team_players').insert({ team_id: teamId, player_id: playerId }).select());
  publicPages();
}

export async function removeTeamPlayer(fd) {
  await requireAdmin();
  await assertSquadsOpen(await tournamentOf('teams', str(fd, 'teamId')));
  await q(
    db().from('team_players').delete().eq('team_id', str(fd, 'teamId')).eq('player_id', str(fd, 'playerId')).select()
  );
  publicPages();
}

// ----- Fixtures and results (admin and scorer) -----
// Double round robin: every pair plays twice, once at each home ground.
export async function generateFixtures(fd) {
  await requireAdmin();
  const tid = str(fd, 'tid');
  const teams = await q(db().from('teams').select('id').eq('tournament_id', tid));
  const existing = await q(db().from('matches').select('id').eq('tournament_id', tid).eq('stage', 'league').limit(1));
  // Show these as a friendly message on the page, not the error screen. Nothing is changed.
  if (existing.length) redirect(`/admin?v=fixtures&t=${tid}&msg=${encodeURIComponent('Fixtures are already made. Nothing was changed.')}`);
  if (teams.length < 2) redirect(`/admin?v=fixtures&t=${tid}&msg=${encodeURIComponent('Add at least two teams first.')}`);
  const rows = [];
  for (let i = 0; i < teams.length; i++) {
    for (let j = i + 1; j < teams.length; j++) {
      rows.push({ tournament_id: tid, stage: 'league', home_team_id: teams[i].id, away_team_id: teams[j].id });
      rows.push({ tournament_id: tid, stage: 'league', home_team_id: teams[j].id, away_team_id: teams[i].id });
    }
  }
  await q(db().from('matches').insert(rows).select());
  publicPages();
}

// Scorers are typed per side. Each name must be on that side's squad.
export async function updateMatch(fd) {
  await requireStaff();
  const mid = str(fd, 'mid');
  const { data: match, error } = await db().from('matches').select('*').eq('id', mid).single();
  if (error || !match) fail('Match not found');

  const home = parseScore(str(fd, 'home_score'));
  const away = parseScore(str(fd, 'away_score'));

  // Each goal has its own dropdown (home_scorer / away_scorer). The old comma box is a fallback.
  const pick = (one, list) => {
    const each = fd.getAll(one).map((v) => String(v).trim()).filter(Boolean);
    return each.length ? each : parseNames(str(fd, list));
  };
  // Each goal can have an optional assist dropdown (home_assist / away_assist), in the same order as the scorers.
  const sides = [
    { teamId: match.home_team_id, names: pick('home_scorer', 'home_scorers'), assists: fd.getAll('home_assist').map((v) => String(v).trim()) },
    { teamId: match.away_team_id, names: pick('away_scorer', 'away_scorers'), assists: fd.getAll('away_assist').map((v) => String(v).trim()) },
  ];
  const goals = [];
  for (const side of sides) {
    if (!side.names.length) continue;
    const squad = await q(
      db().from('team_players').select('player_id, players(name)').eq('team_id', side.teamId)
    );
    const findPlayer = (name) => squad.find((r) => r.players?.name?.toLowerCase() === name.toLowerCase());
    for (const [i, n] of side.names.entries()) {
      const hit = findPlayer(n);
      if (!hit) fail(`"${n}" is not in that team's squad`);
      const assistName = side.assists[i] || '';
      let assistId = null;
      if (assistName) {
        const assist = findPlayer(assistName);
        if (!assist) fail(`Assist "${assistName}" is not in that team's squad`);
        if (assist.player_id === hit.player_id) fail(`${n} cannot be both the scorer and the assist`);
        assistId = assist.player_id;
      }
      goals.push({ match_id: mid, player_id: hit.player_id, team_id: side.teamId, assist_player_id: assistId });
    }
  }

  // Before add_goal_assists.sql is run, goals save without assists; an assist then stops the save
  // before anything is changed, so no goals are lost.
  if (!(await hasAssistColumn())) {
    if (goals.some((g) => g.assist_player_id)) {
      fail('Assists need a one-time database update (add_goal_assists.sql). Save without the assist for now.');
    }
    for (const g of goals) delete g.assist_player_id;
  }

  await q(
    db()
      .from('matches')
      .update({
        home_score: home,
        away_score: away,
      })
      .eq('id', mid)
      .select()
  );
  await q(db().from('goal_events').delete().eq('match_id', mid).select());
  if (goals.length) await q(db().from('goal_events').insert(goals).select());
  publicPages();
}

// Schedule part of a fixture: date, time and venue (scores are saved separately).
// Admins and scorers can both set the schedule.
export async function updateSchedule(fd) {
  await requireStaff();
  const mid = str(fd, 'mid');
  const { data: match, error } = await db().from('matches').select('id').eq('id', mid).single();
  if (error || !match) fail('Match not found');
  await q(
    db()
      .from('matches')
      .update({
        match_date: str(fd, 'match_date') || null,
        match_time: str(fd, 'match_time') || null,
        venue: str(fd, 'venue') || null,
      })
      .eq('id', mid)
      .select()
  );
  publicPages();
}

// One venue for every match in the tournament (the schedule tab's "all matches" box).
export async function setVenueForAll(fd) {
  await requireAdmin();
  const tid = str(fd, 'tid');
  const venue = str(fd, 'venue');
  if (!venue) fail('Type a venue first');
  await q(db().from('matches').update({ venue }).eq('tournament_id', tid).select());
  publicPages();
}

// Final: top two from the league table, using the league rules.
// Problems come back as a red message on the Fixtures tab, not as a technical error.
export async function createFinal(fd) {
  await requireAdmin();
  const tid = str(fd, 'tid');
  let problem = '';
  try {
    await buildFinal(tid);
  } catch (e) {
    problem = e?.message || 'The final could not be created. Try again.';
  }
  if (problem) redirect(`/admin?v=fixtures&t=${tid}&msg=${encodeURIComponent(problem)}`);
  publicPages();
  redirect(`/admin?v=fixtures&t=${tid}&part=scores&msg=${encodeURIComponent('Final created: enter its score below')}`);
}

async function buildFinal(tid) {
  const { data: t } = await db().from('tournaments').select('id').eq('id', tid).single();
  if (!t) fail('Tournament not found');
  const teams = await q(db().from('teams').select('id, name, logo_url').eq('tournament_id', tid));
  const matches = await q(db().from('matches').select('*').eq('tournament_id', tid));
  const league = matches.filter((m) => m.stage === 'league');
  if (!league.length) fail('Generate league fixtures first');
  if (league.some((m) => m.home_score == null)) fail('Finish all league matches first');
  if (matches.some((m) => m.stage === 'final')) fail('The final already exists');
  const table = computeStandings(teams, league, await getRules());
  if (table.length < 2) fail('Need at least two teams');
  await q(
    db()
      .from('matches')
      .insert({
        tournament_id: tid,
        stage: 'final',
        home_team_id: table[0].team.id,
        away_team_id: table[1].team.id,
      })
      .select()
  );
}
