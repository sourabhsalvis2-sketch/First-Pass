'use client';

// Shown when a page or action fails, instead of a blank or technical screen.
export default function Error({ error, reset }) {
  return (
    <section className="card empty">
      <h1>Something went wrong</h1>
      <p className="muted">
        That did not work. Nothing was lost. Try again, and if it keeps happening, tell the organizer.
      </p>
      {process.env.NODE_ENV !== 'production' && error?.message && (
        <pre className="error section-gap">{error.message}</pre>
      )}
      <div className="row section-gap" style={{ justifyContent: 'center' }}>
        <button className="btn" onClick={() => reset()}>Try again</button>
      </div>
    </section>
  );
}
