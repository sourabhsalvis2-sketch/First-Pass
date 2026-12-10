import FootballBall from '@/components/FootballBall';

// Shown while a page is loading (any link or page change).
export default function Loading() {
  return (
    <div className="fb-loader" role="status" aria-live="polite">
      <FootballBall />
      <p>Loading…</p>
    </div>
  );
}
