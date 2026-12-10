import Link from 'next/link';
import { recoverMaster } from './actions';

const MSG = {
  key: 'The recovery key does not match. Check it for typing mistakes and capital letters, then try again. After 5 wrong tries the reset locks for 2 minutes.',
  short: 'The new password must be at least 8 characters long.',
  mismatch: 'The two new passwords are different. Type the same new password in both boxes.',
  locked: 'Too many wrong recovery keys. Wait 2 minutes, then try again.',
  disabled: 'Password recovery is not set up. Add ADMIN_RECOVERY_KEY=your-secret-phrase to .env.local (or your hosting settings), then restart the site.',
};

export default function RecoverPage({ searchParams }) {
  return (
    <section className="card narrow">
      <h1>Reset admin password</h1>
      <p className="muted small">Enter your recovery key, then choose a new master admin password.</p>
      {searchParams?.error && <p className="error">{MSG[searchParams.error] || 'Could not reset the password.'}</p>}
      <form action={recoverMaster} className="stack section-gap">
        <label>Recovery key<input name="key" type="password" autoComplete="off" required /></label>
        <label>New password<input name="next" type="password" minLength={8} autoComplete="new-password" required /></label>
        <label>Confirm new password<input name="confirm" type="password" minLength={8} autoComplete="new-password" required /></label>
        <button className="btn">Reset password</button>
      </form>
      <p className="center section-gap"><Link href="/admin/login" className="pill">Back to sign in</Link></p>
    </section>
  );
}
