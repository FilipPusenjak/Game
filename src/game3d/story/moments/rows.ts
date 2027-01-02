// Biscuit's stones. They stand in rows, and one of them does not.
import * as THREE from 'three';
import type { Scene } from '../../flow';
import { glint } from '../../leakSound';
import { Film } from '../../modes/mode';
import { Walking } from '../../modes/walking';
import type { Play } from '../../play';
import { luck, mix, smooth } from '../../rules/noise';
import { around, walkTo, type Floor } from '../../rules/walk';
import { paint } from '../../scene/models';
import { ball } from '../../scene/shapes';
import { V } from '../../world';
import { goal, scene, words } from '../words';

const ACROSS = 7;
const DEEP = 5;
const GAP = 0.82;
/** The one. */
const ODD = { i: 4, j: 1 };

/** A flat empty place for them near the pilot, where the low sun reaches it. */
function emptyPlace(p: Play, floor: Floor, sand: (x: number, z: number) => boolean) {
  const { me, land } = p.world;
  const others = [...p.world.people.values()].filter(s => s.model.visible && s.id !== 'biscuit');
  let best = { x: me.x, z: me.z + 14 };
  let least = Infinity;
  for (let r = 11; r < 46; r += 2.5) for (let a = 0; a < 6.28; a += 0.35) {
    const [x, z] = [me.x + Math.sin(a) * r, me.z + Math.cos(a) * r];
    if (around(floor, x, z, 5).length || sand(x, z) || others.some(s => Math.hypot(s.x - x, s.z - z) < 5)) continue;
    const ys = [0, 1.57, 3.14, 4.71].map(b => land.at(x + Math.sin(b) * 3.5, z + Math.cos(b) * 3.5));
    const cost = r + (Math.max(...ys) - Math.min(...ys)) * 30;
    if (cost < least) { least = cost; best = { x, z }; }
  }
  return best;
}

export function* biscuitsRows(p: Play, floor: Floor, sand: (x: number, z: number) => boolean, sun: { x: number; z: number }): Scene {
  const w = p.world;
  const robot = w.person('biscuit');
  const c = emptyPlace(p, floor, sand);
  // The rows lie across the light, so that every stone has a long shadow beside it.
  const turn = Math.atan2(sun.x, sun.z) + 0.95;
  const at = (i: number, j: number) => {
    const [a, b] = [(i - (ACROSS - 1) / 2) * GAP, (j - (DEEP - 1) / 2) * GAP];
    return { x: c.x + Math.cos(turn) * a + Math.sin(turn) * b, z: c.z - Math.sin(turn) * a + Math.cos(turn) * b };
  };
  const roll = luck(206);
  const sizes = Array.from({ length: ACROSS * DEEP }, () => 0.17 + roll() * 0.035);
  const stones = new THREE.InstancedMesh(ball(1, 14), paint('#8d4a38', { rough: 0.7 }), ACROSS * DEEP);
  stones.castShadow = stones.receiveShadow = true;
  const m = new THREE.Matrix4();
  const shape = (n: number, x: number, z: number, up = 0) => {
    const s = sizes[n];
    m.makeRotationY(n * 1.7).scale(V(s * 1.15, s * 0.78, s)).setPosition(x, w.land.at(x, z) + s * 0.55 + up, z);
    stones.setMatrixAt(n, m);
    stones.instanceMatrix.needsUpdate = true;
  };
  for (let j = 0; j < DEEP; j++) for (let i = 0; i < ACROSS; i++) { const q = at(i, j); shape(j * ACROSS + i, q.x, q.z); }
  const home = at(ODD.i, ODD.j);
  // Away from its place by no more than a hand.
  const off = at(ODD.i + 0.42, ODD.j - 0.36);
  const odd = ODD.j * ACROSS + ODD.i;
  shape(odd, off.x, off.z);
  w.scene.add(stones);
  let stop = () => {};
  const remove = () => { stop(); stones.removeFromParent(); stones.dispose(); w.tidy.delete(remove); };
  w.tidy.add(remove);

  const stand = at(ODD.i + 1.9, -1.9);
  robot.put(stand.x, stand.z);
  robot.free = false;
  robot.face(c.x, c.z);

  // ---------- somebody is standing very still ----------

  const auto = walkTo(stand, floor, { close: 1.7 });
  const walking: Walking = new Walking(p, {
    floor, goal: goal(p, 'stones'), noBuild: true, noRover: true, from: { x: w.me.x, z: w.me.z, turn: w.me.turn, glide: true },
    things: () => [{ id: 'biscuit', x: stand.x, z: stand.z, r: 3.4, says: 'Talk to Biscuit', lamp: 'orange', high: 3.2 }],
    pilot: me => { if (Math.hypot(me.x - stand.x, me.z - stand.z) < 3) p.nudge('biscuit'); return auto(me); },
  });
  yield* p.play(walking);

  // ---------- all of them. One. ----------

  // Both stand at the far end and look at them.
  const beside = at(ODD.i - 0.3, -2.1);
  w.me = { ...w.me, ...beside, y: w.land.at(beside.x, beside.z), vx: 0, vy: 0, vz: 0, ground: true, turn: Math.atan2(c.x - beside.x, c.z - beside.z) };
  w.pilot.jumpCut();
  let close = 0;
  let t0 = 0;
  p.enter(new Film(p, (shot, t) => {
    // First all of them, in good order, and then very near the one.
    const k = close ? smooth(0, 1.1, t - t0) : 0;
    const a = turn + 0.3;
    const wide = V(c.x + Math.sin(a) * 8.2, w.land.at(c.x, c.z) + 3.1, c.z + Math.cos(a) * 8.2);
    // From above and along the rows, or nobody would believe it.
    const near = V(off.x + Math.sin(turn) * 1.7, w.land.at(off.x, off.z) + 4, off.z + Math.cos(turn) * 1.7);
    shot.eye = wide.lerp(near, k);
    shot.aim = V(mix(mix(c.x, stand.x, 0.3), off.x, k), w.land.at(c.x, c.z) + mix(0.35, 0.02, k), mix(mix(c.z, stand.z, 0.3), off.z, k));
    shot.wide = mix(40, 36, k);
    shot.model = mix(0.5, 0.8, k);
    shot.shadows = 16;
    shot.speed = 9;
  }, t => { t0 ||= close ? t : 0; }));
  p.cutTo();
  robot.face(off.x, off.z);
  const told = scene(p, 'stones');
  yield 0.5;
  yield* p.say(told.slice(0, 2));
  close = 1;
  yield 1.25;
  yield* p.say(told.slice(2));

  // ---------- and back ----------

  const back = walkTo(off, floor, { close: 1 });
  const again: Walking = new Walking(p, {
    floor, goal: goal(p, 'stones'), noBuild: true, noRover: true, talk: false, from: { x: w.me.x, z: w.me.z, turn: w.me.turn },
    things: () => [{ id: 'stone', x: off.x, z: off.z, r: 2.3, says: words.labels.stone, lamp: 'orange', high: 1.1 }],
    pilot: me => { if (Math.hypot(me.x - off.x, me.z - off.z) < 1.8) p.nudge('stone'); return back(me); },
    // Nobody has to. After a while Biscuit does it.
    more: () => { if (again.t > 45) p.nudge('stone'); },
  });
  again.pilot = walking.pilot;
  p.enter(again);
  again.pilot = walking.pilot;
  yield () => again.answer !== null;
  w.me.turn = Math.atan2(off.x - w.me.x, off.z - w.me.z);
  w.me = { ...w.me, vx: 0, vz: 0 };
  w.pilot.do('kneel', 1.6);
  let t = 0;
  stop = w.also(dt => {
    t += dt;
    const k = smooth(0.35, 0.85, t);
    shape(odd, mix(off.x, home.x, k), mix(off.z, home.z, k), Math.sin(k * Math.PI) * 0.35);
  });
  p.enter(new Film(p, shot => {
    const a = turn + 0.35;
    shot.eye = V(c.x + Math.sin(a) * 9, w.land.at(c.x, c.z) + 2.6, c.z + Math.cos(a) * 9);
    shot.aim = V(mix(c.x, stand.x, 0.55), w.land.at(c.x, c.z) + 1, mix(c.z, stand.z, 0.55));
    shot.wide = 38;
    shot.model = 0.6;
    shot.shadows = 18;
    shot.speed = 5;
  }));
  yield 0.9;
  glint(4);
  w.dust.puff({ at: V(home.x, w.land.at(home.x, home.z) + 0.05, home.z), n: 6, spread: 0.7, size: 0.15, grows: 0.5, life: 0.8, a: 0.4, color: '#f0a46c', drag: 2 });
  yield 0.5;
  // It looks for a long time. Then it is satisfied.
  robot.do('look', 1);
  yield 1.1;
  robot.do('dance', 3);
  w.pilot.do('wave', 1.4);
  glint(7);
  yield 2.2;
  stop();
}
