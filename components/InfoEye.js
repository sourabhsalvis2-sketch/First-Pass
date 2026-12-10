// A small eye button. Click it to show the section's description in a box, and click again to hide it.
// Uses a native <details> element, so it needs no JavaScript.
export default function InfoEye({ children }) {
  return (
    <details className="info-eye">
      <summary aria-label="Show description" title="Show description">
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      </summary>
      <p>{children}</p>
    </details>
  );
}
