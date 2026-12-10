'use server';

import { redirect } from 'next/navigation';
import { db } from '@/lib/supabase';
import { verifyPassword } from '@/lib/auth';
import { setAdminCookie } from '@/lib/admin';

const MAX_FAILS = 5;
const LOCK_MINUTES = 2;

// Works for the master admin and for scorer accounts. Each account locks on its own after repeated failures.
export async function login(formData) {
  const username = String(formData.get('username') || '').trim();
  const password = String(formData.get('password') || '');
  const supa = db();

  const { data: acc } = await supa.from('admin_account').select('*').eq('username', username).maybeSingle();
  if (!acc) redirect('/admin/login?error=invalid');
  if (acc.locked_until && new Date(acc.locked_until) > new Date()) redirect('/admin/login?error=locked');

  if (!verifyPassword(password, acc.password_hash)) {
    const fails = (acc.failed_attempts || 0) + 1;
    const lock = fails >= MAX_FAILS ? new Date(Date.now() + LOCK_MINUTES * 60000).toISOString() : null;
    await supa.from('admin_account').update({ failed_attempts: lock ? 0 : fails, locked_until: lock }).eq('id', acc.id);
    redirect(lock ? '/admin/login?error=locked' : '/admin/login?error=invalid');
  }

  await supa.from('admin_account').update({ failed_attempts: 0, locked_until: null }).eq('id', acc.id);
  setAdminCookie(acc);
  redirect('/admin');
}
