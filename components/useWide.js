'use client';

import { useEffect, useState } from 'react';

// True on a computer, where names stand in view and no panel is needed. Same width as in globals.css.
export default function useWide() {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const q = window.matchMedia('(min-width: 900px)');
    const set = () => setWide(q.matches);
    set();
    q.addEventListener('change', set);
    return () => q.removeEventListener('change', set);
  }, []);
  return wide;
}
