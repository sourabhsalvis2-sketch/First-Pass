'use client';

import { useRef, useState, useTransition } from 'react';
import { changePassword } from '@/app/admin/actions';

export default function PasswordDialog() {
  const dialogRef = useRef(null);
  const formRef = useRef(null);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [pending, startTransition] = useTransition();

  function open() {
    setError('');
    setDone(false);
    formRef.current?.reset();
    dialogRef.current?.showModal();
  }
  function close() {
    dialogRef.current?.close();
  }

  function submit(e) {
    e.preventDefault();
    const fd = new FormData(formRef.current);
    startTransition(async () => {
      const res = await changePassword(fd);
      if (res?.error) {
        setError(res.error);
      } else {
        setDone(true);
        formRef.current?.reset();
      }
    });
  }

  return (
    <>
      <button type="button" className="menu-item" onClick={open}>Change password</button>
      <dialog ref={dialogRef} className="dialog" onClick={(e) => { if (e.target === dialogRef.current) close(); }}>
        <form ref={formRef} onSubmit={submit} className="dialog-body">
          <div className="dialog-head">
            <h2>Change password</h2>
            <button type="button" className="icon-btn" onClick={close} aria-label="Close">✕</button>
          </div>
          <label>Current password<input name="current" type="password" autoComplete="current-password" required /></label>
          <label>New password<input name="next" type="password" autoComplete="new-password" minLength={8} required /></label>
          <label>Confirm new password<input name="confirm" type="password" autoComplete="new-password" minLength={8} required /></label>
          {error && <p className="error">{error}</p>}
          {done && <p className="success">Password updated.</p>}
          <div className="dialog-actions">
            <button type="button" className="btn ghost" onClick={close}>Close</button>
            <button className="btn" disabled={pending}>{pending ? 'Saving…' : 'Update password'}</button>
          </div>
        </form>
      </dialog>
    </>
  );
}
