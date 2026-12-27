'use client';

import { useFormStatus } from 'react-dom';

// The main button of a form. While the form is being sent it can't be pressed twice.
export default function Send({ children, busy = 'Saving', className = 'btn', ...more }) {
  const { pending } = useFormStatus();
  return <button type="submit" className={className} disabled={pending} {...more}>{pending ? busy : children}</button>;
}
