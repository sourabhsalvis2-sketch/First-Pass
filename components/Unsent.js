'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { goalData, post, readUnsent, unsentMatches, writeUnsent } from '@/lib/unsent';

// Goals that are still on this phone from a match page that was closed without signal.
// They are sent from here too, so nobody has to open that match again.
export default function Unsent() {
  const router = useRouter();
  const [left, setLeft] = useState([]);
  useEffect(() => {
    let gone = false;
    let timer;
    async function send() {
      clearTimeout(timer);
      let sent = false;
      for (const id of unsentMatches()) {
        for (const goal of readUnsent(id).filter((g) => !g.bad)) {
          // eslint-disable-next-line no-await-in-loop
          const res = await post(id, 'add', goalData(goal));
          if (gone || !res.ok) break;
          writeUnsent(id, readUnsent(id).filter((g) => g.key !== goal.key));
          sent = true;
        }
      }
      if (gone) return;
      const now = unsentMatches().map((id) => ({ id, n: readUnsent(id).length }));
      setLeft(now);
      if (sent) router.refresh();
      if (now.length) timer = setTimeout(send, 8000);
    }
    send();
    window.addEventListener('online', send);
    return () => {
      gone = true;
      clearTimeout(timer);
      window.removeEventListener('online', send);
    };
  }, [router]);
  return left.map(({ id, n }) => (
    <div key={id} className="box high" role="status">
      <p className="p"><strong>{n === 1 ? '1 goal isn\'t' : `${n} goals aren't`} sent yet.</strong> {n === 1 ? 'It\'s' : 'They\'re'} kept on this phone.</p>
      <Link href={`/admin/match/${id}`} className="btn line">Open the match</Link>
    </div>
  ));
}
