import { db } from './supabase';
import { withColors } from './colors';
import { finalResult } from './final';
import { isDone } from './matches';

// A line about every tournament for the admin: how far it is, or who won it.
export async function tournamentOverview(list) {
  if (!list.length) return [];
  const ids = list.map((t) => t.id);
  const [teams, matches] = await Promise.all([
    db().from('teams').select('*').in('tournament_id', ids),
    db().from('matches').select('*').in('tournament_id', ids),
  ]);
  return list.map((t) => {
    const mine = (matches.data || []).filter((m) => m.tournament_id === t.id);
    const result = finalResult(withColors((teams.data || []).filter((x) => x.tournament_id === t.id)), mine);
    const group = t.status === 'active' ? 'on' : t.status === 'draft' ? 'draft' : 'over';
    const line = group === 'over' ? (result ? `${result.winner.name} won` : 'No winner was saved')
      : group === 'draft' ? 'Only signed-in people see it'
        : mine.length ? `${mine.filter(isDone).length} of ${mine.length} matches finished` : 'No matches yet';
    return { t, group, line, winner: result?.winner || null };
  });
}
