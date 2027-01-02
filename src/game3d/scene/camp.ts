// The camp between the ship and the town: Tom's pot with crates round it, a striped roof, lamps on strings, and the ladder up to the pilot's door.
// It also holds small things that nobody ever explains: Rosa's suitcase, and the stones that Biscuit has counted.
import * as THREE from 'three';
import { clamp, luck, smooth } from '../rules/noise';
import { PAD } from '../rules/land';
import type { Wall } from '../rules/walk';
import type { World } from '../world';
import { Heap, State } from './clay';
import type { Pool } from './glow';
import { COLOURS } from './models';
import type { Round } from './people';
import { ball, box, can, cone, dome, pane, pot, ring } from './shapes';
import { solid } from './solid';
import { BENCH } from './bench';
import { makeTables, type Table } from './tables';

/** Nobody builds here. The pot, the ship and the evening sun stand in one line, so that supper has the ship and the red sky behind it. */
export const CAMP = {
  pot: { x: -66, z: 20 },
  /** in front of Uma's bench */
  bench: { x: BENCH.x + Math.sin(BENCH.turn) * 3.8, z: BENCH.z + Math.cos(BENCH.turn) * 3.8 },
  rover: { x: -60, z: 33 }, ship: { x: PAD.x + 4, z: PAD.z - 3 }, stones: { x: -53.6, z: 27.4 },
};
/** From the pot to the ship, and from there to the right. */
export const AHEAD = { x: -0.894, z: 0.447 };
export const RIGHT = { x: -0.447, z: -0.894 };
/** The crates stand in a ring that is open towards the town. */
export const ROUND = { r: 3.5, turn: Math.atan2(AHEAD.x, AHEAD.z), reach: 2.45, high: 0.62 };
/** Where the ladder is, seen from the door of the ship, and how high the small balcony at its end is. */
const LADDER = { a: -1.28, r: 3.5, high: 12.1 };
const MOST_STONES = 206;
const C = COLOURS;

/** A long strip of cloth between two bars. It hangs a little. */
function strip(w: number, l: number, sag: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(w, l, 2, 10).rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, -sag * (1 - (p.getZ(i) / (l / 2)) ** 2));
  g.computeVertexNormals();
  return g;
}
/** A wire that hangs between two points, with small lamps on it. */
function wire(h: Heap, a: THREE.Vector3, b: THREE.Vector3, sag: number, every = 1.05) {
  const at = (t: number) => new THREE.Vector3().lerpVectors(a, b, t).setY(a.y + (b.y - a.y) * t - Math.sin(t * Math.PI) * sag);
  h.put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => at(i / 8))), 22, 0.025, 4), C.dark);
  const many = Math.floor(a.distanceTo(b) / every);
  const colours = [C.amber, '#ffe3ae', '#ff8a5c', '#ffe3ae', '#7fd6d8'];
  for (let i = 1; i < many; i++) {
    const q = at(i / many);
    h.put(ball(0.115, 8), colours[i % 5], { x: q.x, y: q.y - 0.15, z: q.z, s: [1, 1.3, 1], of: 'bulb', glow: 2.1, n: (i * 0.37) % 1, r: 0.11 });
  }
}

/** The pot, the crates and everything that one bumps into. */
function makeTable(): Heap {
  const h = new Heap();
  const roll = luck(77);
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2;
    h.put(ball(0.27, 8), ['#b6603f', '#8f4a38', '#c9805c'][i % 3], { x: Math.sin(a) * 1.02, z: Math.cos(a) * 1.02, y: 0.12, ry: a, s: [1.2, 0.8, 0.9], rough: 0.95 });
  }
  // A cooker with three glowing rings. From a few steps away it is a camp fire.
  h.put(can(0.86, 0.9, 0.12, 20), C.dark, { y: 0.06 });
  for (const r of [0.25, 0.47, 0.69]) h.put(ring(r, 0.055, 20), '#ff6a1e', { y: 0.16, rx: Math.PI / 2, of: 'fire', glow: 2.6 });
  h.shine('#ff8a3c', 5.5, { y: 0.95 }, { fire: true });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    h.put(can(0.045, 0.06, 2.95, 7), C.dark, { x: Math.sin(a) * 0.62, z: Math.cos(a) * 0.62, y: 1.38, rx: -0.43 * Math.cos(a), rz: 0.43 * Math.sin(a) });
  }
  h.put(ball(0.11, 10), C.amber, { y: 2.74 });
  h.put(can(0.02, 0.02, 1.2, 4), C.dark, { y: 2.14 });
  h.put(pot('camp', [[0.001, 0], [0.45, 0.02], [0.66, 0.18], [0.7, 0.42], [0.64, 0.66], [0.7, 0.72], [0.66, 0.77], [0.6, 0.7]]), '#5a4150', { y: 0.72, rough: 0.4, metal: 0.3 });
  h.put(pane(0.6, 18), '#e8963a', { y: 1.34, rx: -Math.PI / 2, of: 'fire', glow: 0.5 });
  h.put(ring(0.62, 0.03, 20, 0.5), C.dark, { y: 1.42 });
  h.put(can(0.03, 0.03, 1.05, 6), '#c98d57', { x: 0.34, y: 1.72, z: 0.12, rz: -0.5 });
  // Something for everybody to sit on, and no two are alike.
  const paints = [C.orange, C.teal, '#c98d57', C.cream, C.amber, '#c98d57', C.teal, C.orange, '#d8a06a', C.cream];
  for (let i = 0; i < 10; i++) {
    const a = ROUND.turn - ROUND.reach + (2 * ROUND.reach * (i + 0.5)) / 10;
    h.at({ x: Math.sin(a) * ROUND.r, z: Math.cos(a) * ROUND.r, ry: a + (roll() - 0.5) * 0.35 }, () => {
      if (i % 4 === 2) {
        h.put(can(0.46, 0.46, ROUND.high, 16), paints[i], { y: ROUND.high / 2 });
        for (const y of [0.14, 0.48]) h.put(ring(0.465, 0.035, 18), C.dark, { y, rx: Math.PI / 2 });
      } else {
        const wood = paints[i].startsWith('#c9') || paints[i].startsWith('#d8');
        h.put(box(0.98, ROUND.high, 0.84, 0.07), paints[i], { y: ROUND.high / 2, of: wood ? 'wood' : 'panel', uv: wood ? [4, 1] : [2, 1] });
        h.put(box(1.03, 0.09, 0.14, 0.03), wood ? '#8a5a34' : C.dark, { y: ROUND.high - 0.1, z: 0.38 });
        h.put(box(0.16, 0.1, 0.06, 0.02), C.amber, { y: ROUND.high - 0.2, z: 0.44 });
      }
    });
  }
  // Under the striped roof: barrels, a shelf with bowls, and the sack with pepper on it.
  h.at({ x: RIGHT.x * 6.5, z: RIGHT.z * 6.5, ry: Math.atan2(RIGHT.x, RIGHT.z) }, () => {
    h.put(box(3.4, 0.12, 0.9, 0.04), '#c98d57', { y: 1.05, z: 0.7, of: 'wood', uv: [3, 1] });
    for (const x of [-1.5, 1.5]) h.put(box(0.14, 1, 0.7, 0.03), '#9a6238', { x, y: 0.5, z: 0.7 });
    for (let i = 0; i < 4; i++) for (let k = 0; k < 3 - (i % 2); k++) h.put(dome(0.2, 12), i % 2 ? C.cream : C.teal, { x: -1.2 + i * 0.52, y: 1.12 + k * 0.07, z: 0.66, rx: Math.PI, s: [1, 0.7, 1] });
    h.put(can(0.2, 0.24, 0.46, 12), C.amber, { x: 1.15, y: 1.34, z: 0.66 });
    h.put(box(0.3, 0.42, 0.24, 0.1), '#e2bd94', { x: 0.72, y: 1.31, z: 0.7, ry: 0.3 });
    for (const [x, z, c] of [[-1.5, -0.75, C.teal], [-0.55, -0.95, C.teal], [1.45, -0.7, C.orange]] as const) {
      h.put(can(0.42, 0.42, 1.05, 16), c, { x, y: 0.53, z });
      for (const y of [0.2, 0.85]) h.put(ring(0.425, 0.035, 16), C.dark, { x, y, z, rx: Math.PI / 2 });
    }
    h.put(box(1, 0.8, 0.8, 0.08), C.cream, { x: 0.5, y: 0.4, z: -0.9, of: 'panel', uv: [2, 1] });
  });
  return h;
}
/** What hangs over it. One walks under all of this, and the camera looks through it. */
function makeRoof(): { roof: Heap; up: Heap } {
  const h = new Heap();
  const [w, l] = [5.2, 4];
  h.at({ x: RIGHT.x * 6.4, z: RIGHT.z * 6.4, ry: Math.atan2(RIGHT.x, RIGHT.z) }, () => {
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      const high = z < 0 ? 3.95 : 2.95;
      h.put(can(0.055, 0.075, high, 7), C.cream, { x: (x * w) / 2, y: high / 2, z: (z * l) / 2 });
      h.put(ball(0.11, 8), C.orange, { x: (x * w) / 2, y: high + 0.05, z: (z * l) / 2 });
      h.put(can(0.3, 0.38, 0.18, 10), C.stone, { x: (x * w) / 2, y: 0.08, z: (z * l) / 2 });
    }
    for (let i = 0; i < 8; i++) for (const up of [1, -1]) {
      h.put(strip(w / 8, l * 1.03, 0.3), i % 2 ? C.cream : C.orange, { x: ((i + 0.5) / 8 - 0.5) * w, y: 3.45 + up * 0.012, rx: 0.245, rz: up > 0 ? 0 : Math.PI, of: 'cloth', rough: 0.9, glow: 0 });
    }
    // The edge hangs down in tongues.
    for (let i = 0; i < 8; i++) for (const s of [1, -1]) h.put(pane(w / 16, 12), i % 2 ? C.cream : C.orange, { x: ((i + 0.5) / 8 - 0.5) * w, y: 2.93, z: l / 2 + 0.02 + s * 0.012, ry: s > 0 ? 0 : Math.PI, s: [1, 1.5, 1], of: 'cloth', rough: 0.9 });
    h.put(can(0.014, 0.014, 0.5, 4), C.dark, { y: 2.9 });
    h.put(cone(0.28, 0.2, 14), C.teal, { y: 2.66 });
    h.put(ball(0.13, 10), '#ffdf9e', { y: 2.52, of: 'bulb', glow: 2.6 });
    h.shine('#ffc56a', 2.6, { y: 2.4 });
  });
  const pole = (x: number, z: number, high: number) => {
    h.put(can(0.07, 0.1, high, 8), C.cream, { x, y: high / 2, z });
    h.put(ball(0.15, 10), C.orange, { x, y: high + 0.06, z });
    h.put(can(0.36, 0.46, 0.22, 12), C.stone, { x, y: 0.1, z });
    return new THREE.Vector3(x, high - 0.05, z);
  };
  const at = (ahead: number, right: number): [number, number] => [AHEAD.x * ahead + RIGHT.x * right, AHEAD.z * ahead + RIGHT.z * right];
  const left = pole(...at(0.6, -6.2), 5.1);
  const back = pole(...at(8, -1.4), 5.4);
  const roof = pole(...at(2.9, 5.4), 5.2);
  wire(h, left, back, 0.9);
  wire(h, back, roof, 0.9);
  wire(h, roof, left, 1.05);
  // One string climbs up to the ship, as long as there is one.
  const ship = new THREE.Vector3(CAMP.ship.x - CAMP.pot.x, 11.3, CAMP.ship.z - CAMP.pot.z).addScaledVector(new THREE.Vector3(AHEAD.x, 0, AHEAD.z), -2.95);
  const up = new Heap();
  wire(up, back, ship, 1.5, 1.2);
  // A striped awning over Uma's bench. It rises towards the front, so that one looks under it at the boxes and at the town.
  h.at({ x: BENCH.x - CAMP.pot.x, z: BENCH.z - CAMP.pot.z, ry: BENCH.turn }, () => {
    const [wide, deep, rise] = [12.7, 3.5, 0.29];
    for (const x of [-1, 1]) {
      h.put(can(0.1, 0.13, 7.4, 9), C.cream, { x: x * 6.35, y: 3.7, z: 1.55 });
      h.put(ball(0.2, 10), C.orange, { x: x * 6.35, y: 7.45, z: 1.55 });
      h.put(can(0.5, 0.6, 0.3, 14), C.stone, { x: x * 6.35, y: 0.25, z: 1.55 });
    }
    for (let i = 0; i < 16; i++) {
      const x = ((i + 0.5) / 16 - 0.5) * wide;
      const color = i % 2 ? C.cream : C.teal;
      for (const up of [1, -1]) h.put(strip(wide / 16, deep * 1.04, 0.22), color, { x, y: 6.72 + up * 0.012, z: -0.18, rx: -rise, rz: up > 0 ? 0 : Math.PI, of: 'cloth', rough: 0.9, glow: 0 });
      for (const k of [1, -1]) h.put(pane(wide / 32, 12), color, { x, y: 7.16, z: 1.52 + k * 0.012, ry: k > 0 ? 0 : Math.PI, s: [1, 1.5, 1], of: 'cloth', rough: 0.9 });
    }
  });
  return { roof: h, up };
}
/** The ladder, a small balcony and a round door. The place in the middle is the middle of the ship, and the ladder is on its +z side. */
function makeLadder(): Heap {
  const h = new Heap();
  const { r, high } = LADDER;
  for (const x of [-0.34, 0.34]) {
    h.put(can(0.05, 0.05, high + 1.3, 6), C.amber, { x, y: (high + 1.3) / 2, z: r });
    for (const y of [3.6, 7.4, 11]) h.put(can(0.035, 0.035, 0.75, 5), C.dark, { x, y, z: r - 0.35, rx: Math.PI / 2 });
  }
  for (let y = 0.4; y < high; y += 0.42) h.put(can(0.035, 0.035, 0.68, 5), C.amber, { y, z: r, rz: Math.PI / 2 });
  // Beside the ladder, not over it.
  h.at({ ry: 0.36 }, () => {
    h.put(box(1.9, 0.12, 1.15, 0.05), C.dark, { y: high - 0.06, z: 3.35 });
    h.put(box(1.9, 0.1, 0.1, 0.03), C.orange, { y: high - 0.02, z: 3.9 });
    for (const x of [-0.1, 0.45, 0.9]) h.put(can(0.03, 0.03, 0.95, 5), C.amber, { x, y: high + 0.47, z: 3.86 });
    h.put(can(0.035, 0.035, 1.05, 5), C.amber, { x: 0.4, y: high + 0.95, z: 3.86, rz: Math.PI / 2 });
    h.put(can(0.03, 0.03, 0.95, 5), C.amber, { x: 0.9, y: high + 0.95, z: 3.4, rx: Math.PI / 2 });
    h.put(ring(0.78, 0.13, 24), C.orange, { x: 0.15, y: high + 0.86, z: 2.9 });
    h.put(pane(0.74, 20), '#ffd28a', { x: 0.15, y: high + 0.86, z: 2.93, of: 'window', glow: 1.9 });
    h.put(ball(0.1, 8), '#ffe3ae', { x: 0.15, y: high + 1.95, z: 2.98, of: 'bulb', glow: 2.6 });
    h.shine('#ffc98a', 2.6, { x: 0.15, y: high + 1.3, z: 3.3 });
  });
  return h;
}
function makeSuitcase(): Heap {
  const h = new Heap();
  h.put(box(0.95, 0.68, 0.3, 0.07), '#9c4a2c', { y: 0.36, rough: 0.55 });
  for (const x of [-0.26, 0.26]) h.put(box(0.09, 0.7, 0.32, 0.02), '#5d2c20', { x, y: 0.36 });
  for (const [x, y] of [[-0.42, 0.66], [0.42, 0.66], [-0.42, 0.07], [0.42, 0.07]]) h.put(box(0.16, 0.14, 0.33, 0.04), C.amber, { x, y });
  h.put(ring(0.13, 0.03, 12, 0.5), '#5d2c20', { y: 0.7 });
  h.put(box(0.2, 0.14, 0.02, 0.01), C.teal, { x: 0.02, y: 0.4, z: 0.155, rz: 0.2 });
  h.put(box(0.16, 0.12, 0.02, 0.01), C.cream, { x: -0.1, y: 0.25, z: 0.155, rz: -0.15 });
  return h;
}

export class Camp {
  group = new THREE.Group();
  /** people walk round these */
  rounds: Round[] = [];
  /** puts the warm lamp somewhere else for a while */
  glowAt: { x: number; y: number; z: number; power: number } | null = null;
  /** how brightly the cooker glows. It sinks when everybody is in bed */
  fire = 1;
  private lamps = new State();
  private cabin = new State();
  private ladder: THREE.Mesh;
  /** the string of lamps that goes up to the ship */
  private up: THREE.Mesh;
  private suitcase: THREE.Mesh;
  private flames: THREE.Mesh;
  private stones: THREE.InstancedMesh;
  private pools: { p: Pool; power: number }[] = [];
  private walls: Wall[] = [];
  private cabinTo: number | null = null;
  private steam = 0;
  /** One warm lamp for the faces. It is always there, because a lamp more or less makes the picture stop for a moment. */
  private warm = new THREE.PointLight('#ffb066', 0, 34, 1.3);
  /** what was carried out in front of the canteen for tonight */
  private supper: { mesh: THREE.Mesh; pools: Pool[]; lamps: State; middle: THREE.Vector3 } | null = null;

  constructor(private w: World) {
    const ground = w.land.at(CAMP.pot.x, CAMP.pot.z);
    const table = makeTable().mesh();
    const over = makeRoof();
    const roof = over.roof.mesh();
    this.up = over.up.mesh();
    roof.userData.air = this.up.userData.air = true;
    for (const m of [table, roof, this.up]) { m.position.set(CAMP.pot.x, ground, CAMP.pot.z); this.lamps.listen(m.geometry); }
    const f = new Heap();
    for (let i = 0; i < 5; i++) {
      const a = i * 1.26;
      f.put(cone(0.17, 0.62, 7), i % 2 ? '#ff7a1e' : '#ffb03a', { x: Math.sin(a) * 0.33, z: Math.cos(a) * 0.33, y: 0.3, of: 'fire', glow: 2.4 });
    }
    f.put(cone(0.2, 0.75, 7), '#ffd060', { y: 0.34, of: 'fire', glow: 2.6 });
    this.flames = f.mesh();
    this.flames.castShadow = false;
    this.flames.position.set(CAMP.pot.x, ground + 0.12, CAMP.pot.z);
    this.ladder = makeLadder().mesh();
    this.ladder.userData.air = true;
    this.cabin.listen(this.ladder.geometry);
    this.suitcase = makeSuitcase().mesh();
    this.stones = this.makeStones();
    this.group.add(table, roof, this.up, this.flames, this.ladder, this.suitcase, this.stones);
    this.group.visible = false;
    w.scene.add(this.group, this.warm);
    w.bench.fill([]);
    this.walls = [solid(table, 8.5), solid(w.bench.group, 7.5)];
    w.bench.clear();
  }

  /** Every stone has its place in a spiral. The newest lies outside. */
  private makeStones() {
    const g = new THREE.IcosahedronGeometry(0.15, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = 0.86 + 0.16 * Math.sin(p.getX(i) * 31 + p.getY(i) * 17 + p.getZ(i) * 23); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.72, p.getZ(i) * k); }
    g.computeVertexNormals();
    const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: 0.9 }), MOST_STONES);
    const roll = luck(206);
    const c = new THREE.Color();
    for (let i = 0; i < MOST_STONES; i++) m.setColorAt(i, c.set(['#e9b48c', '#b65a3c', '#7d4a52', '#f3dcc0', '#d98258'][Math.floor(roll() * 5)]));
    m.castShadow = true;
    m.receiveShadow = true;
    m.count = 0;
    m.frustumCulled = false;
    return m;
  }
  /** So many of them lie in order, and others were blown about by the storm. */
  private lay(many: number, blown = 0) {
    const roll = luck(311);
    const M = new THREE.Matrix4();
    const Q = new THREE.Quaternion();
    for (let i = 0; i < many + blown; i++) {
      const k = i < many ? i : i + 30;
      const a = k * 2.39996;
      const r = 0.235 * Math.sqrt(k) * (i < many ? 1 : 1.3) + (i < many ? 0 : roll() * 3.2);
      const [x, z] = [CAMP.stones.x + Math.sin(a) * r, CAMP.stones.z + Math.cos(a) * r];
      const s = 0.85 + roll() * 0.55;
      this.stones.setMatrixAt(i, M.compose(new THREE.Vector3(x, this.w.land.at(x, z) + 0.05 * s, z), Q.setFromEuler(new THREE.Euler(roll() * 0.5, roll() * 6, roll() * 0.5)), new THREE.Vector3(s, s, s)));
    }
    this.stones.count = many + blown;
    this.stones.instanceMatrix.needsUpdate = true;
  }

  /** The camp as it is on this day. "suitcase" is where Rosa's stands, if it still does. */
  show(day: number, did: boolean, suitcase: { x: number; z: number; turn: number } | null) {
    const w = this.w;
    this.hide();
    this.group.visible = true;
    this.fire = 1;
    for (const o of this.walls) w.solids.add(o);
    this.rounds = [{ ...CAMP.pot, r: 1.5 }, { x: BENCH.x, z: BENCH.z, r: 4 }];
    w.bench.stays = true;
    // The storm of the last winter moved them all, and Biscuit began again.
    if (day < 15) this.lay(7 + day * 13);
    else if (day === 15) this.lay(did ? 2 : 0, 150);
    else this.lay(MOST_STONES);
    this.suitcase.visible = suitcase !== null;
    if (suitcase) {
      this.suitcase.position.set(suitcase.x, w.land.at(suitcase.x, suitcase.z) + 0.24, suitcase.z);
      this.suitcase.rotation.y = suitcase.turn;
    }
    const pool = (x: number, z: number, r: number, color: string, power: number) => this.pools.push({ power, p: w.glow.add({ x, z, r, color, power, still: true }) });
    const [px, pz] = [CAMP.pot.x, CAMP.pot.z];
    this.pools.push({ power: 1.15, p: w.glow.add({ x: px, z: pz, r: 8.5, color: '#ff9a4a', power: 1.15 }) });
    pool(px + RIGHT.x * 6.4, pz + RIGHT.z * 6.4, 5.5, '#ffc56a', 0.9);
    pool(px + AHEAD.x * 4, pz + AHEAD.z * 4, 9, '#ffb765', 0.5);
    pool(px + AHEAD.x * 13, pz + AHEAD.z * 13, 7, '#ffb765', 0.35);
    this.paths(day);
  }
  hide() {
    this.clear();
    this.group.visible = false;
    this.warm.intensity = 0;
    this.glowAt = null;
    for (const o of this.walls) this.w.solids.delete(o);
    for (const q of this.pools) this.w.glow.drop(q.p);
    this.pools = [];
    this.rounds = [];
    this.cabinTo = null;
    this.w.bench.stays = false;
    this.w.bench.clear();
  }
  /** Where everybody always walks, one sees it in the sand. */
  private paths(day: number) {
    const roll = luck(900 + day);
    const ship = { x: CAMP.ship.x + Math.sin(this.w.shipTurn) * 9.5, z: CAMP.ship.z + Math.cos(this.w.shipTurn) * 9.5 };
    const ways: [{ x: number; z: number }, { x: number; z: number }, number][] = [
      [ship, CAMP.pot, 1], [CAMP.pot, { x: -48, z: 21.5 }, 1], [CAMP.pot, CAMP.bench, 1], [CAMP.bench, { x: -48, z: 26 }, 1], [CAMP.pot, { x: -65, z: 2 }, 1],
    ];
    for (const [a, b, twice] of ways) for (let t = 0; t <= twice; t++) {
      const long = Math.hypot(b.x - a.x, b.z - a.z);
      const turn = Math.atan2(b.x - a.x, b.z - a.z);
      const bow = (roll() - 0.5) * 2.4;
      const n = Math.floor(long / 0.78);
      for (let i = 2; i < n - 2; i++) {
        const u = i / n;
        const out = Math.sin(u * Math.PI) * bow + (t ? 0.9 : -0.3);
        const x = a.x + (b.x - a.x) * u + Math.cos(turn) * out;
        const z = a.z + (b.z - a.z) * u - Math.sin(turn) * out;
        if (Math.hypot(x - CAMP.pot.x, z - CAMP.pot.z) < 4.4) continue;
        this.w.pilot.prints.add(x, z, turn + (t ? Math.PI : 0), i % 2 ? 1 : -1, this.w.land.at, 0.5 + roll() * 0.4);
      }
    }
  }

  /** Long tables with lanterns stand here until the next morning. Whatever stands on the squares "away" would hide them, and is left out of the picture. */
  tables(list: Table[], ground: (x: number, z: number) => number, away: string[] = []) {
    this.clear();
    for (const q of away) this.w.town.unseen.add(q);
    if (!list.length) return;
    const mesh = makeTables(list, ground).mesh();
    const lamps = new State();
    lamps.listen(mesh.geometry);
    this.w.scene.add(mesh);
    const [x, z] = [list.reduce((n, t) => n + t.x, 0) / list.length, list.reduce((n, t) => n + t.z, 0) / list.length];
    this.supper = { mesh, lamps, middle: new THREE.Vector3(x, ground(x, z) + 6, z), pools: list.map(t => this.w.glow.add({ x: t.x, z: t.z, r: 5.2, long: 1.3, turn: t.along ? 0 : Math.PI / 2, color: '#ffb765', power: 0.9, still: true })) };
  }
  clear() {
    this.w.town.unseen.clear();
    if (!this.supper) return;
    this.w.scene.remove(this.supper.mesh);
    this.supper.mesh.geometry.dispose();
    for (const q of this.supper.pools) this.w.glow.drop(q);
    this.supper = null;
  }

  // ---------- the way up to bed ----------

  /** Is the ship where the ladder leans? */
  get hasLadder() { const { f, ship, land } = this.w; return ship.visible && Math.hypot(f.x - CAMP.ship.x, f.z - CAMP.ship.z) < 0.3 && f.y - land.at(f.x, f.z) < 0.3; }
  /** A place on the ladder, from 0 at its foot to 1 on the balcony, and which way one looks there. */
  rung(t: number) {
    const a = this.w.shipTurn + LADDER.a;
    const { x, z } = CAMP.ship;
    const ground = this.w.land.at(x, z);
    return { x: x + Math.sin(a) * (LADDER.r + 0.42), z: z + Math.cos(a) * (LADDER.r + 0.42), y: ground + clamp(t) * LADDER.high, turn: a + Math.PI };
  }
  get balcony() {
    const a = this.w.shipTurn + LADDER.a + 0.36;
    return { x: CAMP.ship.x + Math.sin(a) * 3.5 + Math.cos(a) * 0.15, z: CAMP.ship.z + Math.cos(a) * 3.5 - Math.sin(a) * 0.15, y: this.w.land.at(CAMP.ship.x, CAMP.ship.z) + LADDER.high, turn: a };
  }
  /** The round door up there: 0 dark, 1 lit, null: as late as it is. */
  light(level: number | null) { this.cabinTo = level; }

  // ---------- every moment ----------

  move(dt: number, time: number) {
    if (!this.group.visible) return;
    const night = this.w.stage.lamps;
    const on = smooth(0.25, 0.7, night);
    this.lamps.light[0] += (on - this.lamps.light[0]) * Math.min(1, dt * 2);
    this.lamps.tell();
    if (this.supper) { this.supper.lamps.light[0] = this.lamps.light[0]; this.supper.lamps.tell(); }
    const c = this.cabin.light;
    c[0] += ((this.cabinTo ?? on) - c[0]) * Math.min(1, dt * 7);
    this.cabin.tell();
    this.ladder.visible = this.up.visible = this.hasLadder;
    if (this.ladder.visible) { this.ladder.position.copy(this.w.ship.position); this.ladder.rotation.y = this.w.shipTurn + LADDER.a; }
    const t = this.supper;
    const g = this.glowAt;
    if (g) this.warm.position.set(g.x, g.y + 1, g.z);
    else if (t) this.warm.position.copy(t.middle);
    else this.warm.position.set(CAMP.pot.x, this.flames.position.y + 1.5, CAMP.pot.z);
    const flicker = 0.86 + 0.1 * Math.sin(time * 11) * Math.sin(time * 4.3) + 0.06 * Math.sin(time * 23);
    this.flames.scale.set(1, Math.max(0.05, this.fire) * (flicker + 0.1 * Math.sin(time * 9 + 1)), 1);
    this.flames.rotation.y = time * 0.7;
    if (this.pools[0]) this.pools[0].p.power = this.pools[0].power * flicker * (0.25 + 0.75 * this.fire);
    this.warm.intensity = this.lamps.light[0] * (g ? g.power : t ? 30 : 8.5 * this.fire * flicker);
    this.steam -= dt * this.fire;
    if (this.steam < 0) {
      this.steam = 0.16;
      const p = this.flames.position;
      this.w.dust.puff({ at: new THREE.Vector3(p.x, p.y + 1.35, p.z), speed: new THREE.Vector3(0.25, 0.85, 0.1), spread: 0.35, size: 0.35, grows: 0.75, life: 2.6, a: 0.2, color: '#fff1e0', drag: 0.25 });
      if (night > 0.3) this.w.dust.puff({ at: new THREE.Vector3(p.x, p.y + 0.5, p.z), speed: new THREE.Vector3(0.1, 1.9, 0), spread: 0.7, size: 0.07, grows: -0.02, life: 1.5, a: 0.95, color: '#ffb04a', drag: 0.4 });
    }
  }
}
