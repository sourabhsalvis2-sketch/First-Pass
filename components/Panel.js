'use client';

import { useEffect, useId, useRef } from 'react';
import Icon from './Icon';

// A panel over the page: from the bottom on a phone, in the middle on a computer. The browser's own dialog
// keeps the keyboard inside it and closes it with Escape.
export default function Panel({ title, about, ask = false, bar = 'var(--high)', onClose, children }) {
  const ref = useRef(null);
  const id = useId();
  useEffect(() => {
    const el = ref.current;
    if (el && !el.open) el.showModal();
    return () => el?.close();
  }, []);
  return (
    <dialog
      ref={ref} className="sheet" style={{ '--bar': bar }} aria-labelledby={id}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
    >
      <div className="sheet-head">
        <div>{about && <small>{about}</small>}<h2 id={id} className={ask ? 'h2 ask' : 'h2'}>{title}</h2></div>
        <button type="button" className="x" aria-label="Close" onClick={onClose}><Icon name="x" /></button>
      </div>
      {children}
    </dialog>
  );
}

// The question a scorer has to answer, with the word that matters marked.
export const Ask = ({ words }) => <>{words[0]}<span className="mark">{words[1]}</span>{words[2]}</>;
