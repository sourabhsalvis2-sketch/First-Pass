// Goals that are on this phone but not yet on the site. They are written to the phone the moment the scorer
// saves them and only leave it when the site has answered, so no signal, a closed page or an ended sign-in
// can't lose one. Each goal has its own key, so sending it twice still counts it once.
const PREFIX = 'fp-unsent-';

export function readUnsent(match) {
  try {
    const list = JSON.parse(localStorage.getItem(PREFIX + match));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}
export function writeUnsent(match, list) {
  try {
    if (list.length) localStorage.setItem(PREFIX + match, JSON.stringify(list));
    else localStorage.removeItem(PREFIX + match);
    return true;
  } catch {
    return false;
  }
}
export function unsentMatches() {
  try {
    return Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)).map((k) => k.slice(PREFIX.length)).filter((id) => readUnsent(id).length);
  } catch {
    return [];
  }
}

// Sends one step of the scoring. `off` says why nothing came back: no signal, signed out, or a problem at the site.
export async function post(match, action, data) {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 15000);
  try {
    const res = await fetch('/admin/score', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ match, action, data }), signal: stop.signal });
    if (res.status === 401) return { off: 'signed-out' };
    if (res.status >= 500) return { off: 'trouble' };
    return await res.json();
  } catch {
    return { off: 'offline' };
  } finally {
    clearTimeout(timer);
  }
}

// What the site needs to know about a goal. The time goes along as "how long ago", so a wrong clock on the phone does no harm.
export const goalData = (g) => ({ key: g.key, team: g.team, player: g.player, assist: g.assist || '', own: Boolean(g.own), ago: Math.max(0, Date.now() - g.at) });

// A new key for a goal.
export function newKey() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 15) | 64;
  b[8] = (b[8] & 63) | 128;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
