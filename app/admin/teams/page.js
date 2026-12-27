import TeamsPage from '@/components/TeamsPage';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Teams' };

export default function Page({ searchParams }) {
  return <TeamsPage searchParams={searchParams} />;
}
