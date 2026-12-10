'use server';

import { createHash, timingSafeEqual } from 'crypto';
import { redirect } from 'next/navigation';
import { db } from '@/lib/supabase';
import { hashPassword } from '@/lib/auth';

const MAX_FAILS = 5;
const LOCK_MINUTES = 2;
const digest = (s) => createHash('sha256').update(String(s)).digest();

// Resets the master admin password using the recovery key stored in ADMIN_RECOVERY_KEY.
// Wrong keys count toward the same lock as normal sign-in attempts.
export async function recoverMaster(formData) {
  // Trim both sides, so a stray space in the settings or in the form doesn't cause a false "wrong key".
  const key = String(formData.get('key') || '').trim();
  const next = String(formData.get('next') || '');
  const confirm = String(formData.get('confirm') || '');
  const expected = (process.env.ADMIN_RECOVERY_KEY || '').trim();

  if (!expected) redirect('/admin/recover?error=disabled');
  if (next.length < 8) redirect('/admin/recover?error=short');
  if (next !== confirm) redirect('/admin/recover?error=mismatch');

  const supa = db();
  const { data: acc } = await supa.from('admin_account').select('*').eq('id', 1).maybeSingle();
  if (!acc) redirect('/admin/recover?error=disabled');
  if (acc.locked_until && new Date(acc.locked_until) > new Date()) redirect('/admin/recover?error=locked');

  if (!timingSafeEqual(digest(key), digest(expected))) {
    const fails = (acc.failed_attempts || 0) + 1;
    const lock = fails >= MAX_FAILS ? new Date(Date.now() + LOCK_MINUTES * 60000).toISOString() : null;
    await supa.from('admin_account').update({ failed_attempts: lock ? 0 : fails, locked_until: lock }).eq('id', 1);
    redirect(lock ? '/admin/recover?error=locked' : '/admin/recover?error=key');
  }

  await supa
    .from('admin_account')
    .update({ password_hash: hashPassword(next), failed_attempts: 0, locked_until: null })
    .eq('id', 1);
  redirect('/admin/login?recovered=1');
}
