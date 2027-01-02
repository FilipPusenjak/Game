// What one sees only while building: three lamps over every home, the squares that are good for what one holds,
// and rings around everything loud.
import * as THREE from 'three';
import { CELL, type Land } from '../rules/land';
import { allThree, middle, WISHES, type Spot, type Wish, type Wishes, type Yard } from '../rules/town';
import { COLOURS, glassPaint, paint } from './models';

/** Small pictures on a field of 24 by 24: a moon, a leaf, and a bench in a yard. */
export const ICONS: Record<Wish, string> = {
  quiet: 'M14.2 3.2a9 9 0 1 0 6.9 12.6A7.6 7.6 0 0 1 14.2 3.2z',
  green: 'M4.3 20.6l2.3-4C4 8.600 10.500 3.600 20.700 3.700c.5 10.300-4.700 16.400-12.300 14.600l-2 3z',
  yard: 'M3 8.200h18v3H3zM3 13.400h18v3H3zM5.200 16.400h2.600v4.800H5.200zM16.200 16.400h2.600v4.800h-2.600z',
};

/** Something loud: a horn, and what comes out of it. */
export const LOUD = ['M3 9.200v5.600h4l6.200 5V4.200L7 9.200z', 'M16.400 8.800q2.200 3.200 0 6.400M19 6.200q4 5.800 0 11.600'];

const plates = new Map<string, THREE.CanvasTexture>();
/** Three lamps in a row. A wish that would get lost is red. */
function plate(w: Wishes, was: Wishes): THREE.CanvasTexture {
  const key = WISHES.map(k => `${Number(w[k])}${Number(was[k])}`).join('');
  const old = plates.get(key);
  if (old) return old;
  const c = document.createElement('canvas');
  [c.width, c.height] = [240, 104];
  const x = c.getContext('2d')!;
  const gold = allThree(w);
  x.shadowColor = 'rgba(50,16,8,.5)';
  x.shadowBlur = 12;
  x.shadowOffsetY = 4;
  x.fillStyle = gold ? '#ffc54a' : '#fffaf4';
  x.beginPath();
  x.roundRect(14, 14, 212, 74, 37);
  x.fill();
  x.shadowColor = 'transparent';
  WISHES.forEach((k, i) => {
    const mid = 54 + i * 66;
    const lost = was[k] && !w[k];
    x.fillStyle = lost ? '#d6340f' : w[k] ? (gold ? '#fff6dc' : '#ffb52e') : '#ead9ca';
    x.beginPath();
    x.arc(mid, 51, 28, 0, 7);
    x.fill();
    x.save();
    x.translate(mid - 19, 32);
    x.scale(1.58, 1.58);
    x.fillStyle = lost ? '#fff' : w[k] ? (gold ? '#c9741a' : '#3a2230') : '#b9a294';
    x.fill(new Path2D(ICONS[k]));
    x.restore();
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  plates.set(key, t);
  return t;
}

/** Marks that lie on the ground, many with one stroke. */
const flat = (g: THREE.BufferGeometry, many: number, a: number, blending: THREE.Blending = THREE.NormalBlending) => {
  const m = new THREE.InstancedMesh(g.rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: a, depthWrite: false, blending }), many);
  m.frustumCulled = false;
  m.renderOrder = 2;
  m.count = 0;
  return m;
};
const LIT = new THREE.Color('#ffc23e').multiplyScalar(1.25);
const GOOD = new THREE.Color('#8cf07a');
const BAD = new THREE.Color('#a83a20');
const m4 = new THREE.Matrix4();

export interface Lamps { n: number; spot: Spot; now: Wishes; then: Wishes }
/** What a free square is worth to whoever holds something. */
export interface Hint { spot: Spot; lamps?: Wishes; tone?: 'good' | 'bad' }

export class Signs {
  group = new THREE.Group();
  private tags = new Map<number, { sprite: THREE.Sprite; key: string; pop: number }>();
  private dots = flat(new THREE.CircleGeometry(0.85, 20), 54 * 3, 0.95);
  private rims = flat(new THREE.RingGeometry(CELL * 0.6, CELL * 0.69, 4, 1, Math.PI / 4), 54, 0.75);
  private rings = flat(new THREE.RingGeometry(0.93, 1, 40), 40, 0.55, THREE.AdditiveBlending);
  private loud: Spot[] = [];
  constructor(private land: Land) { this.group.add(this.dots, this.rims, this.rings); }
  private y(s: Spot) { const { x, z } = middle(s); return this.land.at(x, z); }

  /** The lamps over the homes. Those that would change jump a little. */
  lamps(list: Lamps[]) {
    for (const [n, t] of this.tags) if (!list.some(l => l.n === n)) { this.group.remove(t.sprite); t.sprite.material.dispose(); this.tags.delete(n); }
    for (const l of list) {
      let t = this.tags.get(l.n);
      if (!t) {
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ sizeAttenuation: false, depthTest: false, transparent: true, fog: false, toneMapped: false }));
        sprite.renderOrder = 20;
        t = { sprite, key: '', pop: 0 };
        this.tags.set(l.n, t);
        this.group.add(sprite);
      }
      const { x, z } = middle(l.spot);
      t.sprite.position.set(x - 0.5, this.y(l.spot) + 9, z - 0.5);
      const map = plate(l.then, l.now);
      if (t.sprite.material.map !== map) {
        if (t.key) t.pop = 1;
        t.sprite.material.map = map;
        t.sprite.material.needsUpdate = true;
        t.key = 'on';
      }
      t.sprite.material.opacity = WISHES.some(w => l.now[w] !== l.then[w]) || allThree(l.then) ? 1 : 0.86;
    }
  }
  /** Marks on the free squares. */
  hints(list: Hint[]) {
    let d = 0;
    let r = 0;
    for (const h of list) {
      const { x, z } = middle(h.spot);
      const y = this.y(h.spot);
      // One lamp for every wish that would come true there. With all three the square gets a golden rim.
      const lit = h.lamps ? WISHES.filter(w => h.lamps![w]).length : 0;
      for (let k = 0; k < lit; k++) {
        this.dots.setMatrixAt(d, m4.makeTranslation(x + (k - (lit - 1) / 2) * 2.5, y + 0.26, z));
        this.dots.setColorAt(d++, LIT);
      }
      if (h.tone || lit === 3) {
        this.rims.setMatrixAt(r, m4.makeTranslation(x, y + 0.25, z));
        this.rims.setColorAt(r++, h.tone === 'bad' ? BAD : h.tone ? GOOD : LIT);
      }
    }
    for (const [m, n] of [[this.dots, d], [this.rims, r]] as const) {
      m.count = n;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }
  /** Everything that would keep somebody awake. */
  noise(list: Spot[]) { this.loud = list.slice(0, 13); }

  move(dt: number, time: number) {
    for (const t of this.tags.values()) {
      t.pop = Math.max(0, t.pop - dt * 3.4);
      const k = 1 + Math.sin(t.pop * Math.PI) * 0.35;
      t.sprite.scale.set(0.084 * k, 0.0364 * k, 1);
    }
    let n = 0;
    const c = new THREE.Color();
    for (const s of this.loud) {
      const { x, z } = middle(s);
      for (let i = 0; i < 3; i++) {
        const t = (time * 0.42 + i / 3) % 1;
        const r = 5 + t * 13;
        this.rings.setMatrixAt(n, m4.makeScale(r, 1, r).setPosition(x, this.y(s) + 0.5, z));
        this.rings.setColorAt(n++, c.set('#ff7a2e').multiplyScalar(Math.sin(Math.PI * t) ** 1.2));
      }
    }
    this.rings.count = n;
    this.rings.instanceMatrix.needsUpdate = true;
    if (this.rings.instanceColor) this.rings.instanceColor.needsUpdate = true;
  }
  clear() { this.lamps([]); this.hints([]); this.loud = []; }
}

// ---------- until the houses can do it themselves ----------

/** A simple glass roof over a round floor. Goes away when TownView has yards of its own. */
export class PlainYards {
  group = new THREE.Group();
  private made = new Map<string, THREE.Group>();
  private ghostly = new THREE.MeshBasicMaterial({ color: '#fff3c9', transparent: true, opacity: 0.3, depthWrite: false });
  private floors: Record<Yard['kind'], string> = { orchard: COLOURS.green, table: COLOURS.amber, playground: COLOURS.orange, rink: '#cfeefa', washing: COLOURS.stone };
  constructor(private land: Land) {}
  show(list: Yard[], ghosts: Yard[] = []) {
    const wanted = new Set<string>();
    for (const [all, ghost] of [[list, false], [ghosts, true]] as const) for (const y of all) {
      const key = `${y.i},${y.j},${y.kind},${ghost}`;
      wanted.add(key);
      if (this.made.has(key)) continue;
      const g = new THREE.Group();
      const floor = new THREE.Mesh(new THREE.CylinderGeometry(5.4, 5.6, 0.4, 28), ghost ? this.ghostly : paint(this.floors[y.kind], { rough: 0.8 }));
      const roof = new THREE.Mesh(new THREE.SphereGeometry(5.3, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), ghost ? this.ghostly : glassPaint);
      roof.scale.y = 0.72;
      floor.receiveShadow = true;
      floor.position.y = 0.2;
      const { x, z } = middle(y);
      g.position.set(x, this.land.at(x, z), z);
      g.add(floor, roof);
      this.group.add(g);
      this.made.set(key, g);
    }
    for (const [key, g] of this.made) if (!wanted.has(key)) { this.group.remove(g); this.made.delete(key); }
  }
  move(time: number) { this.ghostly.opacity = 0.3 + Math.sin(time * 5) * 0.1; }
}
