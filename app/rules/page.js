import Link from 'next/link';
import { db } from '@/lib/supabase';
import { getRules } from '@/lib/rules';

export const dynamic = 'force-dynamic';

export default async function Rules() {
  const supa = db();
  // Rules are the same for every tournament. The link back goes to the live tournament, if there is one.
  const { data: list } = await supa.from('tournaments').select('id, status, created_at').neq('status', 'draft').order('created_at', { ascending: false });
  const all = list || [];
  const home = all.find((x) => x.status === 'active') || all[0];

  const rules = await getRules();

  return (
    <>
      <section className="card hero">
        <p className="eyebrow">Rules</p>
        <h1>League rules</h1>
      </section>

      {rules.rules_text ? (
        <section className="card">
          <div className="rules-text">{rules.rules_text}</div>
        </section>
      ) : (
        <section className="card empty">
          <p className="muted">No rules have been added yet.</p>
        </section>
      )}

      {home && (
        <p className="center"><Link href={`/?t=${home.id}`} className="pill">Back to the league</Link></p>
      )}
    </>
  );
}
