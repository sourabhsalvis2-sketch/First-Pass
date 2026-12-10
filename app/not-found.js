import Link from 'next/link';

export default function NotFound() {
  return (
    <section className="card empty">
      <h1>Page not found</h1>
      <p className="muted">The page you opened does not exist or has moved.</p>
      <div className="row section-gap" style={{ justifyContent: 'center' }}>
        <Link href="/" className="btn">Go to the league</Link>
      </div>
    </section>
  );
}
