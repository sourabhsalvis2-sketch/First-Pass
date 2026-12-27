'use client';

import { useState } from 'react';

// Runs an admin action and keeps what it answered: busy while it is on its way, then a note or an error.
export default function useAct() {
  const [state, setState] = useState({ busy: false, note: '', error: '' });
  async function run(action, input, after) {
    setState({ busy: true, note: '', error: '' });
    let got;
    try {
      got = await action(input);
    } catch (e) {
      // Signed out meanwhile: the sign-in page opens. Otherwise there was no answer.
      if (String(e?.digest || '').startsWith('NEXT_REDIRECT')) {
        window.location.assign('/admin/login');
        return null;
      }
      got = { error: 'No answer from the site. Check your signal and try again.' };
    }
    setState({ busy: false, note: got?.note || '', error: got?.error || '' });
    if (got?.ok) after?.(got);
    return got?.ok ? got : null;
  }
  return { ...state, run, clear: () => setState({ busy: false, note: '', error: '' }) };
}
