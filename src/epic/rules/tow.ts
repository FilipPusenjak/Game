// A reactor on a sledge, behind a rover, on a rope. It is heavy, and it follows like a trailer: its runners glide forwards and hardly
// sideways, and as soon as the rope hangs loose its brake bites, so that it never runs into the rover or whips it round.
import { clamp } from '../noise';
import type { Hands } from './fire';
import { outOf, slopeAt, type Land } from './land';
import { CAR, drive, type Extra, type Rover } from './rover';

export interface Load {
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  /** where the side with its hook points */
  turn: number;
  ground: boolean;
  bump: number;
}
/** "grip" is how much it rubs while it is pulled, "brake" when the rope hangs loose, and "runs" how quickly the runners stop it from sliding sideways */
export const SLED = { r: 1.35, mass: 1.45, grip: 0.24, brake: 1.35, runs: 3.4, over: 0.75, falls: 3.71, hook: 1.75 };
export const ROPE = { long: 7.2, spring: 20, damp: 4, slips: 3.2, reach: 11.2 };
export interface Rope { on: boolean; /** 0 hangs, 1 pulls */ tight: number; stretch: number; /** seconds since it slipped off */ off: number }
export const newRope = (): Rope => ({ on: false, tight: 0, stretch: 0, off: 99 });
export const newLoad = (x: number, z: number, turn: number, l: Land): Load => ({ x, y: l.at(x, z), z, vx: 0, vy: 0, vz: 0, turn, ground: true, bump: 0 });
export const hookOf = (r: Rover) => ({ x: r.x - Math.sin(r.turn) * CAR.back, z: r.z - Math.cos(r.turn) * CAR.back });
/** May one fix the rope from here? */
export function inReach(r: Rover, c: Load) { const h = hookOf(r); return Math.hypot(c.x - h.x, c.z - h.z) < ROPE.reach && Math.abs(r.speed) < 2; }

function slide(c: Load, l: Land, dt: number, fx: number, fy: number, fz: number, loose: boolean): Load {
  const n: Load = { ...c, bump: 0 };
  n.vx += (fx / SLED.mass) * dt;
  n.vy += (fy / SLED.mass - SLED.falls) * dt;
  n.vz += (fz / SLED.mass) * dt;
  n.x = c.x + n.vx * dt;
  n.z = c.z + n.vz * dt;
  const push = (ex: number, ez: number, room: number) => {
    const out = Math.min(room, 0.25);
    n.x += ex * out; n.z += ez * out;
    const into = -(n.vx * ex + n.vz * ez);
    if (into <= 0) return;
    n.vx += ex * into * 1.1; n.vz += ez * into * 1.1;
    // It glides along whatever it meets, and loses only a little: nobody can see what it is about to hit.
    const side = n.vx * -ez + n.vz * ex < 0 ? -1 : 1;
    n.vx += -ez * side * into * 0.6; n.vz += ex * side * into * 0.6;
    if (into > 1) n.bump = clamp(into / 14);
  };
  for (const b of l.stones(n.x, n.z, 9)) {
    if (b.size < SLED.over) continue;
    const [ex, ez] = [n.x - b.x, n.z - b.z];
    const d = Math.sqrt(ex * ex + ez * ez) || 0.01;
    const room = b.size * 0.82 + SLED.r * 0.75 - d;
    if (room > 0 && n.y < b.y + b.high * 0.8) push(ex / d, ez / d, room);
  }
  for (const s of l.solids) { const [ex, ez, off] = outOf(s, n.x, n.z); if (off < SLED.r * 0.8) push(ex, ez, SLED.r * 0.8 - off); }
  const h = l.at(n.x, n.z);
  n.y = c.y + n.vy * dt;
  n.ground = n.y <= h || (c.ground && n.y - h < 0.04);
  if (n.ground) {
    n.y = h;
    const [gx, gz] = slopeAt(l, n.x, n.z, 1);
    const k = 1 / Math.sqrt(gx * gx + gz * gz + 1);
    const into = -(-gx * n.vx + n.vy - gz * n.vz) * k;
    if (into > 0) { n.vx += -gx * k * into; n.vy += k * into; n.vz += -gz * k * into; }
    if (!c.ground && into > 2) n.bump = Math.max(n.bump, clamp(into / 11));
    const v = Math.sqrt(n.vx * n.vx + n.vy * n.vy + n.vz * n.vz);
    const less = Math.min(v, (loose ? SLED.brake : SLED.grip) * Math.max(Math.min(into, SLED.falls * dt * 2), SLED.falls * k * dt) + 0.003 * v * v * dt);
    if (v > 0) { n.vx -= (n.vx / v) * less; n.vy -= (n.vy / v) * less; n.vz -= (n.vz / v) * less; }
    const [ax, az] = [Math.cos(n.turn), -Math.sin(n.turn)];
    const off = (n.vx * ax + n.vz * az) * Math.min(1, SLED.runs * dt);
    n.vx -= ax * off; n.vz -= az * off;
  }
  return n;
}

/** "fixed" says that the bands still hold the reactor: then it stands like a rock, whatever drives against it. */
export function haul(r: Rover, h: Hands, c: Load, p: Rope, l: Land, dt: number, extra: Extra = {}, fixed = false): { r: Rover; c: Load; p: Rope } {
  const rope: Rope = { ...p, tight: 0, stretch: 0, off: p.off + dt };
  let pull = { x: 0, y: 0, z: 0 };
  if (p.on) {
    const k = hookOf(r);
    const [dx, dy, dz] = [c.x - k.x, c.y - r.y, c.z - k.z];
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.01;
    const more = d - ROPE.long - SLED.hook;
    const [sx, sz] = [Math.sin(r.turn), Math.cos(r.turn)];
    const apart = ((c.vx - sx * r.speed - sz * r.slide) * dx + (c.vz - sz * r.speed + sx * r.slide) * dz + (c.vy - r.vy) * dy) / d;
    // A rope can pull, but it cannot push.
    const force = more > 0 ? clamp(ROPE.spring * more + ROPE.damp * apart, 0, 70) : 0;
    pull = { x: (force * dx) / d, y: (force * dy) / d, z: (force * dz) / d };
    rope.tight = force / 6;
    rope.stretch = clamp(more / ROPE.slips);
    if (more > ROPE.slips) { rope.on = false; rope.off = 0; }
  }
  const n = drive(r, h, l, dt, p.on ? { ...extra, gear: CAR.gear * (extra.gear ?? 1), pull, tows: true } : extra);
  const still = !p.on && c.ground && c.vx * c.vx + c.vz * c.vz < 0.0004 && Math.hypot(c.x - n.x, c.z - n.z) > 7;
  const m = still || fixed ? { ...c, bump: 0 } : slide(c, l, dt, -pull.x, -pull.y, -pull.z, !p.on || rope.tight < 0.12);
  // The two never stand in the same place.
  const along = clamp((m.x - n.x) * Math.sin(n.turn) + (m.z - n.z) * Math.cos(n.turn), -1.8, 1.8);
  const [ex, ez] = [m.x - n.x - Math.sin(n.turn) * along, m.z - n.z - Math.cos(n.turn) * along];
  const d = Math.hypot(ex, ez) || 0.01;
  const room = 1.7 + SLED.r * 0.85 - d;
  if (room > 0 && Math.abs(m.y - n.y) < 2.4) {
    const out = Math.min(room, 0.3);
    // On the rope it is the reactor that gives way. Standing alone it is as heavy as the rover, and the rover stops.
    if (p.on) { m.x += (ex / d) * out; m.z += (ez / d) * out; } else { n.x -= (ex / d) * out; n.z -= (ez / d) * out; }
    const into = ((Math.sin(n.turn) * n.speed - m.vx) * ex + (Math.cos(n.turn) * n.speed - m.vz) * ez) / d;
    if (into > 0 && !p.on) { if (!fixed) { m.vx += (ex / d) * into * 0.12; m.vz += (ez / d) * into * 0.12; } n.speed -= into * 1.15 * Math.sign(n.speed); if (into > 1) { m.bump = clamp(into / 11); n.bump = Math.max(n.bump, clamp(into / 11)); } } else if (into > 0) { m.vx += (ex / d) * into * 0.7; m.vz += (ez / d) * into * 0.7; n.speed -= into * 0.45 * Math.sign(n.speed); if (into > 1) m.bump = clamp(into / 11); }
  }
  if (rope.tight > 0.05) {
    const want = Math.atan2(pull.x, pull.z) + Math.PI - m.turn;
    m.turn += Math.atan2(Math.sin(want), Math.cos(want)) * Math.min(1, dt * Math.min(4, 0.8 + rope.tight * 1.6));
  }
  return { r: n, c: m, p: rope };
}
