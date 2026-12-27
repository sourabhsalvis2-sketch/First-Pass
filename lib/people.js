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

// One row per person for the Scorers and organizers list: the organizers with their sign-in, then sign-ins that only add scores.
export function peopleRows({ organizers, accounts }) {
  const scorers = accounts.filter((a) => a.role !== 'admin');
  const rows = organizers.flatMap((o) => {
    const mine = scorers.filter((a) => a.voter_no === o.no);
    return mine.length ? mine.map((a) => ({ no: o.no, name: mine.length > 1 || !o.named ? `${o.name} (${a.username})` : o.name, account: a.id, user: a.username })) : [{ no: o.no, name: o.name, account: null, user: '' }];
  });
  const rest = scorers.filter((a) => !organizers.some((o) => o.no === a.voter_no));
  return [...rows, ...rest.map((a) => ({ no: null, name: a.username, account: a.id, user: a.username }))];
}
