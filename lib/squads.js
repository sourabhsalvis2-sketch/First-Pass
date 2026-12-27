import { db } from './supabase';

// The players of each team, by name.
export async function loadSquads(teams) {
  const { data } = teams.length ? await db().from('team_players').select('team_id, player_id, players(name)').in('team_id', teams.map((t) => t.id)) : { data: [] };
  return new Map(teams.map((t) => [t.id, (data || []).filter((r) => r.team_id === t.id && r.players).map((r) => ({ id: r.player_id, name: r.players.name })).sort((a, b) => a.name.localeCompare(b.name))]));
}
