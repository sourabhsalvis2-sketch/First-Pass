// Rating scale: organizers pick 5, 5.5, 6 ... 10 (half points).
export const RATING_MIN = 5;
export const RATING_MAX = 10;
export const RATING_OPTIONS = Array.from({ length: 11 }, (_, i) => 5 + i * 0.5);

// Tiers on the averaged rating. Star 9.5-10, Good 8-9, Medium 6-7.5, Weak 5-5.5.
// An average between two values falls to the lower tier's cut-off, e.g. 7.8 is Medium.
export const TIERS = [
  { name: 'Star', min: 9.5, range: '9.5 – 10' },
  { name: 'Good', min: 8, range: '8 – 9' },
  { name: 'Medium', min: 6, range: '6 – 7.5' },
  { name: 'Weak', min: 0, range: '5 – 5.5' },
];

export function tierFor(avg) {
  return TIERS.find((t) => avg >= t.min).name;
}

export function isValidRating(v) {
  return Number.isFinite(v) && v >= RATING_MIN && v <= RATING_MAX && Number.isInteger(v * 2);
}
