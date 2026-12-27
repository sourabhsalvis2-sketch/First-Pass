import { notFound } from 'next/navigation';
import KeepFresh from '@/components/KeepFresh';
import Tabs from '@/components/Tabs';
import { NothingOn } from '@/components/Home';
import { BottomNav, People, Top } from '@/components/ui';
import { pastTournaments } from '@/lib/past';
import { topAssists, topScorers } from '@/lib/goals';
import { stateOf } from '@/lib/matches';
import { loadTournament, pickTournament, stampOf } from '@/lib/tournament';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Scorers' };

export default async function ScorersPage({ searchParams }) {
  const { t, isDefault, missing } = await pickTournament(searchParams?.t);
  if (missing) notFound();
  if (!t) return <NothingOn last={(await pastTournaments(1))[0]} />;
  const { teamById, matches, goals } = await loadTournament(t);
  const tid = isDefault ? null : t.id;
  const list = (people, none) => (people.length ? <People list={people} teamById={teamById} /> : <p className="quiet" style={{ paddingTop: 10 }}>{none}</p>);
  return (
    <div className="page">
      <Top name={t.name} on="/scorers" tid={tid} title="Scorers" />
      <main className="main snug">
        <Tabs wide tabs={[{ name: 'Goals', body: list(topScorers(goals), 'No goals yet.') }, { name: 'Assists', body: list(topAssists(goals), 'No assists yet.') }]} />
      </main>
      <BottomNav on="/scorers" tid={tid} />
      {t.status !== 'finished' && <KeepFresh tid={t.id} stamp={stampOf(t, matches, goals)} playing={matches.some((m) => stateOf(m) === 'playing')} />}
    </div>
  );
}
