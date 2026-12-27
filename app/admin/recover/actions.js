'use server';

import { createHash, timingSafeEqual } from 'crypto';
import { redirect } from 'next/navigation';
import { db } from '@/lib/supabase';
import { hashPassword } from '@/lib/auth';

const MAX_FAILS = 5;
const LOCK_MINUTES = 2;
const digest = (s) => createHash('sha256').update(String(s)).digest();
const NOT_SET_UP = { error: 'The site has no recovery key yet. Whoever hosts it can add one as ADMIN_RECOVERY_KEY in the hosting settings.' };
const LOCKED = { error: 'Too many wrong recovery keys. Wait 2 minutes, then try again.', at: 'key' };

// Gives the main admin a new password, for whoever knows the recovery key stored in ADMIN_RECOVERY_KEY.
// Wrong keys count toward the same lock as wrong passwords.
export async function recoverMaster(_, formData) {
  // Trim both sides, so a stray space in the settings or in the form doesn't cause a false "wrong key".
  const key = String(formData.get('key') || '').trim();
  const next = String(formData.get('next') || '');
  const confirm = String(formData.get('confirm') || '');
  const expected = (process.env.ADMIN_RECOVERY_KEY || '').trim();

  if (!expected) return NOT_SET_UP;
  if (next.length < 8) return { error: 'The new password needs at least 8 characters.', at: 'next' };
  if (next !== confirm) return { error: 'The two new passwords are different. Type the same one twice.', at: 'next' };

  const supa = db();
  const { data: acc } = await supa.from('admin_account').select('*').eq('id', 1).maybeSingle();
  if (!acc) return NOT_SET_UP;
  if (acc.locked_until && new Date(acc.locked_until) > new Date()) return LOCKED;

  if (!timingSafeEqual(digest(key), digest(expected))) {
    const fails = (acc.failed_attempts || 0) + 1;
    const lock = fails >= MAX_FAILS ? new Date(Date.now() + LOCK_MINUTES * 60000).toISOString() : null;
    await supa.from('admin_account').update({ failed_attempts: lock ? 0 : fails, locked_until: lock }).eq('id', 1);
    return lock ? LOCKED : { error: 'That recovery key is wrong. Check capital letters and try again. After 5 wrong tries you have to wait 2 minutes.', at: 'key' };
  }

  const { error } = await supa.from('admin_account').update({ password_hash: hashPassword(next), failed_attempts: 0, locked_until: null }).eq('id', 1);
  if (error) return { error: 'The new password wasn\'t saved. Try again.' };
  redirect('/admin/login?recovered=1');
}
