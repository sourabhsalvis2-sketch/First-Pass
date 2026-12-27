'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';

// Keeps an open page up to date. It asks for a short fingerprint of the tournament, and only when that
// has changed does it load the page's new content, without a reload.
export default function KeepFresh({ tid, stamp, playing }) {
  const router = useRouter();
  const now = useRef(stamp);
  now.current = stamp;

  useEffect(() => {
    let timer;
    let gone = false;
    const every = playing ? 7000 : 45000;
    async function look() {
      clearTimeout(timer);
      if (!document.hidden) {
        try {
          const res = await fetch(`/pulse?t=${encodeURIComponent(tid)}`);
          if (res.ok) {
            const { stamp: latest } = await res.json();
            if (!gone && latest && latest !== now.current) router.refresh();
          }
        } catch {
          // No signal. The next look tries again.
        }
      }
      if (!gone) timer = setTimeout(look, every);
    }
    // Coming back to the page looks straight away.
    const back = () => { if (!document.hidden) look(); };
    timer = setTimeout(look, every);
    document.addEventListener('visibilitychange', back);
    window.addEventListener('online', back);
    return () => {
      gone = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', back);
      window.removeEventListener('online', back);
    };
  }, [tid, playing, router]);
  return null;
}
