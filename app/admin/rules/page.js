import RulesForm from '@/components/RulesForm';
import { StaffNav, StaffTop } from '@/components/Staff';
import { staffPage } from '@/lib/admin';
import { getRules } from '@/lib/rules';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Rules and points' };

export default async function RulesPage({ searchParams }) {
  const { isMaster, rates, t } = await staffPage(searchParams, { master: true });
  const who = { isMaster, rates, tname: t?.name };
  return (
    <div className="page">
      <StaffTop who={who} on="/admin/settings" back={['/admin/settings', 'Settings']} title="Rules and points" />
      <main className="main"><div className="narrow"><RulesForm rules={await getRules()} /></div></main>
      <StaffNav who={who} on="/admin/settings" />
    </div>
  );
}
