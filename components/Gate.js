import Link from 'next/link';
import Dots from './Dots';
import Icon from './Icon';

// The page around the sign-in and new-password forms.
export default function Gate({ title, sub, children }) {
  return (
    <div className="page gate">
      <header className="top staff gate-top">
        <Dots dark />
        <div className="in">
          <Link href="/" className="back"><Icon name="back" />All matches</Link>
          <div className="gate-id">
            <img src="/crest.webp" alt="First Pass crest" />
            <div><h1 className="title">{title}</h1><p className="sub">{sub}</p></div>
          </div>
        </div>
      </header>
      <main className="main"><div className="gate-form">{children}</div></main>
    </div>
  );
}
