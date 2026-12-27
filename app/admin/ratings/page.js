import { redirect } from 'next/navigation';
import RateDesk from '@/components/RateDesk';
import { StaffNav, StaffTop } from '@/components/Staff';
import { staffPage } from '@/lib/admin';
import { loadRoster } from '@/lib/roster';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Rate players' };

export default async function RatingsPage({ searchParams }) {
  const { acc, isMaster, rates, t } = await staffPage(searchParams);
  if (!rates) redirect('/admin');
  const { players, raters } = await loadRoster(t);
  const mine = isMaster ? raters : raters.filter((r) => r.no === acc.voter_no);
  const who = { isMaster, rates, tname: t?.name };
  const back = isMaster ? ['/admin/players', 'Players'] : null;
  // Scorers never get anyone else's numbers, not even out of sight in the page.
  const list = players.map((p) => ({ id: p.id, name: p.name, team: p.team, scores: Object.fromEntries(mine.map((r) => [r.no, p.scores[r.no] ?? null])) }));
  return (
    <div className="page">
      {list.length && mine.length ? <RateDesk who={who} players={list} raters={mine} first={searchParams?.p} back={back} /> : (
        <>
          <StaffTop who={who} on="/admin/players" back={back} title="Rate players" />
          <main className="main"><p className="p">{list.length ? 'You aren\'t on the list of people who rate players any more. Ask the main admin.' : 'There are no players to rate yet.'}</p></main>
        </>
      )}
      <StaffNav who={who} on="/admin/players" />
    </div>
  );
}
