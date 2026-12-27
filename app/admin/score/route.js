import { currentAccount } from '@/lib/admin';
import { matchSnapshot } from '@/lib/snapshot';
import { db } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

const UPDATE = 'Scores can\'t be saved yet. The site\'s database still needs its one-time update (ui_overhaul.sql).';
// What each answer from the database means for the person scoring.
const SAY = {
  gone: 'This match isn\'t here any more.',
  taken: 'Someone else is scoring this match now.',
  'not-playing': 'This match isn\'t being played.',
  'has-goals': 'Take back the goals first.',
  'not-in-squad': 'That player isn\'t in this squad any more. Pick another player.',
  missing: 'That goal was already taken back.',
  'level-final': 'That would make the final level. Reopen the match, add the goal and enter the penalties.',
  'late-waiting': 'Check the late goals first.',
  'score-moved': 'The goals changed while you were looking. Check the score and try again.',
  'needs-pens': 'A final needs a winner. Enter the shoot-out score.',
  'unnamed-goals': 'Some goals of this match have no scorer. Add their scorers first, then reopen it.',
  done: 'This match is already finished.',
  'not-done': 'This match isn\'t finished.',
};
const ACTIONS = new Set(['start', 'unstart', 'take', 'add', 'change', 'remove', 'late-add', 'late-skip', 'end', 'reopen', 'correct']);

async function answer(id, acc, extra = {}) {
  const snap = await matchSnapshot(id, acc);
  if (!snap) return Response.json({ ok: false, code: 'gone', message: SAY.gone }, { status: 404 });
  return Response.json({ ok: true, ...extra, snap }, { headers: { 'Cache-Control': 'no-store' } });
}

const signedOut = () => Response.json({ ok: false, code: 'signed-out' }, { status: 401 });

// GET /admin/score?match=<id>: the match as it stands now.
export async function GET(req) {
  const acc = await currentAccount();
  if (!acc) return signedOut();
  return answer(req.nextUrl.searchParams.get('match'), acc);
}

// Date, time and place. Scorers can change these too, as before.
async function saveInfo(id, d) {
  const { error } = await db().from('matches').update({ match_date: d.date || null, match_time: d.time || null, venue: String(d.venue || '').trim().slice(0, 120) || null }).eq('id', id);
  return error;
}

// When a final ends, its tournament is over and the home page shows the champions. Reopening the final takes that back.
async function followFinal(id, action) {
  const { data: m } = await db().from('matches').select('stage, tournament_id').eq('id', id).single();
  if (m?.stage !== 'final') return;
  const [from, to] = action === 'end' ? ['active', 'final'] : ['final', 'active'];
  await db().from('tournaments').update({ status: to }).eq('id', m.tournament_id).eq('status', from);
}

// POST /admin/score { match, action, data }: one step of the scoring. The answer always carries the match as it is
// afterwards, so the page never has to guess whether something was saved.
export async function POST(req) {
  const acc = await currentAccount();
  if (!acc) return signedOut();
  let body;
  try {
    body = await req.json();
  } catch {
    return Response.json({ ok: false, code: 'bad', message: 'That couldn\'t be read.' }, { status: 400 });
  }
  const { match, action, data = {} } = body || {};
  if (action === 'info') {
    const error = await saveInfo(match, data);
    return answer(match, acc, error ? { ok: false, code: 'bad', message: `That wasn't saved: ${error.message}` } : { code: 'saved' });
  }
  if (!ACTIONS.has(action)) return Response.json({ ok: false, code: 'bad', message: 'That isn\'t possible.' }, { status: 400 });

  const { data: result, error } = await db().rpc('match_action', { p_action: action, p_match: match, p_account: acc.id, p_data: data });
  if (error) {
    const missing = ['PGRST202', '42883', '42703', '42P01'].includes(error.code);
    return answer(match, acc, { ok: false, code: missing ? 'update' : 'error', message: missing ? UPDATE : `The site couldn't save that: ${error.message}` });
  }
  if (result.ok && (action === 'end' || action === 'reopen')) await followFinal(match, action);
  return answer(match, acc, { ok: result.ok, code: result.code, message: result.ok ? undefined : SAY[result.code] || 'That wasn\'t saved. Try again.' });
}
