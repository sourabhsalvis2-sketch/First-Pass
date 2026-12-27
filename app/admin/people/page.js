import PeopleList from '@/components/PeopleList';
import { StaffNav, StaffTop } from '@/components/Staff';
import { staffPage } from '@/lib/admin';
import { loadPeople, peopleRows } from '@/lib/people';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Scorers and organizers' };

export default async function PeoplePage({ searchParams }) {
  const { isMaster, rates, t } = await staffPage(searchParams, { master: true });
  const people = await loadPeople();
  const who = { isMaster, rates, tname: t?.name };
  return (
    <div className="page">
      <StaffTop who={who} on="/admin/settings" back={['/admin/settings', 'Settings']} title="Scorers and organizers" />
      <main className="main">
        <div className="narrow stack wide">
          <PeopleList people={peopleRows(people)} organizers={people.organizers} first />
          <p className="quiet">Scorers add scores, set the date and place of a match, give their own ratings and change their password. They can&apos;t change teams or the rules.</p>
        </div>
      </main>
      <StaffNav who={who} on="/admin/settings" />
    </div>
  );
}
