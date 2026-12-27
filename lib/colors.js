// Team colours: the goal button, the line over the squad, the goal moment, and the jersey of a team without a logo.
export const TEAM_COLORS = ['#F7BE2D', '#1F6AA5', '#1B7F4B', '#F0801E', '#6A2C91', '#0E7C86', '#B8336A', '#6B4226', '#4B5563', '#7FB539'];
const NAVY = '#14213F';

const light = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const s = parseInt(hex.slice(i, i + 2), 16) / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
// White or navy, whichever is easier to read on this colour.
export function inkOn(color) {
  const on = light(color);
  return 1.05 / (on + 0.05) >= (on + 0.05) / (light(NAVY) + 0.05) ? '#FFFFFF' : NAVY;
}

// Gives every team a colour. A colour saved for a team wins; the others get the next free one, by name.
export function withColors(teams) {
  const taken = new Set(teams.map((t) => t.color).filter(Boolean));
  const free = TEAM_COLORS.filter((c) => !taken.has(c));
  const spare = free.length ? free : TEAM_COLORS;
  let n = 0;
  const picked = new Map([...teams].sort((a, b) => a.name.localeCompare(b.name)).map((t) => [t.id, t.color || spare[n++ % spare.length]]));
  return teams.map((t) => ({ ...t, color: picked.get(t.id), ink: inkOn(picked.get(t.id)) }));
}
