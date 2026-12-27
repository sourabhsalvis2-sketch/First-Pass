import { db } from './supabase';

// The people who rate players and add scores. An organizer has a number (their column of ratings) and a name;
// a sign-in belongs to an organizer when it carries the same number.
export async function loadPeople() {
  const [{ data: settings }, { data: accounts }] = await Promise.all([
    db().from('rating_settings').select('*').eq('id', 1).maybeSingle(),
    db().from('admin_account').select('id, username, role, voter_no').order('id'),
  ]);
  const count = settings?.voter_count || 4;
  const names = settings?.voter_names || [];
  const organizers = Array.from({ length: count }, (_, i) => ({ no: i + 1, name: names[i] || `Organizer ${i + 1}`, named: Boolean(names[i]) }));
  const accs = accounts || [];
  const nameOf = (a) => (a.voter_no && names[a.voter_no - 1]) || a.username;
  return { organizers, accounts: accs, nameById: new Map(accs.map((a) => [a.id, nameOf(a)])) };
}
