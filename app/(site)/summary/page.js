import { redirect } from 'next/navigation';

// The summary is the home page now.
export default function Summary({ searchParams }) {
  redirect(searchParams?.t ? `/?t=${encodeURIComponent(searchParams.t)}` : '/');
}
