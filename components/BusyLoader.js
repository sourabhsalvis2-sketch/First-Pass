'use client';

import { useEffect } from 'react';
import FootballBall from '@/components/FootballBall';

// Shows a football loader while a form (save, add, delete, login…) is being processed.
// It hides once the page has finished updating, or after a safety timeout.
export default function BusyLoader() {
  useEffect(() => {
    let hideTimer = null;
    let safety = null;

    function show() {
      document.body.classList.add('busy');
      clearTimeout(safety);
      safety = setTimeout(hide, 5000);
    }
    function hide() {
      document.body.classList.remove('busy');
      clearTimeout(hideTimer);
      clearTimeout(safety);
      // Put back any row that was hidden early in case the save failed (the page then shows the error).
      document.querySelectorAll('[data-pending-hide]').forEach((el) => {
        el.style.display = '';
        el.removeAttribute('data-pending-hide');
      });
    }
    // Hide shortly after the page stops changing.
    const observer = new MutationObserver(() => {
      if (!document.body.classList.contains('busy')) return;
      clearTimeout(hideTimer);
      hideTimer = setTimeout(hide, 500);
    });

    function onSubmit(e) {
      // A cancelled confirmation prevents the submit: do not show the loader then.
      if (e.defaultPrevented) return;
      const form = e.target;
      // Forms marked no-busy (like Lock squads) never show the loader.
      if (form.classList?.contains('no-busy')) return;
      // Removing a squad player or a list row: hide it at once, the server confirms it a moment later.
      if (form.classList?.contains('squad-row') || form.closest?.('[data-row]')) {
        const row = form.classList?.contains('squad-row') ? form : form.closest('[data-row]');
        row.style.display = 'none';
        row.setAttribute('data-pending-hide', '');
        return;
      }
      show();
    }

    document.addEventListener('submit', onSubmit);
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    return () => {
      document.removeEventListener('submit', onSubmit);
      observer.disconnect();
      hide();
    };
  }, []);

  return (
    <div className="busy-overlay" aria-hidden="true">
      <FootballBall />
      <p>Working…</p>
    </div>
  );
}
