import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { db } from './supabase';
import { SESSION_COOKIE, SESSION_MS, createSessionToken, readSessionToken, pwVersion } from './auth';

// Loads the account named in the signed session cookie, or null if the session is not valid.
async function currentAccount() {
  const session = readSessionToken(cookies().get(SESSION_COOKIE)?.value);
  if (!session) return null;
  const { data: acc } = await db().from('admin_account').select('*').eq('id', session.id).single();
  if (!acc || pwVersion(acc.password_hash) !== session.pv) return null;
  return acc;
}

// Master admin only: tournaments, players, ratings, teams, rules, accounts, exports.
export async function requireAdmin() {
  const acc = await currentAccount();
  if (!acc || acc.role !== 'admin') redirect('/admin/login');
  return acc;
}

// Admin or scorer: fixtures and standings, plus CSV export of those.
export async function requireStaff() {
  const acc = await currentAccount();
  if (!acc) redirect('/admin/login');
  return acc;
}

export function setAdminCookie(acc) {
  cookies().set(SESSION_COOKIE, createSessionToken(acc.id, pwVersion(acc.password_hash)), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/admin',
    maxAge: SESSION_MS / 1000,
  });
}

export function clearAdminCookie() {
  cookies().delete({ name: SESSION_COOKIE, path: '/admin' });
}
