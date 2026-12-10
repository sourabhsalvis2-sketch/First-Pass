import './globals.css';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { logout } from './admin/actions';
import PasswordDialog from '@/components/PasswordDialog';
import MenuAutoClose from '@/components/MenuAutoClose';
import BusyLoader from '@/components/BusyLoader';

export const metadata = {
  title: 'First Pass Football Pooling Group',
  description: 'Fixtures, standings, scores, top scorers and rules for the First Pass Football Pooling Group Tournament.',
  icons: { icon: '/icon.jpg' },
  // Stops phone browsers from turning numbers (like "2026" in a tournament name) into links.
  formatDetection: { telephone: false, date: false, address: false, email: false },
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'First Pass', statusBarStyle: 'black-translucent' },
};

// Phone settings: full width, and content runs under the notch (used with safe-area padding in CSS).
export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#0b3a22',
};

export default function RootLayout({ children }) {
  // Community logo: uses COMMUNITY_LOGO_URL if set, otherwise the bundled logo in /public.
  const logo = process.env.COMMUNITY_LOGO_URL || '/community-logo.jpg';
  const signedIn = Boolean(cookies().get('adm'));

  return (
    <html lang="en">
      <body>
        <MenuAutoClose />
        <BusyLoader />
        <header className="topbar">
          <div className="topbar-inner">
            <Link href="/" className="brand">
              {logo ? <img src={logo} alt="Community logo" /> : <span className="logo-ph">FP</span>}
              <span className="brand-text">
                <strong>First Pass Football</strong>
                <small>Pooling Group Tournament</small>
              </span>
            </Link>

            {signedIn ? (
              <details className="menu">
                <summary className="avatar" aria-label="Admin menu">A</summary>
                <div className="menu-panel">
                  <div className="menu-head">
                    <strong>Signed in</strong>
                    <small>Admin or scorer</small>
                  </div>
                  <Link href="/admin">Dashboard</Link>
                  <Link href="/">Home page</Link>
                  <Link href="/rules">Rules</Link>
                  <Link href="/archive">Past Tournaments</Link>
                  <PasswordDialog />
                  <form action={logout}>
                    <button className="menu-item danger">Log out</button>
                  </form>
                </div>
              </details>
            ) : (
              <details className="menu">
                <summary className="menu-btn" aria-label="Menu"><span className="menu-bars" aria-hidden="true" /></summary>
                <div className="menu-panel">
                  <Link href="/">Home page</Link>
                  <Link href="/rules">Rules</Link>
                  <Link href="/archive">Past Tournaments</Link>
                  <Link href="/admin/login">Admin login</Link>
                </div>
              </details>
            )}
          </div>
        </header>
        <main className="wrap">{children}</main>
      </body>
    </html>
  );
}
