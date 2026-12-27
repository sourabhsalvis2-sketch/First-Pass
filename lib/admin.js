import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { db } from './supabase';
import { SESSION_COOKIE, SESSION_MS, createSessionToken, readSessionToken, pwVersion } from './auth';

// The tournament someone picked in the scorer and admin pages (set in middleware.js from ?t=).
export const PICKED_COOKIE = 'adm_t';

// Loads the account named in the signed session cookie, or null if the session is not valid.
export const currentAccount = cache(async () => {
  const session = readSessionToken(cookies().get(SESSION_COOKIE)?.value);
  if (!session) return null;
  const { data: acc } = await db().from('admin_account').select('*').eq('id', session.id).single();
  if (!acc || pwVersion(acc.password_hash) !== session.pv) return null;
  return acc;
});

// Main admin only: tournaments, players, teams, rules, accounts.
export async function requireAdmin() {
  const acc = await currentAccount();
  if (!acc) redirect('/admin/login');
  if (acc.role !== 'admin') redirect('/admin');
  return acc;
}

// Admin or scorer: scores, the date and place of a match, and their own ratings.
export async function requireStaff() {
  const acc = await currentAccount();
  if (!acc) redirect('/admin/login');
  return acc;
}

// Who is signed in and which tournament they are working on.
export async function staffPage(searchParams, { master = false } = {}) {
  const acc = master ? await requireAdmin() : await requireStaff();
  const { data } = await db().from('tournaments').select('*').order('created_at', { ascending: false });
  const all = data || [];
  const picked = searchParams?.t || cookies().get(PICKED_COOKIE)?.value;
  const t = all.find((x) => String(x.id) === String(picked))
    || all.find((x) => x.status === 'active') || all.find((x) => x.status === 'final') || all.find((x) => x.status === 'draft') || all[0] || null;
  return { acc, isMaster: acc.role === 'admin', rates: acc.role === 'admin' || Boolean(acc.voter_no), t, all };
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
  cookies().delete({ name: PICKED_COOKIE, path: '/admin' });
}
