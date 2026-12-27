import { db } from './supabase';
import { withColors } from './colors';
import { loadPeople } from './people';
import { loadSquads } from './squads';

// Every player with their team in this tournament and everyone's ratings, team by team.
export async function loadRoster(t) {
  const [{ data: players }, { data: scores }, { data: rows }, people] = await Promise.all([
    db().from('players').select('id, name, final_rating, tier').order('name'),
    db().from('rating_scores').select('player_id, voter_no, score'),
    t ? db().from('teams').select('*').eq('tournament_id', t.id).order('name') : { data: [] },
    loadPeople(),
  ]);
  const squads = await loadSquads(rows || []);
  const teams = withColors(rows || []).map((x) => ({ id: x.id, name: x.name, logo_url: x.logo_url, color: x.color, ink: x.ink }));
  const teamOf = new Map(teams.flatMap((x) => squads.get(x.id).map((p) => [p.id, x])));
  const list = (players || []).map((p) => ({
    id: p.id, name: p.name, team: teamOf.get(p.id) || null, average: p.final_rating == null ? null : Number(p.final_rating), level: p.tier || '',
    scores: Object.fromEntries((scores || []).filter((s) => s.player_id === p.id).map((s) => [s.voter_no, Number(s.score)])),
  }));
  const place = (p) => (p.team ? p.team.name : '\uFFFF');
  list.sort((a, b) => place(a).localeCompare(place(b)) || a.name.localeCompare(b.name));
  return { players: list, raters: people.organizers.map(({ no, name }) => ({ no, name })), teams };
}
