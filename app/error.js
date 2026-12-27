'use client';

// Shown when a page can't be loaded. Saving never ends up here: every save says on its own screen what went wrong.
export default function Error({ error, reset }) {
  return (
    <div className="page">
      <header className="top"><div className="in"><div className="title-row"><h1 className="title huge">This didn&apos;t load</h1><p className="sub large">The site couldn&apos;t reach its data just now.</p></div></div></header>
      <main className="main">
        <div className="stack narrow">
          {process.env.NODE_ENV !== 'production' && error?.message && <p className="alert">{error.message}</p>}
          <button type="button" className="btn" onClick={() => reset()}>Try again</button>
          <a className="btn line" href="/">See the matches</a>
        </div>
      </main>
    </div>
  );
}
