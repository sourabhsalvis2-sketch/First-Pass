import './globals.css';
import { Barlow, Barlow_Condensed } from 'next/font/google';

// The fonts are downloaded when the site is built and served from the site itself.
const text = Barlow({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-text', display: 'swap' });
const head = Barlow_Condensed({ subsets: ['latin'], weight: ['600', '700'], variable: '--font-head', display: 'swap' });
const score = Barlow_Condensed({ subsets: ['latin'], weight: ['700', '800'], style: 'italic', variable: '--font-score', display: 'swap' });

export const metadata = {
  title: { default: 'First Pass Football', template: '%s · First Pass Football' },
  description: 'Live scores, matches, the table and top scorers of the First Pass Football Pooling Group tournament.',
  icons: { icon: '/icon.jpg' },
  // Stops phone browsers from turning numbers (like "2026" in a tournament name) into links.
  formatDetection: { telephone: false, date: false, address: false, email: false },
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'First Pass', statusBarStyle: 'default' },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#D0281C',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${text.variable} ${head.variable} ${score.variable}`}>
      <body>{children}</body>
    </html>
  );
}
