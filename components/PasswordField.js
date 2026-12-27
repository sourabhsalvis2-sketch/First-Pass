'use client';

import { useId, useState } from 'react';

// A password box. With `peek` it has a Show button beside its name.
export default function PasswordField({ label, name, hint, peek = false, wrong = false, ...more }) {
  const id = useId();
  const [shown, setShown] = useState(false);
  return (
    <div className="field">
      <div className="lab-row">
        <label htmlFor={id}>{label}</label>
        {peek && <button type="button" className="link" onClick={() => setShown(!shown)}>{shown ? 'Hide' : 'Show'}<span className="sr"> password</span></button>}
      </div>
      {hint && <small id={`${id}-hint`}>{hint}</small>}
      <input id={id} name={name} type={shown ? 'text' : 'password'} className={wrong ? 'input wrong' : 'input'} aria-describedby={hint ? `${id}-hint` : undefined} aria-invalid={wrong || undefined} required {...more} />
    </div>
  );
}
