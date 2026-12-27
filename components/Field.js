'use client';

import { useId } from 'react';

// A labelled box to type in. `area` makes it a large one.
export default function Field({ label, hint, area = false, className = 'field', ...more }) {
  const id = useId();
  const props = { id, className: 'input', 'aria-describedby': hint ? `${id}-hint` : undefined, ...more };
  return (
    <div className={className}>
      <label htmlFor={id}>{label}</label>
      {hint && <small id={`${id}-hint`}>{hint}</small>}
      {area ? <textarea {...props} /> : <input {...props} />}
    </div>
  );
}
export const Said = ({ note }) => (note ? <p className="box say rise" role="status">{note}</p> : null);
export const Wrong = ({ error }) => (error ? <p className="alert" role="alert">{error}</p> : null);
