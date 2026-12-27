import Link from 'next/link';
import Gate from '@/components/Gate';
import RecoverForm from './RecoverForm';

export const metadata = { title: 'New password' };

export default function RecoverPage() {
  return (
    <Gate title="New password" sub="For the main admin">
      <div className="box"><p className="p"><strong>Are you a scorer?</strong> Ask the main admin to give you a new password. You don&apos;t need this page.</p></div>
      <RecoverForm />
      <Link href="/admin/login" className="link center">Back to sign in</Link>
    </Gate>
  );
}
