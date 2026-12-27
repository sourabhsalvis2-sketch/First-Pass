import { notFound } from 'next/navigation';
import Home, { Champions, NothingOn } from '@/components/Home';
import { pastTournaments } from '@/lib/past';
import { loadTournament, pickTournament } from '@/lib/tournament';

export const dynamic = 'force-dynamic';

export default async function HomePage({ searchParams }) {
  const { t, all, isDefault, missing } = await pickTournament(searchParams?.t);
  if (missing) notFound();
  if (!t) return <NothingOn last={(await pastTournaments(1))[0]} />;
  const data = await loadTournament(t);
  const tid = isDefault ? null : t.id;
  if (data.result) return <Champions data={data} tid={tid} />;
  return <Home data={data} tid={tid} others={all.filter((x) => x.status === 'active' && x.id !== t.id)} />;
}
