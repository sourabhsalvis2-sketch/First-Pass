// Shown straight away when switching admin tabs, while the new tab's data loads.
export default function Loading() {
  return (
    <section className="card empty" aria-busy="true">
      <p className="muted">Loading…</p>
    </section>
  );
}
