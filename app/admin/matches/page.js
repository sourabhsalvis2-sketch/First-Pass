import Link from 'next/link';
import { redirect } from 'next/navigation';
import { StaffNav, StaffTop } from '@/components/Staff';
import StaffDays from '@/components/StaffDays';
import Tabs from '@/components/Tabs';
import { staffPage } from '@/lib/admin';
import { byKickoff, stateOf } from '@/lib/matches';
import { loadTournament } from '@/lib/tournament';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'All matches' };

export default async function AllMatches({ searchParams }) {
  const { isMaster, rates, t } = await staffPage(searchParams);
  if (!t) redirect('/admin');
  const who = { isMaster, rates, tname: t.name };
  const { matches, goals, teamById } = await loadTournament(t);
  const order = [...matches].sort(byKickoff);
  const done = order.filter((m) => stateOf(m) === 'done').reverse();
  const left = order.filter((m) => stateOf(m) !== 'done');
  const on = left.filter((m) => stateOf(m) === 'playing').length;
  const days = (list, none) => (list.length ? <StaffDays matches={list} teamById={teamById} goals={goals} /> : <p className="quiet" style={{ paddingTop: 12 }}>{none}</p>);
  return (
    <div className="page">
      <StaffTop who={who} on="/admin" back={['/admin', 'Scores']} title="All matches" sub={`${done.length} of ${matches.length} finished${on ? `, ${on} being played` : ''}`} />
      <main className="main snug">
        <Tabs wide first={done.length || searchParams?.show === 'left' ? (searchParams?.show === 'left' ? 1 : 0) : 1} tabs={[
          { name: 'Finished', body: days(done, 'No finished matches yet.') },
          { name: 'Still to play', body: <>{days(left, 'Nothing left to play.')}{isMaster && left.length > 0 && <Link href="/admin/schedule" className="link">Change a date, time or venue</Link>}</> },
        ]} />
      </main>
      <StaffNav who={who} on="/admin" />
    </div>
  );
}
