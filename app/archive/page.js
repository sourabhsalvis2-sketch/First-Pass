import Link from 'next/link';
import { db } from '@/lib/supabase';
import { computeStandings } from '@/lib/standings';
import { getRules } from '@/lib/rules';
import { finalResult } from '@/lib/final';

export const dynamic = 'force-dynamic';

export default async function Archive() {
  const supa = db();
  const { data: list } = await supa
    .from('tournaments')
    .select('*')
    .eq('status', 'finished')
    .order('created_at', { ascending: false });
  const tournaments = list || [];
  const rules = await getRules();

  const rows = await Promise.all(
    tournaments.map(async (t) => {
      const teams = (await supa.from('teams').select('id, name').eq('tournament_id', t.id)).data || [];
      const matches = (await supa.from('matches').select('*').eq('tournament_id', t.id)).data || [];
      const table = computeStandings(teams, matches, rules);
      const result = finalResult(teams, matches);
      return { t, result, leader: table[0]?.team.name || null };
    })
  );

  return (
    <>
      <section className="card hero">
        <h1>Past Tournaments</h1>
      </section>

      {rows.length === 0 ? (
        <section className="card empty">
          <p className="muted">No finished tournaments yet.</p>
        </section>
      ) : (
        <div className="archive-grid">
          {rows.map(({ t, result, leader }) => (
            <Link key={t.id} href={`/?t=${t.id}`} className="card archive-card">
              <span className="eyebrow">{new Date(t.created_at).getFullYear()}</span>
              <h2>{t.name}</h2>
              <p className="archive-champ">
                🏆 {result?.winner || leader || 'Champion not decided'}
              </p>
              {result?.runnerUp && <p className="muted small">Runner-up: {result.runnerUp}</p>}
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
