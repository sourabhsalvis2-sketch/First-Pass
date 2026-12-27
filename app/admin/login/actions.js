'use server';

import { redirect } from 'next/navigation';
import { db } from '@/lib/supabase';
import { verifyPassword } from '@/lib/auth';
import { setAdminCookie } from '@/lib/admin';

const MAX_FAILS = 5;
const LOCK_MINUTES = 2;
const WRONG = 'That username or password is wrong. After 5 wrong tries you have to wait 2 minutes.';
const LOCKED = 'Too many wrong tries. Wait 2 minutes, then try again.';

// Back to the page someone was on when they were signed out. Only pages of this site's staff area.
const safeNext = (x) => (/^\/admin\/[\w/-]*(\?[\w=&%-]*)?$/.test(x) ? x : '/admin');

// Works for the main admin and for scorers. Each account locks on its own after repeated wrong tries.
export async function login(_, formData) {
  const username = String(formData.get('username') || '').trim();
  const password = String(formData.get('password') || '');
  const supa = db();

  const { data: acc } = await supa.from('admin_account').select('*').eq('username', username).maybeSingle();
  if (!acc) return { error: WRONG, username };
  if (acc.locked_until && new Date(acc.locked_until) > new Date()) return { error: LOCKED, username };

  if (!verifyPassword(password, acc.password_hash)) {
    const fails = (acc.failed_attempts || 0) + 1;
    const lock = fails >= MAX_FAILS ? new Date(Date.now() + LOCK_MINUTES * 60000).toISOString() : null;
    await supa.from('admin_account').update({ failed_attempts: lock ? 0 : fails, locked_until: lock }).eq('id', acc.id);
    return { error: lock ? LOCKED : WRONG, username };
  }

  await supa.from('admin_account').update({ failed_attempts: 0, locked_until: null }).eq('id', acc.id);
  setAdminCookie(acc);
  redirect(safeNext(String(formData.get('next') || '')));
}
