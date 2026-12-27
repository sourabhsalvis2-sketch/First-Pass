import { redirect } from 'next/navigation';
import PlayersDesk from '@/components/PlayersDesk';
import { StaffNav } from '@/components/Staff';
import { staffPage } from '@/lib/admin';
import { loadRoster } from '@/lib/roster';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Players' };

// The player list with everyone's ratings is for the admin. Scorers go to their own ratings.
export default async function PlayersPage({ searchParams }) {
  const { isMaster, rates, t } = await staffPage(searchParams);
  if (!isMaster) redirect(rates ? '/admin/ratings' : '/admin');
  const { players, raters, teams } = await loadRoster(t);
  const who = { isMaster, rates, tname: t?.name };
  return (
    <div className="page">
      <PlayersDesk who={who} tid={t?.id} players={players} raters={raters} teams={teams} locked={Boolean(t?.squads_locked)} />
      <StaffNav who={who} on="/admin/players" />
    </div>
  );
}
