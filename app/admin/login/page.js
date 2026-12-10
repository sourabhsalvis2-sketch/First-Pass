import Link from 'next/link';
import { db } from '@/lib/supabase';
import { login } from './actions';

export const dynamic = 'force-dynamic';

const MSG = {
  invalid: 'Wrong username or password.',
  locked: 'Too many failed attempts. Try again in 2 minutes.',
};

export default async function LoginPage({ searchParams }) {
  // Usernames come from the account list, so they can be picked from the dropdown.
  const { data } = await db().from('admin_account').select('username, role').order('id');
  const accounts = data || [];

  return (
    <section className="card narrow">
      <h1>Admin Login</h1>
      {searchParams?.recovered && <p className="success">Password reset. Sign in with your new password.</p>}
      {searchParams?.error && <p className="error">{MSG[searchParams.error] || 'Login failed.'}</p>}
      <form action={login} className="stack">
        <label>Username
          <select name="username" required defaultValue="">
            <option value="" disabled>Choose a username</option>
            {accounts.map((a) => (
              <option key={a.username} value={a.username}>{a.username}</option>
            ))}
          </select>
        </label>
        <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
        <button className="btn">Admin Login</button>
      </form>
      <p className="center section-gap"><Link href="/admin/recover" className="muted small">Forgot password?</Link></p>
    </section>
  );
}
