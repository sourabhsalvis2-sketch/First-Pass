import TeamsPage from '@/components/TeamsPage';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Team' };

export default function Page({ searchParams, params }) {
  return <TeamsPage searchParams={searchParams} id={params.id} />;
}
