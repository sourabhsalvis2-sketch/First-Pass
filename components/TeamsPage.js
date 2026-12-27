import { notFound, redirect } from 'next/navigation';
import { StaffNav } from './Staff';
import TeamsDesk from './TeamsDesk';
import { staffPage } from '@/lib/admin';
import { withColors } from '@/lib/colors';
import { loadSquads } from '@/lib/squads';
import { db } from '@/lib/supabase';

// The teams of a tournament, and the page of one team when `id` is given.
export default async function TeamsPage({ searchParams, id }) {
  const { isMaster, rates, t: picked, all } = await staffPage(searchParams, { master: true });
  let t = picked;
  if (id) {
    // A team brings its own tournament along, so an old link never shows the wrong one.
    const { data } = await db().from('teams').select('tournament_id').eq('id', id).maybeSingle();
    if (!data) notFound();
    t = all.find((x) => x.id === data.tournament_id);
  }
  if (!t) redirect('/admin/tournaments');
  const { data: rows } = await db().from('teams').select('*').eq('tournament_id', t.id).order('name');
  const [squads, { data: list }] = await Promise.all([loadSquads(rows || []), db().from('players').select('id, name').order('name')]);
  const teams = withColors(rows || []).map((x) => ({ id: x.id, name: x.name, logo_url: x.logo_url, color: x.color, ink: x.ink, squad: squads.get(x.id) || [] }));
  const teamOf = new Map(teams.flatMap((x) => x.squad.map((p) => [p.id, x.name])));
  const at = id ? teams.find((x) => String(x.id) === String(id))?.id : teams[0]?.id;
  const who = { isMaster, rates, tname: t.name };
  return (
    <div className="page">
      <TeamsDesk key={at} who={who} tid={t.id} teams={teams} at={at} alone={Boolean(id)} locked={Boolean(t.squads_locked)} canColor={Boolean(rows?.[0] && 'color' in rows[0])}
        names={(list || []).map((p) => ({ name: p.name, team: teamOf.get(p.id) || '' }))} />
      <StaffNav who={who} on="/admin/tournament" />
    </div>
  );
}
