import { notFound } from 'next/navigation';
import MatchDesk from '@/components/MatchDesk';
import { staffPage } from '@/lib/admin';
import { matchSnapshot } from '@/lib/snapshot';
import { dayWord, today } from '@/lib/time';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Match' };

export default async function StaffMatch({ params }) {
  const { acc, isMaster, rates } = await staffPage();
  const snap = await matchSnapshot(params.id, acc);
  if (!snap) notFound();
  const back = snap.state === 'playing' || snap.date === today() ? ['/admin', snap.date === today() ? dayWord({ match_date: snap.date, match_time: snap.clock }) : 'Scores'] : ['/admin/matches', 'All matches'];
  return <MatchDesk key={snap.id} first={snap} who={{ isMaster, rates, tname: snap.tname }} back={back} />;
}
