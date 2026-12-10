// Stand-in for a club without a logo: a small football inside the usual badge box.
export function ClubBadge() {
  return (
    <span className="ph">
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="29" fill="#ffffff" stroke="#0b3a22" strokeWidth="3" />
        <polygon points="32,20 40,26 37,36 27,36 24,26" fill="#0b3a22" />
        <path d="M32 20 L32 6 M40 26 L53 22 M37 36 L44 50 M27 36 L20 50 M24 26 L11 22" stroke="#0b3a22" strokeWidth="3" fill="none" />
      </svg>
    </span>
  );
}

// A football drawn as SVG so it looks the same on every phone.
export default function FootballBall() {
  return (
    <svg className="fb-ball" viewBox="0 0 64 64" width="64" height="64" aria-hidden="true">
      <circle cx="32" cy="32" r="29" fill="#ffffff" stroke="#0b3a22" strokeWidth="2" />
      <polygon points="32,20 40,26 37,36 27,36 24,26" fill="#0b3a22" />
      <path d="M32 20 L32 6 M40 26 L53 22 M37 36 L44 50 M27 36 L20 50 M24 26 L11 22" stroke="#0b3a22" strokeWidth="2" fill="none" />
      <path d="M32 6 L26 3 M32 6 L38 3 M53 22 L58 28 M53 22 L56 15 M44 50 L40 58 M44 50 L51 52 M20 50 L24 58 M20 50 L13 52 M11 22 L6 28 M11 22 L8 15" stroke="#0b3a22" strokeWidth="2" fill="none" />
    </svg>
  );
}
