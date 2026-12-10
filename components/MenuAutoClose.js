'use client';

import { useEffect } from 'react';

// Closes any open header menu when the person taps or clicks anywhere outside it.
export default function MenuAutoClose() {
  useEffect(() => {
    function onDown(e) {
      document.querySelectorAll('details.menu[open], details.fixture-info[open]').forEach((d) => {
        if (!d.contains(e.target)) d.removeAttribute('open');
      });
    }
    // Picking a link inside a menu closes that menu too.
    function onClick(e) {
      if (e.target.closest && e.target.closest('details.menu .menu-panel a')) {
        e.target.closest('details.menu')?.removeAttribute('open');
      }
    }
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('click', onClick);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('click', onClick);
    };
  }, []);
  return null;
}
