// Which goals this phone or computer has already celebrated, so each goal moment plays once.
const KEY = 'fp-cheered';

export function hasCheered(goal) {
  try {
    return (JSON.parse(localStorage.getItem(KEY)) || []).includes(goal);
  } catch {
    return false;
  }
}
export function rememberCheer(goal) {
  try {
    const all = JSON.parse(localStorage.getItem(KEY)) || [];
    localStorage.setItem(KEY, JSON.stringify([...all.filter((x) => x !== goal), goal].slice(-40)));
  } catch {
    // Private windows can refuse storage. The goal moment may then play again after a reload.
  }
}
export const wantsCalm = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
