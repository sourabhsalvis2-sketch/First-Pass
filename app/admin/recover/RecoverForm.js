'use client';

import { useFormState } from 'react-dom';
import PasswordField from '@/components/PasswordField';
import Send from '@/components/Send';
import { recoverMaster } from './actions';

export default function RecoverForm() {
  const [state, send] = useFormState(recoverMaster, {});
  return (
    <form action={send} className="stack" style={{ gap: 18 }}>
      {state.error && <p className="alert" role="alert">{state.error}</p>}
      <PasswordField label="Recovery key" name="key" hint="The secret phrase chosen when the site was set up." autoComplete="off" wrong={state.at === 'key'} />
      <PasswordField label="New password" name="next" hint="At least 8 characters." minLength={8} autoComplete="new-password" wrong={state.at === 'next'} />
      <PasswordField label="New password again" name="confirm" autoComplete="new-password" wrong={state.at === 'next'} />
      <Send>Save new password</Send>
    </form>
  );
}
