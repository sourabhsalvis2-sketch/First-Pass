import { BottomNav, PastRow, Top } from '@/components/ui';
import { pastTournaments } from '@/lib/past';
import { pickTournament } from '@/lib/tournament';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Past tournaments' };

export default async function Archive() {
  const [{ t }, past] = await Promise.all([pickTournament(), pastTournaments()]);
  return (
    <div className="page">
      <Top name={t?.name} on="/more" title="Past tournaments" />
      <main className="main snug">
        {past.length === 0 && <p className="quiet">No finished tournaments yet.</p>}
        <div className="past-list">{past.map((p) => <PastRow key={p.t.id} {...p} />)}</div>
      </main>
      <BottomNav on="/more" />
    </div>
  );
}
