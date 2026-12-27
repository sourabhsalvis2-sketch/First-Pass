// Shown while a public page is loading. The public pages are in this folder because of it: with this file next to
// the main layout, Next.js 14 would build the whole page anew the first time it refreshes, and the page would flicker.
export default function Loading() {
  return <div className="page"><p className="loading" role="status">Loading</p></div>;
}
