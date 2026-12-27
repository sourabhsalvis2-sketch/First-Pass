import { db } from './supabase';
import { withColors } from './colors';
import { finalResult } from './final';
import { shownTournaments } from './tournament';

// Finished tournaments with their winners, newest first. The champion is the winner of the final, never the league leader.
export async function pastTournaments(limit = 200) {
  const list = (await shownTournaments()).filter((t) => t.status === 'finished').slice(0, limit);
  if (!list.length) return [];
  const ids = list.map((t) => t.id);
  const [teams, finals] = await Promise.all([
    db().from('teams').select('*').in('tournament_id', ids),
    db().from('matches').select('*').in('tournament_id', ids).eq('stage', 'final'),
  ]);
  return list.map((t) => ({
    t,
    result: finalResult(withColors((teams.data || []).filter((x) => x.tournament_id === t.id)), (finals.data || []).filter((m) => m.tournament_id === t.id)),
  }));
}
