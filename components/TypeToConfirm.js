'use client';

import { useRef, useState } from 'react';

// Pop-up that only submits after the person types the exact phrase.
export default function TypeToConfirm({
  action,
  phrase,
  buttonLabel = 'Delete',
  title = 'Are you sure?',
  description = 'This cannot be undone.',
  confirmLabel = 'Confirm',
  disabled = false,
  children,
}) {
  const dialogRef = useRef(null);
  const [typed, setTyped] = useState('');
  const matches = typed === phrase;

  function open() {
    setTyped('');
    dialogRef.current?.showModal();
  }
  function close() {
    dialogRef.current?.close();
  }

  return (
    <>
      <button type="button" className="btn danger" onClick={open} disabled={disabled}>{buttonLabel}</button>
      <dialog ref={dialogRef} className="dialog" onClick={(e) => { if (e.target === dialogRef.current) close(); }}>
        <form action={action} className="dialog-body" onSubmit={close}>
          {children}
          <div className="dialog-head">
            <h2>{title}</h2>
            <button type="button" className="icon-btn" onClick={close} aria-label="Close">✕</button>
          </div>
          <p className="muted small">{description}</p>
          <label>
            Type <strong>{phrase}</strong> to confirm
            <input
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              spellCheck={false}
              placeholder={phrase}
            />
          </label>
          <div className="dialog-actions">
            <button type="button" className="btn ghost" onClick={close}>Cancel</button>
            <button type="submit" className="btn danger" disabled={!matches}>{confirmLabel}</button>
          </div>
        </form>
      </dialog>
    </>
  );
}
