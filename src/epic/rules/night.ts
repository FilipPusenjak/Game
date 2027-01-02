// The cold. What the batteries still give, who is alive, and how a reactor is started by hand.
import crew from '../data/crew.json';
import { clamp } from '../noise';

export interface Night {
  t: number;
  /** seconds until the heaters stop, and how many there were at the beginning */
  warm: number; had: number;
  /** seconds since they stopped */
  cold: number;
  /** who has frozen, in this order */
  dead: string[];
  /** Yuna Park sits beside the nose of the other ship */
  park: 'waits' | 'walks' | 'aboard' | 'home' | 'dead';
  /** seconds of air in that suit */
  air: number;
  /** how far each band is open, 0 to 1 */
  bands: number[];
  plug: 'ship' | 'hand' | 'in';
  start: Start;
}
export const COLD = { warm: 600, air: 430, first: 12, next: 26, band: 2.3 };
/** "hull" is how whole the ship is, 0 to 1, and a hard landing has cost one more battery. */
export function newNight(hull = 1, hard = false): Night {
  const warm = Math.round(COLD.warm * (0.8 + 0.2 * clamp(hull)) - (hard ? 50 : 0));
  return { t: 0, warm, had: warm, cold: 0, dead: [], park: 'waits', air: COLD.air, bands: [0, 0, 0], plug: 'ship', start: newStart() };
}
/** One moment of the night. "near" says that somebody with air stands beside Yuna Park. */
export function night(n: Night, dt: number): Night {
  const m: Night = { ...n, t: n.t + dt, warm: n.start.on ? n.warm : Math.max(0, n.warm - dt) };
  if (m.park === 'waits') { m.air = Math.max(0, n.air - dt); if (!m.air) m.park = 'dead'; }
  if (!m.warm && !n.start.on) {
    m.cold = n.cold + dt;
    const gone = m.cold < COLD.first ? 0 : 1 + Math.floor((m.cold - COLD.first) / COLD.next);
    if (gone > n.dead.length && n.dead.length < crew.cold.length) m.dead = crew.cold.slice(0, gone);
  }
  return m;
}
/** Decks that still have light, of five. */
export const decks = (n: Night) => (n.start.on ? 5 : n.warm <= 0 ? 0 : Math.min(5, 1 + Math.floor((n.warm / n.had) * 5)));
export const lost = (n: Night) => !n.start.on && n.dead.length >= crew.cold.length;
export const freed = (n: Night) => n.bands.every(b => b >= 1);

/** Starting a reactor: the rods come out slowly, the power follows later, and it wants to run away. */
export interface Start { rods: number; power: number; /** seconds inside the green part */ held: number; on: boolean; /** seconds until one may try again after it has shut itself down */ rest: number; trips: number }
export const GREEN = { from: 0.72, to: 1.0, trip: 1.18, hold: 3 };
export const newStart = (): Start => ({ rods: 0, power: 0.02, held: 0, on: false, rest: 0, trips: 0 });
export function startUp(s: Start, hand: number, dt: number): Start {
  if (s.on) return s;
  const n = { ...s };
  if (s.rest > 0) { n.rest = Math.max(0, s.rest - dt); n.rods = Math.max(0, s.rods - dt); n.power = Math.max(0.02, s.power * (1 - 1.4 * dt)); n.held = 0; return n; }
  n.rods = clamp(s.rods + clamp(hand, -1, 1) * 0.3 * dt);
  // More rods out means faster growth. Heat holds it back, a little later.
  const grow = (n.rods - 0.3) * 4.4 - s.power * 1.9;
  n.power = clamp(s.power + (s.power * grow + 0.004) * dt, 0.02, 1.4);
  n.held = n.power > GREEN.from && n.power < GREEN.to ? s.held + dt : Math.max(0, s.held - 2 * dt);
  if (n.power > GREEN.trip) { n.rest = 6; n.trips = s.trips + 1; }
  if (n.held >= GREEN.hold) n.on = true;
  return n;
}
/** A calm hand: out quickly, and back in time. */
export const steady = (s: Start) => { const wish = s.power < 0.3 ? 0.86 : 0.3 + (0.86 * 1.9) / 4.4; return clamp((wish - s.rods) * 12, -1, 1); };
