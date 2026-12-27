'use client';

import { useFormState } from 'react-dom';
import Link from 'next/link';
import PasswordField from '@/components/PasswordField';
import Send from '@/components/Send';
import { login } from './actions';

export default function SignInForm({ next }) {
  const [state, send] = useFormState(login, {});
  return (
    <form action={send} className="stack" style={{ gap: 18 }}>
      {state.error && <p className="alert" role="alert">{state.error}</p>}
      <input type="hidden" name="next" value={next} />
      <div className="field">
        <label htmlFor="username">Username</label>
        <input id="username" name="username" className="input" defaultValue={state.username || ''} autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} required />
      </div>
      <PasswordField label="Password" name="password" autoComplete="current-password" peek wrong={Boolean(state.error)} />
      <Send busy="Signing in">Sign in</Send>
      <Link href="/admin/recover" className="link center">Forgot your password?</Link>
    </form>
  );
}
