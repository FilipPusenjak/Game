// Five hens and somebody with good intentions. A hen sees what is in front of her, gets out of breath, and is not proud for long.
import { landing, type Hen, type Scare } from './hens';
import { noSteps, walkTo, type Floor, type Steps, type Walker } from './walk';

/** What a hen that is being chased has behind her. */
export interface Runner {
  flights: number;
  /** seconds until she has her breath again. Until then she sits and lets things happen */
  rests: number;
  /** how often she can still flap upwards again in the middle of a flight. She never gets this back */
  flaps: number;
}
export const newRunner = (i = 0): Runner => ({ flights: 0, rests: 0, flaps: 2 + (i % 3) });
/** Every flight costs more breath than the one before. */
export const breath = (flights: number, flaps: number) => (flaps > 0 ? 0.15 : Math.min(6, 1.2 + flights * 0.7));
/** She has just left the ground because of somebody, and still has all her breath: high over the roofs. */
export function soar(h: Hen, r: Runner) {
  if (r.flaps <= 0) return;
  h.vx *= 1.5;
  h.vz *= 1.5;
  h.vy += 1.3;
}
/** She comes down, and there somebody stands. So she flaps once more and is off over their head. She does not expect anybody to jump. */
export function dodge(h: Hen, r: Runner, me: { x: number; y: number; z: number; ground: boolean }, roll: () => number): Runner {
  if (h.what !== 'flies' || h.vy > -0.25 || r.flaps <= 0 || !me.ground) return r;
  const [dx, dz] = [h.x - me.x, h.z - me.z];
  const d = Math.sqrt(dx * dx + dz * dz);
  if (d > 4.4 || h.y - me.y > 4.2) return r;
  // Over the head if she is nearly there, otherwise to the side.
  const a = Math.atan2(h.vx, h.vz) + (d < 1.6 ? (roll() - 0.5) * 0.8 : (roll() < 0.5 ? 1 : -1) * (0.9 + roll() * 0.7));
  const fast = 4.2 + roll() * 1.2;
  h.vx = Math.sin(a) * fast;
  h.vz = Math.cos(a) * fast;
  h.vy = 3.1 + roll() * 0.8;
  h.turn = a;
  h.left = 0;
  return { ...r, flaps: r.flaps - 1 };
}

/** Does she see who comes? Not from behind. */
export const sees = (h: Hen, x: number, z: number) => Math.cos(Math.atan2(x - h.x, z - h.z) - h.turn) > -0.25;
/** How much somebody scares her. As long as she has breath, she hears everybody. After that, whoever comes from behind may be quite quick. */
export function scares(h: Hen, r: Runner, me: { x: number; z: number; speed: number }): Scare[] {
  if (r.rests > 0) return [];
  return [{ x: me.x, z: me.z, speed: r.flaps > 0 ? me.speed + 2.5 : sees(h, me.x, me.z) ? me.speed : me.speed * 0.3 }];
}
/** To be called after she has moved: has she landed just now? */
export function tires(r: Runner, was: Hen['what'], now: Hen['what'], dt: number): Runner {
  if (was === 'flies' && now !== 'flies') return { ...r, flights: r.flights + 1, rests: breath(r.flights + 1, r.flaps) };
  return r.rests > 0 ? { ...r, rests: r.rests - dt } : r;
}

/** Arms are long in a space suit: so far one reaches with the E key, and so near one cannot miss. */
export const REACH = 2.5;
const SURE = 1.35;
/** Can she be caught from here? "sure": it happens by itself. In the air everybody is generous. */
export function grasp(h: Hen, me: { x: number; y: number; z: number; ground: boolean }): 'sure' | 'yes' | null {
  if (h.what === 'held') return null;
  const flat = Math.sqrt((h.x - me.x) * (h.x - me.x) + (h.z - me.z) * (h.z - me.z));
  const up = h.y + 0.4 - (me.y + 1.5);
  if (flat > REACH || Math.abs(up) > 2.3) return null;
  return flat < (me.ground ? SURE : REACH * 0.85) && Math.abs(up) < 1.9 ? 'sure' : 'yes';
}
/** Hens flap when one jumps with them on one's head. With four of them one gets onto any roof. */
export const lift = (held: number) => Math.min(2.5, held * 0.55);

/** Somebody with patience: to where she comes down, and a jump if she passes overhead. */
export function chaser(hens: () => Hen[], ground: (x: number, z: number) => number, floor: () => Floor): (me: Walker) => Steps {
  let aim: { i: number; x: number; z: number; go: (w: Walker) => Steps } | null = null;
  return me => {
    const all = hens().map((h, i) => ({ h, i, far: Math.sqrt((h.x - me.x) * (h.x - me.x) + (h.z - me.z) * (h.z - me.z)) + Math.max(0, h.y - me.y) * 2 })).filter(q => q.h.what !== 'held').sort((a, b) => a.far - b.far);
    if (!all.length) return noSteps();
    const t = all.find(q => q.i === aim?.i && q.far < 26) ?? all[0];
    const to = t.h.what === 'flies' ? landing(t.h, ground(t.h.x, t.h.z)) : t.h;
    if (!aim || aim.i !== t.i || Math.hypot(aim.x - to.x, aim.z - to.z) > 1.2) aim = { i: t.i, x: to.x, z: to.z, go: walkTo({ x: to.x, z: to.z }, floor(), { close: 0.5, run: t.far > 6 }) };
    const s = aim.go(me);
    if (t.h.what === 'flies' && Math.hypot(t.h.x - me.x, t.h.z - me.z) < 3 && t.h.y > me.y + 1.6) s.jump = true;
    return s;
  };
}
