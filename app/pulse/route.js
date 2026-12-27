import { db } from '@/lib/supabase';
import { fetchGoals } from '@/lib/goals';
import { stampOf } from '@/lib/tournament';

export const dynamic = 'force-dynamic';

// GET /pulse?t=<tournament id>: the fingerprint that tells open pages whether something changed.
// It is kept for 3 seconds, so a crowd watching the same match asks the database once, not once each.
export async function GET(req) {
  const id = req.nextUrl.searchParams.get('t');
  const { data: t } = await db().from('tournaments').select('id, status').eq('id', id || '').neq('status', 'draft').maybeSingle();
  if (!t) return Response.json({ stamp: 'gone' });
  const { data: matches, error } = await db().from('matches').select('*').eq('tournament_id', t.id);
  if (error) return Response.json({ stamp: null }, { status: 503 });
  const goals = matches.length ? await fetchGoals((b) => b.in('match_id', matches.map((m) => m.id))) : [];
  return Response.json({ stamp: stampOf(t, matches, goals) }, { headers: { 'Cache-Control': 'public, s-maxage=3, max-age=0' } });
}
