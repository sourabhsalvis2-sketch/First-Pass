import LivePage from './live/page';

export const dynamic = 'force-dynamic';

// The main page is the Live Tournament view: the live list, or a chosen tournament's fixtures and top scorers.
export default async function Home({ searchParams }) {
  return <LivePage searchParams={searchParams} />;
}
