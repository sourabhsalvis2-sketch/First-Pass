import Link from 'next/link';
import Icon from '@/components/Icon';
import TeamLogo from '@/components/TeamLogo';
import { BottomNav, PastRow, Top } from '@/components/ui';
import { pastTournaments } from '@/lib/past';
import { getRules } from '@/lib/rules';
import { pointsLine } from '@/lib/standings';
import { pickTournament } from '@/lib/tournament';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Rules and past tournaments' };

export default async function MorePage({ searchParams }) {
  const [{ t, isDefault }, rules, past] = await Promise.all([pickTournament(searchParams?.t), getRules(), pastTournaments()]);
  const last = past.find((p) => p.result);
  return (
    <div className="page">
      <Top name={t?.name} on="/more" tid={t && !isDefault ? t.id : null} title="More" titleDesk="Rules and past tournaments" />
      <main className="main">
        <div className="cols stack wide" style={{ '--gap': '72px' }}>
          <div className="stack wide">
            <section className="stack tight" id="rules">
              <h2 className="h2">Rules</h2>
              {rules.rules_text && <p className="p pre">{rules.rules_text}</p>}
              <p className="p">{pointsLine(rules)}</p>
            </section>
            {last && (
              <section className="only-phone">
                <h2 className="h2" style={{ paddingBottom: 6 }}>Past tournaments</h2>
                <Link href="/archive" className="item ruled"><TeamLogo team={last.result.winner} size={48} /><span><strong>{last.result.winner.name} won {last.t.name}</strong><small>See every past winner</small></span><Icon name="go" size={20} /></Link>
              </section>
            )}
            <section className="stack">
              <h2 className="h2">Scorers and organizers</h2>
              <Link href="/admin" className="btn navy desk-fit">Sign in</Link>
            </section>
          </div>
          <section className="only-desk w15">
            <h2 className="h2">Past tournaments</h2>
            {past.length === 0 && <p className="quiet">No finished tournaments yet.</p>}
            {past.map((p) => <PastRow key={p.t.id} {...p} />)}
          </section>
        </div>
      </main>
      <BottomNav on="/more" tid={t && !isDefault ? t.id : null} />
    </div>
  );
}
