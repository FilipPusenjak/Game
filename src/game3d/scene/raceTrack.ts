// The lane on the Mirror: a strip of wet, swept salt with the sky in it, flags on both sides, a ramp, and everything that the town has built for the start.
import * as THREE from 'three';
import type { Land } from '../rules/land';
import { clamp, hills, luck, mix, noise, smooth } from '../rules/noise';
import { BANK, HALF, laneAt, LENGTH, RAMP } from '../rules/race';
import { COLOURS, glue, makeCrate, paint, put } from './models';
import { ball, box, can } from './shapes';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** A place beside the lane, "off" metres to the left of its middle. */
export const beside = (s: number, off: number) => { const p = laneAt(s); return { x: p.x + Math.cos(p.turn) * off, z: p.z - Math.sin(p.turn) * off, turn: p.turn }; };
const wind = { value: 0 };

/** A strip along the whole lane. "line" tells for every step across how far out it is and how high. */
function strip(land: Land, step: number, line: (s: number, k: number) => { off: number; y: number; c: THREE.Color }, across: number): THREE.BufferGeometry {
  const n = Math.round(LENGTH / step);
  const pos = new Float32Array((n + 1) * across * 3);
  const col = new Float32Array((n + 1) * across * 3);
  const index: number[] = [];
  for (let i = 0; i <= n; i++) {
    const s = ((i % n) / n) * LENGTH;
    for (let k = 0; k < across; k++) {
      const { off, y, c } = line(s, k);
      const p = beside(s, off);
      const j = (i * across + k) * 3;
      pos.set([p.x, land.at(p.x, p.z) + y, p.z], j);
      col.set([c.r, c.g, c.b], j);
      if (i < n && k < across - 1) { const a = i * across + k; index.push(a, a + across, a + 1, a + 1, a + across, a + across + 1); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Where a mirror is, one sees the sky, and under it the dark cliffs upside down. */
function mirrorPaint(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  m.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 e = normalize(vAir);
      vec3 r = vec3(e.x, max(-e.y, 0.004), e.z);
      float round = atan(r.x, r.z);
      float top = 0.15 + 0.045 * sin(round * 5.0 + 1.0) + 0.03 * sin(round * 11.0) + 0.012 * sin(round * 29.0 + 2.0);
      vec3 sky = airAt(normalize(r + vec3(0.0, 0.05, 0.0)));
      vec3 cliff = mix(vec3(0.24, 0.075, 0.045), airAt(vec3(r.x, 0.02, r.z)), 0.42);
      vec3 back = mix(cliff, sky, smoothstep(top - 0.035, top + 0.05, r.y));
      // The low sun lies on the wet salt as a long path of light, but not where a cliff keeps it off.
      vec3 to = uAir[6].xyz;
      float aside = atan(r.x * to.z - r.z * to.x, r.x * to.x + r.z * to.z);
      float rises = (asin(clamp(r.y, 0.0, 1.0)) - asin(to.y));
      float lit = smoothstep(0.03, 0.3, dot(reflectedLight.directDiffuse, vec3(0.34)));
      float grain = 0.72 + 0.28 * sin(vAir.x * 3.1 + cameraPosition.x * 3.1 + sin(vAir.z * 2.3 + cameraPosition.z * 2.3) * 2.0);
      back += uAir[3].rgb * (exp(-aside * aside * 90.0) * 1.7 * grain + exp(-aside * aside * 9.0) * 0.32) * exp(-rises * rises * (rises > 0.0 ? 5.0 : 14.0)) * lit;
      float much = mix(0.38, 0.9, pow(1.0 - clamp(-e.y, 0.0, 1.0), 4.0));
      outgoingLight = mix(outgoingLight, back, much);
      #include <opaque_fragment>`);
  };
  return m;
}

/** Salt that the plough has pushed aside. */
function banks(land: Land): THREE.BufferGeometry {
  const white = new THREE.Color('#fffaf2');
  const low = new THREE.Color('#e9cdbb');
  const at: [number, number][] = [[HALF - 0.5, 0.02], [HALF + 0.35, 0.2], [HALF + 1.3, 0.42], [HALF + 2.5, 0.34], [BANK - 0.9, 0.14], [BANK + 0.5, -0.06]];
  const one = (side: 1 | -1) => strip(land, 1.3, (s, k) => {
    const [o, y] = at[side > 0 ? k : at.length - 1 - k];
    const rough = hills(s * 0.55, o * 1.3 + side * 40, 9, 2);
    const edge = y <= 0.02 ? 0 : 1;
    // Near the ramp the bank stays low, so that one sees what comes.
    return { off: side * (o + (noise(s * 0.7, side * 9 + k, 4) - 0.5) * 0.7 * edge), y: y * (edge ? 0.35 + rough * 1.5 : 1), c: low.clone().lerp(white, clamp(y * 1.6 + rough * 0.5)) };
  }, at.length);
  const [a, b] = [one(-1), one(1)];
  const g = new THREE.BufferGeometry();
  const na = a.attributes.position.count;
  for (const name of ['position', 'color', 'normal']) {
    const [p, q] = [a.attributes[name].array as Float32Array, b.attributes[name].array as Float32Array];
    const all = new Float32Array(p.length + q.length);
    all.set(p);
    all.set(q, p.length);
    g.setAttribute(name, new THREE.BufferAttribute(all, 3));
  }
  g.setIndex([...a.index!.array, ...Array.from(b.index!.array, i => i + na)]);
  return g;
}

/** Painted blocks on the inner side of every bend, as on a real race track. Nothing else shows so well how fast one is. */
function kerbs(land: Land): THREE.BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];
  const [orange, cream, violet] = ['#e4572e', '#fff4e2', '#7b3fc4'].map(c => new THREE.Color(c));
  for (let i = 0; i < LENGTH; i += 2) {
    const bend = (laneAt(i - 3).bend + laneAt(i + 3).bend) / 2;
    if (Math.abs(bend) < 0.014) continue;
    const side = Math.sign(bend);
    for (const [s, from, wide, c] of [[side, HALF - 1.35, 1.25, (i / 2) % 2 ? orange : cream], ...(Math.abs(bend) > 0.03 ? [[-side, HALF - 0.95, 0.85, (i / 2) % 2 ? violet : cream]] : [])] as [number, number, number, THREE.Color][]) {
      const q = [[0, from], [0, from + wide], [2, from], [2, from + wide]].map(([d, o]) => { const p = beside(i + d, o * s); return [p.x, land.at(p.x, p.z) + 0.035, p.z]; });
      for (const k of s > 0 ? [0, 2, 1, 1, 2, 3] : [0, 1, 2, 1, 3, 2]) { pos.push(...q[k]); col.push(c.r, c.g, c.b); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** A cloth that moves in the wind. Its points know how free they are. */
function cloth(m: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  m.onBeforeCompile = s => {
    s.uniforms.wind = wind;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float free; uniform float wind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float w = wind * 5.0 + instanceMatrix[3].x * 0.4 + instanceMatrix[3].z * 0.3;
        #else
          float w = wind * 3.0;
        #endif
        transformed.z += (sin(w - position.x * 2.2 + position.y * 0.5) * 0.2 + sin(w * 1.9 - position.x * 4.0) * 0.07) * free;`);
  };
  return m;
}

/** A tall narrow flag like a feather, pole and all. */
function feather(color: string, trim: string): { pole: THREE.BufferGeometry; cloth: THREE.BufferGeometry } {
  const pole = new THREE.CylinderGeometry(0.045, 0.085, 5.3, 7).translate(0, 2.65, 0);
  const g = new THREE.PlaneGeometry(1, 1, 5, 9);
  const p = g.attributes.position as THREE.BufferAttribute;
  const free = new Float32Array(p.count);
  const col = new Float32Array(p.count * 3);
  const [a, b] = [new THREE.Color(color), new THREE.Color(trim)];
  for (let i = 0; i < p.count; i++) {
    const [u, v] = [p.getX(i) + 0.5, p.getY(i) + 0.5];
    // Widest in the middle, round at the top.
    const wide = 1.5 * Math.pow(Math.sin(Math.PI * clamp(0.1 + v * 0.84)), 0.6);
    p.setXYZ(i, 0.05 + u * wide, 0.95 + v * 4.25 - u * u * 0.5, 0);
    free[i] = u;
    const c = u > 0.75 || v < 0.06 ? b : a;
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('free', new THREE.BufferAttribute(free, 1));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return { pole, cloth: g };
}

/** Something on a spring at the side of the lane: whoever drives over it sees it stand up again. */
interface Spring { x: number; z: number; /** how it stands, and what it is drawn with */ q: THREE.Quaternion; sets: THREE.InstancedMesh[]; i: number; soft: boolean; /** how far it lies down, and how fast that changes */ lean: number; v: number; to: number }
class Springs {
  private all: Spring[] = [];
  constructor(private land: Land) {}
  add(x: number, z: number, turn: number, sets: THREE.InstancedMesh[], i: number, soft: boolean) {
    const s = { x, z, q: new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), turn), sets, i, soft, lean: 0, v: 0, to: 0 };
    this.all.push(s);
    this.stand(s);
  }
  private stand(f: Spring) {
    const q = f.q.clone();
    if (Math.abs(f.lean) > 0.001) q.premultiply(new THREE.Quaternion().setFromAxisAngle(V(Math.cos(f.to), 0, -Math.sin(f.to)), f.lean));
    const m = new THREE.Matrix4().compose(V(f.x, this.land.at(f.x, f.z) - 0.1, f.z), q, V(1, 1, 1));
    for (const o of f.sets) { o.setMatrixAt(f.i, m); o.instanceMatrix.needsUpdate = true; }
  }
  /** Something heavy comes through here. Tells what it has just hit. */
  pass(x: number, z: number, way: number, speed: number): 'flag' | 'board' | null {
    for (const f of this.all) {
      if (Math.abs(f.x - x) > 2.4 || Math.abs(f.z - z) > 2.4 || f.lean > 0.5 || speed < 4) continue;
      if (Math.hypot(f.x - x, f.z - z) > (f.soft ? 2 : 2.4)) continue;
      f.to = way;
      f.v = 9;
      return f.soft ? 'flag' : 'board';
    }
    return null;
  }
  move(dt: number) {
    for (const f of this.all) {
      if (!f.lean && !f.v) continue;
      f.v += (-f.lean * 34 - f.v * (f.soft ? 2.3 : 3.4)) * dt;
      f.lean = clamp(f.lean + f.v * dt, -1.2, 1.45);
      if (Math.abs(f.lean) < 0.004 && Math.abs(f.v) < 0.03) f.lean = f.v = 0;
      this.stand(f);
    }
  }
}
/** Violet on the left, orange on the right. */
function makeFlags(springs: Springs): THREE.Group {
  const g = new THREE.Group();
  const at: number[] = [];
  for (let s = 14; s < LENGTH - 8; s += 24) at.push(s);
  for (const kind of [0, 1]) {
    const f = kind ? feather(COLOURS.orange, '#fff0d8') : feather('#8a46dc', COLOURS.gold);
    const m = cloth(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.75, emissive: kind ? '#7a2208' : '#3a1470', emissiveIntensity: 0.45 }));
    const set = [new THREE.InstancedMesh(f.pole, paint(kind ? COLOURS.cream : COLOURS.gold, { rough: 0.35 }), at.length), new THREE.InstancedMesh(f.cloth, m, at.length)];
    for (const o of set) { o.castShadow = true; o.frustumCulled = false; g.add(o); }
    at.forEach((s, i) => {
      const p = beside(s, (kind ? -1 : 1) * (HALF + 1.1));
      // The cloth hangs to the outside, so that it is never in the way.
      springs.add(p.x, p.z, p.turn + (kind ? Math.PI : 0) + 0.25, set, i, true);
    });
  }
  return g;
}

/** Words on cloth or wood. They are written again as soon as the letters have arrived. */
function wordsOn(w: number, h: number, write: (x: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d')!;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const go = () => { x.setTransform(1, 0, 0, 1, 0, 0); x.fontKerning = 'none'; write(x); t.needsUpdate = true; };
  go();
  void document.fonts?.load('600 60px Fredoka').then(go);
  return t;
}
const letters = (x: CanvasRenderingContext2D, text: string, at: [number, number], size: number, color: string) => {
  x.font = `600 ${size}px Fredoka, 'Nunito Sans', sans-serif`;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillStyle = color;
  x.fillText(text, ...at);
};

/** Two towers of crates and a beam over the lane, with three lamps that count. */
class Arch {
  group = new THREE.Group();
  private lamps: THREE.MeshStandardMaterial[] = [];
  constructor(land: Land, s: number) {
    const p = laneAt(s);
    const g = this.group;
    g.position.set(p.x, land.at(p.x, p.z), p.z);
    g.rotation.y = p.turn;
    const wide = HALF + 3.1;
    const still = new THREE.Group();
    const colours = [COLOURS.teal, COLOURS.orange, COLOURS.amber, COLOURS.violet];
    for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
      const c = makeCrate(colours[(i + (side > 0 ? 1 : 3)) % 4]);
      c.scale.setScalar(0.84 - i * 0.05);
      c.position.set(side * (wide + Math.sin(i * 7 + side) * 0.16), i * 2.42, Math.sin(i * 3.1) * 0.15);
      c.rotation.y = side * 0.1 + i * 0.13;
      g.add(c);
    }
    put(still, box(wide * 2 + 3.2, 0.34, 0.5, 0.1), paint('#b98150'), { y: 7.3, rz: 0.008 });
    const cloths = [1, -1].map(side => wordsOn(1536, 230, x => {
      x.fillStyle = side > 0 ? '#fff3df' : COLOURS.violet;
      x.fillRect(0, 0, 1536, 230);
      for (let i = 0; i < 48; i++) for (const y of [0, 206]) { x.fillStyle = (i + (y ? 1 : 0)) % 2 ? '#3a2b38' : side > 0 ? '#fff3df' : COLOURS.gold; x.fillRect(i * 32, y, 32, 24); }
      letters(x, side > 0 ? 'START  (ALSO THE FINISH)' : 'FINISH  (ALSO THE START)', [768, 120], 112, side > 0 ? '#a52c08' : '#fff6e6');
    }));
    // One drives towards +z, and so reads what hangs on the side that looks back.
    [Math.PI, 0].forEach((ry, i) => put(still, new THREE.PlaneGeometry(wide * 2 - 2.1, 2.05), new THREE.MeshStandardMaterial({ map: cloths[i], roughness: 0.85, emissive: '#ffffff', emissiveMap: cloths[i], emissiveIntensity: 0.14 }), { y: 6.05, z: i ? 0.05 : -0.05, ry }));
    glue(still);
    g.add(still);
    const rail = new THREE.Group();
    put(rail, box(4.6, 1.5, 0.3, 0.2), paint(COLOURS.dark), { y: 4.2 });
    for (const x of [-1.5, 1.5]) put(rail, can(0.05, 0.05, 0.9, 6), paint(COLOURS.dark), { x, y: 5.2 });
    glue(rail);
    for (let i = 0; i < 3; i++) {
      const m = new THREE.MeshStandardMaterial({ color: '#5a3426', emissive: '#ff7a1e', emissiveIntensity: 0, roughness: 0.3 });
      this.lamps.push(m);
      const o = put(rail, ball(0.5, 20), m, { x: (1 - i) * 1.4, y: 4.2, z: -0.18, s: [1, 1, 0.55] });
      o.castShadow = false;
    }
    g.add(rail);
  }
  /** 0 to 3 orange lamps, and 4 is go. */
  light(n: number) {
    this.lamps.forEach((m, i) => {
      m.emissive.set(n > 3 ? '#21d8c0' : '#ff7a1e');
      m.emissiveIntensity = n > 3 || i < n ? 5 : 0;
    });
  }
}

/** The ramp: blocks of salt with orange arrows on it. */
function makeRamp(land: Land): THREE.Group {
  const g = new THREE.Group();
  const p = laneAt(RAMP.s);
  g.position.set(p.x, land.at(p.x, p.z), p.z);
  g.rotation.y = p.turn;
  const high = (k: number) => RAMP.high * (k * k * 0.55 + k * 0.45);
  const top = new THREE.PlaneGeometry(1, 1, 12, 14);
  const q = top.attributes.position as THREE.BufferAttribute;
  const uv = top.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < q.count; i++) {
    const [u, k] = [q.getX(i) * 2, q.getY(i) + 0.5];
    const w = RAMP.wide * (0.96 + 0.05 * Math.sin(k * 21 + Math.sign(u)));
    q.setXYZ(i, u * w, high(k) * smooth(1, 1 - 1.1 / RAMP.wide, Math.abs(u) - 0.001) + 0.05, k * RAMP.long);
    uv.setXY(i, 0.5 - u / 2, k);
  }
  // It lies face up after having been a wall.
  const index = top.index!;
  for (let i = 0; i < index.count; i += 3) { const a = index.getX(i); index.setX(i, index.getX(i + 1)); index.setX(i + 1, a); }
  top.computeVertexNormals();
  const t = wordsOn(512, 512, x => {
    x.fillStyle = '#f7ece2';
    x.fillRect(0, 0, 512, 512);
    const roll = luck(5);
    for (let r = 0; r < 10; r++) for (let c = -1; c < 7; c++) {
      const v = 226 + roll() * 26;
      x.fillStyle = `rgb(${v}, ${v - 9}, ${v - 17})`;
      x.fillRect(c * 80 + (r % 2) * 40 + 2, r * 51 + 2, 76, 47);
    }
    x.fillStyle = '#e4572e';
    for (const y of [372, 236, 100]) { x.beginPath(); x.moveTo(256, y - 62); x.lineTo(372, y + 34); x.lineTo(372, y + 82); x.lineTo(256, y - 8); x.lineTo(140, y + 82); x.lineTo(140, y + 34); x.fill(); }
    for (let i = 0; i < 16; i++) for (const c of [0, 478]) { x.fillStyle = i % 2 ? '#e4572e' : '#fffaf0'; x.fillRect(c, i * 32, 34, 32); }
  });
  const deck = new THREE.Mesh(top, new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }));
  deck.castShadow = deck.receiveShadow = true;
  g.add(deck);
  // Under its edge one sees the blocks that it is made of.
  const blocks = new THREE.Group();
  const roll = luck(3);
  const white = paint('#f3e2d6', { rough: 0.8 });
  for (let x = -5; x <= 5; x++) for (let y = 0; y < 2; y++) put(blocks, box(1.06, 0.82, 1.1, 0.1), white, { x: x * 1.1 + (y ? 0.3 : 0), y: 0.42 + y * 0.82, z: RAMP.long - 0.62 + roll() * 0.12, ry: (roll() - 0.5) * 0.1 });
  glue(blocks);
  g.add(blocks);
  return g;
}

/** Boards with arrows on the outer side of narrow bends. */
function makeBoards(springs: Springs): THREE.Group {
  const g = new THREE.Group();
  for (const way of [1, -1]) {
    const at: { s: number }[] = [];
    let last = -99;
    for (let s = 0; s < LENGTH; s++) {
      const p = laneAt(s);
      if (Math.sign(p.bend) !== way || Math.abs(p.bend) < 0.04 || s - last < 6.5) continue;
      last = s;
      at.push({ s });
    }
    const t = wordsOn(256, 128, x => {
      x.fillStyle = '#fff3df';
      x.fillRect(0, 0, 256, 128);
      x.fillStyle = way > 0 ? '#7b3fc4' : '#e4572e';
      // Seen from the lane, to the left is to the left.
      for (const c of [70, 150]) { const d = way > 0 ? -1 : 1; const m = way > 0 ? c + 18 : c + 20; x.beginPath(); x.moveTo(m + d * 34, 64); x.lineTo(m - d * 8, 14); x.lineTo(m - d * 38, 14); x.lineTo(m + d * 4, 64); x.lineTo(m - d * 38, 114); x.lineTo(m - d * 8, 114); x.fill(); }
    });
    const board = new THREE.PlaneGeometry(2.9, 1.45).translate(0, 1.55, 0.14);
    const back = box(3.05, 1.6, 0.22, 0.08).clone().translate(0, 1.55, 0);
    const foot = can(0.09, 0.09, 1, 6).clone().translate(0, 0.4, 0);
    const sets = [new THREE.InstancedMesh(board, new THREE.MeshStandardMaterial({ map: t, roughness: 0.7, emissive: '#fff', emissiveMap: t, emissiveIntensity: 0.16 }), at.length), new THREE.InstancedMesh(back, paint('#b98150'), at.length), new THREE.InstancedMesh(foot, paint(COLOURS.dark), at.length)];
    at.forEach(({ s }, i) => {
      const p = beside(s + 2, -way * (BANK + 0.4));
      // It looks at whoever comes, a little before the bend.
      const from = beside(s - 13, 0);
      springs.add(p.x, p.z, Math.atan2(from.x - p.x, from.z - p.z), sets, i, false);
    });
    for (const o of sets) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; g.add(o); }
  }
  return g;
}

/** Small flags on a string, from pole to pole behind the crowd. */
function bunting(land: Land, from: number, to: number, off: number): THREE.Group {
  const g = new THREE.Group();
  const poles = new THREE.Group();
  const posts = 6;
  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.Float32BufferAttribute([-0.34, 0, 0, 0.34, 0, 0, 0, -0.78, 0], 3));
  tri.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  tri.setAttribute('free', new THREE.Float32BufferAttribute([0, 0, 1], 1));
  const each = 11;
  const colours = [COLOURS.orange, '#fff3df', COLOURS.violet, COLOURS.amber, COLOURS.teal].map(c => new THREE.Color(c));
  const many = new THREE.InstancedMesh(tri, cloth(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 })), (posts - 1) * each);
  const line: THREE.Vector3[] = [];
  const top = (i: number) => { const p = beside(mix(from, to, i / (posts - 1)), off); return V(p.x, land.at(p.x, p.z) + 4.6 + Math.sin(i * 5) * 0.25, p.z); };
  for (let i = 0; i < posts; i++) {
    const a = top(i);
    put(poles, can(0.07, 0.1, 5, 7), paint('#b98150'), { x: a.x, y: a.y - 2.4, z: a.z, rz: Math.sin(i * 3) * 0.03 });
    if (i === posts - 1) break;
    const b = top(i + 1);
    const turn = Math.atan2(b.x - a.x, b.z - a.z) - Math.PI / 2;
    for (let k = 0; k <= each; k++) {
      const u = k / each;
      const p = a.clone().lerp(b, u);
      p.y -= Math.sin(Math.PI * u) * 1.05;
      line.push(p);
      if (k === each) continue;
      const m = a.clone().lerp(b, (k + 0.5) / each);
      m.y -= Math.sin((Math.PI * (k + 0.5)) / each) * 1.05;
      many.setMatrixAt(i * each + k, new THREE.Matrix4().compose(m, new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), turn), V(1, 1, 1)));
      many.setColorAt(i * each + k, colours[(i * each + k) % colours.length]);
    }
  }
  many.frustumCulled = false;
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), line.length * 2, 0.025, 3), paint(COLOURS.dark)), many);
  glue(poles);
  g.add(poles);
  return g;
}

/** What two of them hold up between them. */
export function makeBanner(text: string): THREE.Group {
  const g = new THREE.Group();
  const [w, h] = [6.4, 1.35];
  const t = wordsOn(1280, 270, x => {
    x.fillStyle = '#fff6e8';
    x.fillRect(0, 0, 1280, 270);
    x.strokeStyle = '#e4572e';
    x.lineWidth = 12;
    x.strokeRect(14, 14, 1252, 242);
    letters(x, text, [640, 142], 138, '#a52c08');
  });
  const sheet = new THREE.PlaneGeometry(w, h, 16, 3);
  const p = sheet.attributes.position as THREE.BufferAttribute;
  sheet.setAttribute('free', new THREE.BufferAttribute(new Float32Array(p.count).map((_, i) => Math.cos((p.getX(i) / w) * Math.PI) * 0.8), 1));
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) - Math.cos((p.getX(i) / w) * Math.PI) * 0.16);
  const m = new THREE.Mesh(sheet, cloth(new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, side: THREE.DoubleSide, emissive: '#fff', emissiveMap: t, emissiveIntensity: 0.12 })));
  m.position.y = 3.05;
  m.castShadow = true;
  g.add(m);
  for (const x of [-w / 2, w / 2]) put(g, can(0.05, 0.05, 3.9, 6), paint('#b98150'), { x, y: 1.95 });
  return g;
}

/** What Percival waves with. He has practised on a broom. */
export class StartFlag {
  group = new THREE.Group();
  private since = 99;
  constructor() {
    const c = wordsOn(128, 96, x => { for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { x.fillStyle = (i + j) % 2 ? '#3a2b38' : '#fff6e8'; x.fillRect(i * 32, j * 32, 32, 32); } });
    const sheet = new THREE.PlaneGeometry(1.5, 1.05, 6, 2).translate(0.78, 1.5, 0);
    const p = sheet.attributes.position as THREE.BufferAttribute;
    sheet.setAttribute('free', new THREE.BufferAttribute(new Float32Array(p.count).map((_, i) => p.getX(i) / 1.5), 1));
    const m = new THREE.Mesh(sheet, cloth(new THREE.MeshStandardMaterial({ map: c, side: THREE.DoubleSide, roughness: 0.8 })));
    m.castShadow = true;
    this.group.add(m);
    put(this.group, can(0.035, 0.035, 2.3, 6), paint(COLOURS.gold), { y: 0.95 });
  }
  /** In the right hand of whoever stands here. */
  at(x: number, y: number, z: number, turn: number) {
    this.group.position.set(x - Math.cos(turn) * 0.95, y + 1, z + Math.sin(turn) * 0.95);
    this.group.rotation.y = turn;
  }
  wave() { this.since = 0; }
  move(dt: number, time: number) {
    this.since += dt;
    const k = smooth(3.2, 2.2, this.since);
    this.group.rotation.z = Math.sin(time * 1.3) * 0.06 - 0.25 + k * (0.3 + Math.sin(this.since * 11) * 1.05);
  }
}

export class RaceTrack {
  group = new THREE.Group();
  /** flags and boards that bend when somebody drives over them */
  springs: Springs;
  flags: THREE.Group;
  arch: Arch;
  constructor(land: Land) {
    const wet = new THREE.Color('#c9cfe2');
    const swept = new THREE.Color('#a9b3cf');
    const lane = new THREE.Mesh(strip(land, 2, (s, k) => ({ off: -HALF - 0.5 + (k / 8) * (HALF * 2 + 1), y: 0.02, c: wet.clone().lerp(swept, 0.5 + 0.5 * Math.sin(k * 2.1 + s * 0.05) * (0.4 + noise(s * 0.2, k, 2))) }), 9), mirrorPaint());
    const side = new THREE.Mesh(banks(land), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, emissive: '#ffe6d4', emissiveIntensity: 0.06 }));
    const painted = new THREE.Mesh(kerbs(land), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    for (const m of [lane, side, painted]) { m.receiveShadow = true; m.frustumCulled = false; }
    lane.renderOrder = -1;
    side.castShadow = false;
    const line = new THREE.Group();
    for (let i = 0; i < 20; i++) for (let k = 0; k < 2; k++) {
      const p = beside(k * 0.75 - 0.75, -HALF + 0.37 + i * 0.74);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.75).rotateX(-Math.PI / 2), paint((i + k) % 2 ? '#33242f' : '#fff6e8', { rough: 0.6 }));
      m.position.set(p.x, land.at(p.x, p.z) + 0.05, p.z);
      m.rotation.y = p.turn;
      line.add(m);
    }
    glue(line);
    this.springs = new Springs(land);
    this.flags = makeFlags(this.springs);
    this.arch = new Arch(land, 2.5);
    this.group.add(lane, side, painted, line, this.flags, this.arch.group, makeRamp(land), makeBoards(this.springs), bunting(land, -34, 44, -BANK - 7.4));
  }
  light(n: number) { this.arch.light(n); }
  move(dt: number, time: number) {
    wind.value = time;
    this.springs.move(dt);
  }
  remove() {
    this.group.removeFromParent();
    this.group.traverse(o => { if (o instanceof THREE.InstancedMesh) o.dispose(); });
  }
}
