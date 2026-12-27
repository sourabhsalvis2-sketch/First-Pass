'use client';

import { useState } from 'react';
import { Wrong } from './Field';
import Panel from './Panel';
import PasswordField from './PasswordField';
import useAct from './useAct';
import { changePassword, logout } from '@/app/admin/actions';

// Change password and Sign out, for whoever is signed in.
export default function AccountButtons() {
  const { busy, note, error, run, clear } = useAct();
  const [open, setOpen] = useState(false);
  const send = (e) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    run(changePassword, { now: f.get('now'), next: f.get('next'), again: f.get('again') }, () => setOpen(false));
  };
  return (
    <div className="account">
      <div className="btns">
        <button type="button" className="btn line" onClick={() => { clear(); setOpen(true); }}>Change password</button>
        <form action={logout}><button className="btn line">Sign out</button></form>
      </div>
      {note && <p className="account-said" role="status">{note}</p>}
      {open && (
        <Panel title="Change password" onClose={() => setOpen(false)}>
          <form className="stack" onSubmit={send}>
            <PasswordField label="Password now" name="now" autoComplete="current-password" />
            <PasswordField label="New password" name="next" hint="At least 8 characters." minLength={8} autoComplete="new-password" />
            <PasswordField label="New password again" name="again" autoComplete="new-password" />
            <Wrong error={error} />
            <button className="btn" disabled={busy}>Save new password</button>
          </form>
        </Panel>
      )}
    </div>
  );
}
