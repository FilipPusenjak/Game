// A voice on an old radio. The further away one is, the more of it gets lost.

/** "clear" goes from 0 to 1. Short holes at first, and from far away only pieces of words. Spaces always arrive. */
export function crackle(text: string, clear: number, roll: () => number): string {
  let out = '';
  let hole = 0;
  for (const c of text) {
    if (hole <= 0 && roll() > 0.62 + clear * 0.4) hole = 1 + Math.floor(roll() * (1 - clear) * 7);
    out += c === ' ' || hole <= 0 ? c : '.';
    if (c !== ' ') hole--;
  }
  return out;
}
