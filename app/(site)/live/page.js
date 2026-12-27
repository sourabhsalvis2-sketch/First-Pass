import { redirect } from 'next/navigation';

// Older links to the live page go to the page that shows the same thing now.
export default function Live({ searchParams }) {
  const t = searchParams?.t ? `?t=${encodeURIComponent(searchParams.t)}` : '';
  const page = { standings: '/table', scorers: '/scorers' }[searchParams?.view] || '/';
  redirect(`${page}${t}`);
}
