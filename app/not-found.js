import Link from 'next/link';
import { BottomNav, Top } from '@/components/ui';

export default function NotFound() {
  return (
    <div className="page">
      <Top title="This page isn't here" sub="This link is old or invalid." huge />
      <main className="main">
        <div className="stack narrow">
          <Link href="/" className="btn">See the matches</Link>
          <Link href="/table" className="btn line">See the table</Link>
        </div>
      </main>
      <BottomNav />
    </div>
  );
}
