import Link from 'next/link';
import AccountButtons from '@/components/AccountButtons';
import Icon from '@/components/Icon';
import PeopleList from '@/components/PeopleList';
import RulesForm from '@/components/RulesForm';
import { StaffNav, StaffTop } from '@/components/Staff';
import { staffPage } from '@/lib/admin';
import { loadPeople, peopleRows } from '@/lib/people';
import { getRules } from '@/lib/rules';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Settings' };

export default async function SettingsPage({ searchParams }) {
  const { acc, isMaster, rates, t } = await staffPage(searchParams);
  const [people, rules] = await Promise.all([loadPeople(), getRules()]);
  const rows = peopleRows(people);
  const who = { isMaster, rates, tname: t?.name };
  const can = rows.filter((x) => x.account).length;
  const files = [t && ['standings', 'Table', 'Points and goal difference'], t && ['fixtures', 'Matches', 'Dates, venues and scores'], isMaster && ['players', 'Players', 'Ratings and levels']].filter(Boolean);
  const downloads = files.length > 0 && (
    <section>
      <h2 className="h2">Spreadsheets</h2>
      {files.map(([kind, name, line]) => (
        <div key={kind} className="person"><div><strong>{name}</strong><small>{line}</small></div><a className="link" href={`/admin/export?kind=${kind}${t ? `&t=${t.id}` : ''}`} download>Download<span className="sr"> {name}</span></a></div>
      ))}
    </section>
  );
  return (
    <div className="page">
      <StaffTop who={who} on="/admin/settings" title="Settings" sub={isMaster ? 'Signed in as the main admin' : `Signed in as ${people.nameById.get(acc.id) || acc.username}`} aside={<Link href="/" className="aside">Public site</Link>} right={<AccountButtons />} />
      <main className="main">
        {isMaster ? (
          <div className="cols stack wide" style={{ '--gap': '72px' }}>
            <div className="only-desk"><RulesForm rules={rules} /></div>
            <div className="stack wide">
              <section className="only-desk"><h2 className="h2">Scorers and organizers</h2><PeopleList people={rows} organizers={people.organizers} /></section>
              <section className="only-phone">
                <Link href="/admin/rules" className="item"><span><strong>Rules and points</strong><small>Win {rules.points_win}, draw {rules.points_draw}, loss {rules.points_loss}</small></span><Icon name="go" size={20} /></Link>
                <Link href="/admin/people" className="item"><span><strong>Scorers and organizers</strong><small>{rows.length === 1 ? '1 person' : `${rows.length} people`}, {can} can sign in</small></span><Icon name="go" size={20} /></Link>
              </section>
              {downloads}
            </div>
          </div>
        ) : <div className="narrow">{downloads}</div>}
        <section className="only-phone stack close"><h2 className="h2">Your account</h2><AccountButtons /></section>
      </main>
      <StaffNav who={who} on="/admin/settings" />
    </div>
  );
}
