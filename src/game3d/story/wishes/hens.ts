// Ben told Earth that they were seeds.
import * as THREE from 'three';
import type { Line, Scene } from '../../flow';
import { Chasing } from '../../modes/chasing';
import { Film } from '../../modes/mode';
import type { Play } from '../../play';
import { PLACES } from '../../rules/land';
import type { Yard } from '../../rules/hens';
import { middle } from '../../rules/town';
import { smooth } from '../../rules/noise';
import { BONE } from '../../scene/doll';
import { Flock } from '../../scene/hens';
import { COLOURS, glue, paint, put } from '../../scene/models';
import { makeCargo } from '../../scene/parcel';
import { ball, box, can } from '../../scene/shapes';
import { V } from '../../world';
import { lines, words } from '../words';
import type { Wish } from './index';
import { leave } from './left';
import { goalOf, home, ride, say } from './ride';
import { sign } from './sign';
import { cluck, plop } from './sounds';

const FAR = { x: PLACES.present.x, z: PLACES.present.z };
/** Between the pot and the first houses: room to run, and roofs to sit on. */
const YARD = { x: -42, z: 14, r: 27 };
/** Where they live afterwards. */
const COOP = { x: -66, z: -14 };
const thrown = (p: Play) => p.game?.choices.thrown === 'hens';
const mine = words.wishes.hens as unknown as { beginOut: Line[]; state: string; coop: string };

/** Their land: the box as a palace, a flag made of a napkin, and a fence of spoons. */
let nation: THREE.Group | null = null;
function state(p: Play) {
  sign(p, mine.state, FAR.x + 7.5, FAR.z - 3, 1.9);
  if (nation) return leave(p, { model: nation, solid: 4 });
  const g = new THREE.Group();
  const cargo = makeCargo('hens', true);
  cargo.rotation.set(0, 0.5, 0.1);
  g.add(cargo);
  put(g, can(0.035, 0.045, 3.2, 8), paint('#a5693f', { rough: 0.9 }), { x: 2.2, y: 1.6, z: 0.6 });
  const cloth = new THREE.PlaneGeometry(1.25, 0.8, 8, 4);
  const q = cloth.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < q.count; i++) q.setZ(i, Math.sin(q.getX(i) * 4.2) * 0.1);
  cloth.computeVertexNormals();
  put(g, cloth, new THREE.MeshStandardMaterial({ color: COLOURS.cream, roughness: 0.9, side: THREE.DoubleSide }), { x: 2.84, y: 2.7, z: 0.6 });
  for (const z of [0.53, 0.67]) put(g, ball(0.17, 12), paint('#ffc23a', { rough: 0.5 }), { x: 2.84, y: 2.7, z, s: [1, 1.25, 0.3] });
  for (let i = 0; i < 15; i++) {
    const a = 0.5 + (i / 15) * 5.6;
    put(g, can(0.03, 0.03, 0.55, 6), paint(COLOURS.steel, { metal: 0.5, rough: 0.35 }), { x: Math.sin(a) * 5, z: Math.cos(a) * 5, y: p.world.land.at(FAR.x + Math.sin(a) * 5, FAR.z + Math.cos(a) * 5) - p.world.land.at(FAR.x, FAR.z) + 0.25 });
    put(g, ball(0.11, 10), paint(COLOURS.steel, { metal: 0.5, rough: 0.35 }), { x: Math.sin(a) * 5, z: Math.cos(a) * 5, y: p.world.land.at(FAR.x + Math.sin(a) * 5, FAR.z + Math.cos(a) * 5) - p.world.land.at(FAR.x, FAR.z) + 0.56, s: [1, 1.5, 0.4], ry: a });
  }
  glue(g);
  g.position.set(FAR.x, p.world.land.at(FAR.x, FAR.z), FAR.z);
  nation = g;
  return leave(p, { model: g, solid: 4 });
}

function* hunt(p: Play): Scene<boolean> {
  const w = p.world;
  const hour = w.stage.hour;
  const out = thrown(p);
  const undo: (() => void)[] = [];
  if (out) {
    const went = yield* ride(p, { goal: goalOf('hens', 'go'), to: { ...FAR, r: 20, name: 'the box' } });
    if (!went) { yield* home(p, hour, () => undo.forEach(f => f())); return false; }
    // First of all, the border. It is guarded.
    const y = w.land.at(FAR.x, FAR.z);
    const top = (x: number, z: number) => (Math.hypot(x - FAR.x, z - FAR.z) < 1.3 ? y + 2.05 : w.land.at(x, z) + 0.34);
    const guards = new Flock({ x: FAR.x, z: FAR.z, r: 9, at: top }, 5, 12, true);
    guards.size = 1.25;
    const go = leave(p, { model: guards.group, move: (dt, time) => {
      guards.hens.forEach((h, i) => {
        const [x, z] = [[0, 0], [3.6, 1.1], [3.9, 2.4], [3.7, 3.6], [4.6, -0.6]][i];
        Object.assign(h, { x: FAR.x + x, z: FAR.z + z, y: 0, turn: Math.atan2(13 - x, -2 - z), left: 5, alarm: 0.5, what: i === 3 && time % 3 < 1.1 ? 'pecks' : 'stands' });
      });
      guards.move(dt, time);
    } });
    p.enter(new Film(p, (shot, t) => {
      const k = smooth(0, 3.6, t);
      shot.eye = V(FAR.x + 14 - k * 1.6, y + 1.5 + k * 0.5, FAR.z - 2.2 + k * 0.5);
      shot.aim = V(FAR.x + 4, y + 1.4, FAR.z - 0.9);
      shot.wide = 40; shot.model = 0.5; shot.shadows = 18; shot.speed = t < 0.1 ? 4000 : 3;
    }));
    p.cutTo();
    yield 0.8;
    cluck(0.8);
    yield 2.8;
    go();
  }
  const chase = new Chasing(p, {
    goal: goalOf('hens', 'catch'), last: goalOf('hens', 'last'), says: words.labels.hen, count: 5,
    yard: out ? { x: FAR.x, z: FAR.z, r: 24 } : YARD,
    from: out ? { x: FAR.x + 15, z: FAR.z + 5 } : { x: -62, z: 24 },
    hats: () => [...w.people.values()].filter(s => s.model.visible && !s.walking),
    tells: what => say(p, 'hens', what, 4.2),
  });
  p.leave = 'Not now';
  const how: string = yield* p.play(chase);
  p.leave = null;
  if (how === 'left') { yield* home(p, hour, () => undo.forEach(f => f())); return false; }
  yield 2.2;

  // One of them has laid an egg, and not everybody is pleased about the place.
  yield* p.dark();
  undo.forEach(f => f());
  w.hour(hour < 12 ? hour + 1.5 : hour);
  const b = w.person('biscuit');
  // Where there is room for a portrait.
  const at = w.stands.some(s => Math.hypot(middle(s).x + 61, middle(s).z - 10) < 11) ? V(-72, 0, 5) : V(-61, 0, 10);
  at.y = w.land.at(at.x, at.z);
  b.model.visible = true;
  b.free = false;
  b.put(at.x, at.z, -0.5);
  b.holds = null;
  const ben = w.person('ben');
  const beside = V(-1.9, 0, -0.9).applyAxisAngle(V(0, 1, 0), -0.5).add(at);
  ben.put(beside.x, beside.z, -0.3);
  ben.free = false;
  w.pilot.visible = false;
  w.passengers.biscuit.visible = true;
  w.r = { ...w.r, x: at.x + 16, z: at.z + 24, y: w.land.at(at.x + 16, at.z + 24), speed: 0 };
  const egg = new THREE.Mesh(ball(0.19, 20), paint('#fff6e6', { rough: 0.45 }));
  egg.castShadow = true;
  const flock = new Flock(roost(p, at.x + 1.7, at.z + 1.6, 1.7), 5, 8, true);
  flock.size = 1.3;
  const t0 = w.time;
  undo.length = 0;
  // It lies on Biscuit's head, and goes wherever the head goes.
  let laid = false;
  undo.push(leave(p, { model: egg, move: (_, time) => {
    const t = time - t0 - 1.1;
    if (t > 0 && !laid) { laid = true; plop(); }
    b.model.updateMatrixWorld();
    egg.position.set(0, 0.55, 0).applyMatrix4(b.doll.bones[BONE.head]).applyMatrix4(b.model.matrixWorld);
    egg.rotation.z = Math.sin(t * 5) * 0.16 * Math.max(0, 1 - t / 4);
    const k = smooth(0, 0.16, t) * (1 + 0.25 * Math.sin(Math.min(1, Math.max(0, t) / 0.5) * Math.PI));
    egg.scale.set(k, 1.28 * k, k);
  } }), leave(p, { model: flock.group, move: (dt, time) => flock.move(dt, time) }));
  const q = (x: number, y: number, z: number) => V(x, y, z).applyAxisAngle(V(0, 1, 0), -0.5).add(at);
  p.enter(new Film(p, (shot, t) => {
    shot.eye = q(-0.9 + t * 0.03, 2.05, 5.4 - t * 0.09);
    shot.aim = q(0.5, 1.25, 0);
    shot.wide = 38; shot.model = 0.6; shot.shadows = 14; shot.speed = 2;
  }));
  p.light();
  yield 0.9;
  cluck(1);
  yield 0.8;
  yield* p.say(lines(p, words.wishes.hens.end));
  yield 0.5;
  yield* home(p, hour < 12 ? hour + 1.5 : hour, () => { undo.forEach(f => f()); ben.free = b.free = true; }, 'hens');
  return true;
}

const roost = (p: Play, x: number, z: number, r: number): Yard => ({ x, z, r, at: p.world.land.at });

/** Five hens, a box with straw, and a sign. Whoever comes near gets looked at. */
function stays(p: Play) {
  const w = p.world;
  const g = new THREE.Group();
  const wood = paint('#a5693f', { rough: 0.85 });
  const at = { x: COOP.x - 2.6, z: COOP.z - 1.6 };
  put(g, box(1.7, 1.1, 1.3, 0.06), paint('#e9b04a', { rough: 0.8 }), { y: 1.15 });
  for (const [x, z] of [[-0.7, -0.5], [0.7, -0.5], [-0.7, 0.5], [0.7, 0.5]]) put(g, can(0.06, 0.06, 0.65, 8), wood, { x, z, y: 0.32 });
  for (const s of [-1, 1]) put(g, box(1.95, 0.09, 1, 0.03), paint(COLOURS.orange), { y: 1.92, z: s * 0.4, rx: s * 0.62 });
  put(g, can(0.26, 0.26, 0.05, 16), paint('#3a2b38'), { y: 1.15, z: 0.65, rx: Math.PI / 2 });
  put(g, box(0.34, 0.06, 1.5, 0.02), wood, { y: 0.52, z: 1.2, rx: 0.68 });
  glue(g);
  g.position.set(at.x, w.land.at(at.x, at.z), at.z);
  g.rotation.y = 0.8;
  leave(p, { model: g, solid: 2 });
  sign(p, mine.coop, COOP.x + 2.5, COOP.z + 5.4, 0.9);
  const flock = new Flock(roost(p, COOP.x, COOP.z, 6), 5, 8, true);
  flock.size = 1.3;
  flock.onFlutter = h => { if (w.pilot.visible && Math.hypot(h.x - w.me.x, h.z - w.me.z) < 14) cluck(0.8); };
  leave(p, { model: flock.group, move: (dt, time) => flock.move(dt, time, w.pilot.visible ? [{ x: w.me.x, z: w.me.z, speed: Math.hypot(w.me.vx, w.me.vz) }] : []) });
}

export const wish: Wish = {
  go: hunt,
  // On the day they come, they come with the ship.
  off: p => p.game!.day === 5 && !p.game!.did,
  told: p => (thrown(p) ? { begin: mine.beginOut } : null),
  // Their country stays where it is, also when nobody is at home.
  always: p => { if (thrown(p) && (p.game!.day > 5 || p.game!.did)) state(p); },
  stays,
};
