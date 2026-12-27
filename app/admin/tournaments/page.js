import Link from 'next/link';
import Icon from '@/components/Icon';
import NewTournament from '@/components/NewTournament';
import { StaffNav, StaffTop } from '@/components/Staff';
import TeamLogo from '@/components/TeamLogo';
import { staffPage } from '@/lib/admin';
import { tournamentOverview } from '@/lib/overview';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Tournaments' };

// Every tournament. For the admin each one opens its tournament page, for a scorer its scores.
export default async function TournamentsPage({ searchParams }) {
  const { isMaster, rates, t, all } = await staffPage(searchParams);
  const list = await tournamentOverview(all);
  const who = { isMaster, rates, tname: t?.name };
  const to = (x) => `${isMaster ? '/admin/tournament' : '/admin'}?t=${x.t.id}`;
  const group = (g) => list.filter((x) => x.group === g);
  const on = isMaster ? '/admin/tournament' : '/admin';
  return (
    <div className="page">
      <StaffTop who={who} on={on} title="Tournaments" back={t ? [on, isMaster ? t.name : 'Scores'] : ['/admin', 'Scores']} />
      <main className="main narrow">
        {group('on').length > 0 && (
          <section>
            <h2 className="h2">Being played</h2>
            {group('on').map((x) => (
              <Link key={x.t.id} href={to(x)} prefetch={false} className="on-card"><div><b>{x.t.name}</b><span>{x.line}</span></div><Icon name="go" size={20} /></Link>
            ))}
          </section>
        )}
        {[['draft', 'Not on the site yet'], ['over', 'Finished']].map(([g, title]) => group(g).length > 0 && (
          <section key={g}>
            <h2 className="h2">{title}</h2>
            {group(g).map((x) => (
              <Link key={x.t.id} href={to(x)} prefetch={false} className="item">{x.winner && <TeamLogo team={x.winner} size={40} />}<span><strong>{x.t.name}</strong><small>{x.line}</small></span><Icon name="go" size={20} /></Link>
            ))}
          </section>
        ))}
        {list.length === 0 && <p className="p">No tournaments yet. Make the first one, then add its teams.</p>}
        {isMaster && <NewTournament className="btn navy desk-fit" />}
      </main>
      <StaffNav who={who} on={on} />
    </div>
  );
}
