import Gate from '@/components/Gate';
import SignInForm from './SignInForm';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Sign in' };

export default function LoginPage({ searchParams }) {
  return (
    <Gate title="Sign in" sub="For scorers and organizers">
      {searchParams?.recovered && <p className="box say" role="status">Your new password is saved. Sign in with it.</p>}
      {searchParams?.out && <p className="box say" role="status">You&apos;re signed out.</p>}
      <SignInForm next={String(searchParams?.next || '')} />
      <p className="quiet">Only scorers and organizers sign in. Everyone can see the scores without an account.</p>
    </Gate>
  );
}
