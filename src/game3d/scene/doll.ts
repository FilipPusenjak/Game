// A figure like a wooden toy: its joints, what it is made of, and what it holds. People, Percival and Biscuit are all built this way.
import * as THREE from 'three';
import looks from '../data/looks.json';
import { clamp, mix } from '../rules/noise';
import { blend, POSES, standing, type Stance } from './poses';
import { Piles, type Bit, type Painted, type Shape, type V3 } from './piles';

/** The joints that things hang on. */
export const BONE = { body: 0, torso: 1, head: 2, upL: 3, loL: 4, upR: 5, loR: 6, thL: 7, shL: 8, thR: 9, shR: 10, skirt: 11, item: 12, other: 13 } as const;
type Bone = (typeof BONE)[keyof typeof BONE];

// ---------- how somebody looks ----------

/** One entry of data/looks.json. The number is the same as for the little portraits, and decides skin, hair and glasses. */
export interface Look {
  look: number; suit: string; trim?: string; thing?: string; plays?: string;
  /** the building where they are mostly found */
  works?: string;
  tall?: number; wide?: number; age?: number; child?: number; mood?: number; beard?: boolean; glasses?: boolean; lips?: boolean;
  skin?: string; hair?: string; style?: string;
}
const SKIN = ['#f6d3b3', '#e9b88c', '#c98d5f', '#9a6240', '#6e4530'];
const HAIR = ['#3a2230', '#6b3e26', '#a4582b', '#d9a441', '#c9c3bd', '#1f2733', '#b3402a'];
const STYLES = ['short', 'long', 'cloud', 'bun', 'bald', 'puffs', 'spiky'];
export const lookOf = (id: string): Look => (looks as Record<string, Look>)[id] ?? { look: [...id].reduce((n, c) => n * 7 + c.charCodeAt(0), 3) % 1470, suit: '#1f8a9c' };
function read(l: Look) {
  const of = (list: string[], step: number) => list[Math.floor(l.look / step) % list.length];
  const extra = Math.floor(l.look / 1470) % 5;
  return {
    skin: l.skin ?? of(SKIN, 1), hair: l.hair ?? of(HAIR, 5), style: l.style ?? of(STYLES, 35),
    glasses: l.glasses ?? extra === 1, beard: l.beard ?? extra === 2, trim: l.trim ?? '#fffaf4', wide: l.wide ?? 1, age: l.age ?? 35,
  };
}

// ---------- pieces ----------

const shades = new Map<string, THREE.Color>();
const C = (hex: string) => { let c = shades.get(hex); if (!c) shades.set(hex, (c = new THREE.Color(hex))); return c; };
const INK = '#3a2b38';
const WHITE = '#fffaf4';
const GOLD = '#ffc54a';
interface How { at?: V3; rot?: V3; size?: number | V3; b?: string; glow?: number; rough?: number; metal?: number; taper?: number; half?: V3; round?: V3 | number; cut?: Bit['cut']; fine?: boolean; eye?: boolean }
const place = (at: V3 = [0, 0, 0], rot: V3 = [0, 0, 0], size: number | V3 = 1) =>
  new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), Array.isArray(size) ? new THREE.Vector3(...size) : new THREE.Vector3(size, size, size));

export interface Shade { bone: number; m: THREE.Matrix4 }
class Kit {
  bits: Bit[] = [];
  shades: Shade[] = [];
  add(shape: Shape, bone: Bone, color: string, h: How = {}) {
    this.bits.push({
      shape, bone, m: place(h.at, h.rot, h.size), a: C(color), b: C(h.b ?? color), more: [h.glow ?? 0, h.rough ?? 0.6, h.metal ?? 0, h.taper ?? 0],
      half: h.half ?? [0, 0, 0], round: typeof h.round === 'number' ? [h.round, h.round, h.round] : h.round ?? [1, 1, 1], cut: h.cut, fine: h.fine, eye: h.eye,
    });
  }
  ball(bone: Bone, color: string, at: V3, r: number | V3, h: How = {}) { this.add('soft', bone, color, { ...h, at, round: r }); }
  /** round and long, standing up */
  pill(bone: Bone, color: string, at: V3, r: number, long: number, h: How = {}) { this.add('soft', bone, color, { ...h, at, half: [0, long / 2, 0], round: r }); }
  can(bone: Bone, color: string, at: V3, r: number, high: number, h: How = {}) { this.add('soft', bone, color, { ...h, at, half: [0, high / 2 - high * 0.06, 0], round: [r, high * 0.06, r] }); }
  box(bone: Bone, color: string, at: V3, [w, h, d]: V3, r: number, x: How = {}) { this.add('soft', bone, color, { ...x, at, half: [w / 2 - r, h / 2 - r, d / 2 - r], round: r }); }
  ring(bone: Bone, color: string, at: V3, r: number | V3, h: How = {}) { this.add('ring', bone, color, { ...h, at, size: r }); }
  /** throws a shadow like an egg */
  shade(bone: Bone, at: V3, size: V3) { this.shades.push({ bone, m: place(at, [0, 0, 0], size) }); }
}

// ---------- the joints ----------

interface Frame {
  hips: number;
  shoulder: [number, number];
  neck: number;
  /** from the neck to the middle of the head, and how large the head is */
  head: [number, number];
  arm: [number, number];
  leg: [number, number] | null;
}
const PERSON: Frame = { hips: 0.8, shoulder: [0.345, 0.475], neck: 0.62, head: [0.37, 0.4], arm: [0.29, 0.35], leg: [0.33, 0.37] };
const BUTLER: Frame = { hips: 0.5, shoulder: [0.37, 0.98], neck: 1.2, head: [0.41, 1], arm: [0.4, 0.4], leg: null };
const TIN: Frame = { hips: 0.3, shoulder: [0, 0.5], neck: 1.14, head: [0.28, 1], arm: [0.1, 0.1], leg: null };

const [S, T, K, P, D, X, Y, Z] = Array.from({ length: 8 }, () => new THREE.Vector3());
const M = new THREE.Matrix4();
const E = new THREE.Euler();
const Q = new THREE.Quaternion();
const ONE = new THREE.Vector3(1, 1, 1);
/** A piece that hangs from "from" towards "to", with its front as near to "ahead" as it can be. */
function hang(out: THREE.Matrix4, from: THREE.Vector3, to: THREE.Vector3, ahead: THREE.Vector3) {
  Y.copy(from).sub(to).normalize();
  X.copy(Y).cross(ahead).normalize();
  Z.copy(X).cross(Y);
  out.makeBasis(X, Y, Z).setPosition(from);
}
/** Bends an arm or a leg so that its end comes to T. "pole" is where the elbow points. Leaves the end in T and the elbow in K. */
function bend(a: THREE.Matrix4, b: THREE.Matrix4, l1: number, l2: number, pole: THREE.Vector3, ahead: V3) {
  D.copy(T).sub(S);
  const d = clamp(D.length(), 0.08, l1 + l2 - 0.002);
  D.normalize();
  T.copy(S).addScaledVector(D, d);
  const k = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  P.copy(pole).addScaledVector(D, -pole.dot(D)).normalize();
  K.copy(S).addScaledVector(D, k).addScaledVector(P, Math.sqrt(Math.max(0, l1 * l1 - k * k)));
  P.set(...ahead);
  hang(a, S, K, P);
  hang(b, K, T, P);
}

export class Doll {
  bones = Array.from({ length: 14 }, () => new THREE.Matrix4());
  bits: Bit[] = [];
  shades: Shade[] = [];
  face: Painted = { faceA: [0, 0, 0.5, 0], faceB: [0, 0, 0, 0] };
  eyes = 1;
  /** where the hands are, seen from the hips */
  handL = new THREE.Vector3();
  handR = new THREE.Vector3();
  frame: Frame;
  /** a lamp in the hand: where it hangs on the "item" joint */
  lamp: { kind: 'lamp' | 'bigLamp' | 'orange' | 'blue'; y: number } | null = null;
  size: number;
  private wide: number;
  private dressed = '';
  private old = 0;
  private beard = 0;
  private holds: string | null = null;
  constructor(public kind: 'person' | 'biscuit' | 'percival', public look: Look) {
    this.frame = kind === 'person' ? { ...PERSON } : kind === 'percival' ? BUTLER : TIN;
    this.wide = look.wide ?? 1;
    this.size = kind === 'person' ? 1.12 * (look.tall ?? 1) : 1;
    if (kind !== 'person') return;
    this.frame.shoulder = [0.345 + (this.wide - 1) * 0.3, 0.475];
    if (look.child) {
      // Small people have large heads.
      this.size = 1.12 * (0.42 + look.child * 0.024);
      this.frame.head = [0.43, 0.52];
    }
    const r = read(look);
    this.old = clamp((r.age - 42) / 30);
    this.beard = r.beard ? 1 : 0;
  }

  /** Puts on a helmet or takes it off, and takes something into the hand. */
  dress(helmet: boolean, holds: string | null, pregnant = 0) {
    const key = `${helmet}${holds}${Math.round(pregnant * 30)}`;
    if (key === this.dressed) return;
    this.dressed = key;
    this.holds = holds;
    const kit = new Kit();
    this.lamp = null;
    if (this.kind === 'person') person(kit, this.look, helmet, pregnant, this.frame.head[1]);
    else if (this.kind === 'percival') percival(kit);
    else biscuit(kit);
    if (holds) this.take(kit, holds);
    this.bits = kit.bits;
    this.shades = kit.shades;
  }
  /** Other clothes. They are sewn when the next picture is painted. */
  wears(look: Look) { this.look = look; this.dressed = ''; }
  private take(k: Kit, what: string) {
    if (ITEMS[what]) ITEMS[what](k);
    if (what === 'lamp') this.lamp = { kind: what, y: -0.34 };
    if (what === 'bigLamp') this.lamp = { kind: what, y: -0.46 };
    if (what === 'orange' || what === 'blue') this.lamp = { kind: what, y: 1.12 };
  }

  /** Moves all joints to where this way of standing wants them. */
  pose(s: Stance) {
    const f = this.frame;
    const b = this.bones;
    const body = b[BONE.body];
    const flat = clamp(Math.max(Math.abs(s.over), Math.abs(s.roll)) / 1.2);
    const [hx, hy, hz] = [s.px, f.hips + (s.py - 0.8), s.pz];
    body.compose(D.set(hx, hy, hz), Q.setFromEuler(E.set(s.over, s.spin, s.roll, 'YXZ')), ONE);
    const torso = b[BONE.torso];
    torso.multiplyMatrices(body, M.makeRotationFromEuler(E.set(s.lean, s.twist, s.tilt, 'YXZ')));
    b[BONE.head].copy(torso).multiply(M.makeTranslation(0, f.neck, 0)).multiply(M.makeRotationFromEuler(E.set(s.nod, s.look, s.cock, 'YXZ'))).multiply(M.makeTranslation(0, f.head[0], 0)).multiply(M.makeScale(f.head[1], f.head[1], f.head[1]));
    // Arms. The hands are given for a person; whoever has longer arms reaches farther.
    const far = (f.arm[0] + f.arm[1]) / (PERSON.arm[0] + PERSON.arm[1]);
    for (const side of [1, -1]) {
      const l = side > 0;
      const e = l ? s.le : s.re;
      S.set(side * f.shoulder[0], f.shoulder[1], 0);
      T.set((l ? s.lx : s.rx) - side * PERSON.shoulder[0], (l ? s.ly : s.ry) - PERSON.shoulder[1], l ? s.lz : s.rz).multiplyScalar(far).add(S);
      const [u, lo] = l ? [b[BONE.upL], b[BONE.loL]] : [b[BONE.upR], b[BONE.loR]];
      bend(u, lo, f.arm[0], f.arm[1], Z.set(side * (0.3 + e), -0.35 - e * 0.2, -0.8 + e * 0.45).clone(), [0, 0.2, 1]);
      (l ? this.handL : this.handR).copy(T).applyMatrix4(M.copy(body).invert().multiply(torso));
      u.premultiply(torso);
      lo.premultiply(torso);
    }
    if (f.leg) {
      D.set(0, 0, 0);
      for (const side of [1, -1]) {
        const l = side > 0;
        S.set(side * 0.165 * mix(1, this.wide, 0.5), -0.06, 0);
        T.set(l ? s.ax : s.bx, l ? s.ay : s.by, l ? s.az : s.bz).sub(P.set(mix(hx, 0, flat), mix(hy, f.hips, flat), mix(hz, 0, flat)));
        const [u, lo] = l ? [b[BONE.thL], b[BONE.shL]] : [b[BONE.thR], b[BONE.shR]];
        const mid = D.clone();
        bend(u, lo, f.leg[0], f.leg[1], Z.set(side * 0.16, 0.05, 1).clone(), [side * 0.12, 0.3, 1]);
        D.copy(mid).add(K);
        u.premultiply(body);
        lo.premultiply(body);
      }
      // A coat follows both knees.
      T.copy(D).multiplyScalar(0.5).normalize().lerp(P.set(0, -1, 0), 0.25);
      S.set(0, 0, 0);
      hang(b[BONE.skirt], S, T, P.set(0, 0.3, 1));
      b[BONE.skirt].premultiply(body);
    }
    this.hold(s);
    this.face.faceA = [clamp(s.shut), s.brow, s.smile, s.open];
    this.face.faceB = [0, 0, this.beard, this.old];
    this.eyes = s.eyes;
  }

  /** Where the thing in the hand is now. */
  private hold(s: Stance) {
    const what = this.holds;
    if (!what) return;
    const item = this.bones[BONE.item];
    const body = this.bones[BONE.body];
    const [l, r] = [this.handL, this.handR];
    if (what === 'box' || what === 'bowl' || what === 'baby') item.makeRotationX(what === 'baby' ? 0 : s.lean * 0.5).setPosition((l.x + r.x) / 2, (l.y + r.y) / 2, (l.z + r.z) / 2);
    else if (what === 'broom' && l.z > 0.2 && l.y > r.y + 0.15) hang(item, l, r, P.set(0, 0.3, 1));
    else if (what === 'accordion') {
      X.copy(l).sub(r);
      const w = X.length() / 0.6;
      X.normalize();
      Z.set(0, 0.1, 1);
      Y.copy(Z).cross(X).normalize();
      Z.copy(X).cross(Y);
      item.makeBasis(X, Y, Z).scale(D.set(w, 1, 1)).setPosition((l.x + r.x) / 2, (l.y + r.y) / 2, (l.z + r.z) / 2);
    } else if (what === 'violin') {
      item.copy(body).invert().multiply(this.bones[BONE.torso]).multiply(M.makeRotationFromEuler(E.set(0.15, 0.55, -0.1))).multiply(M.makeTranslation(0.1, 0.63, 0.42));
      const o = this.bones[BONE.other];
      // The bow lies across the strings, in the right hand.
      hang(o, r, P.set(l.x * 0.6 + 0.1, l.y + 0.16, l.z + 0.02), D.set(0, 1, 0));
      o.premultiply(body);
    } else if (what === 'drum') item.copy(body).invert().multiply(this.bones[BONE.torso]);
    else if (what === 'trumpet') { item.copy(this.bones[BONE.head]); return; }
    // A broom that nobody uses stands on the ground.
    else if (what === 'broom') item.makeTranslation(r.x, Math.max(r.y, 1.5 - this.frame.hips - s.py + 0.8), r.z);
    else item.makeRotationX(what === 'orange' || what === 'blue' ? 0.06 : 0).setPosition(r);
    item.premultiply(body);
  }
}

// ---------- people ----------

function person(k: Kit, l: Look, helmet: boolean, pregnant: number, headSize: number) {
  const { skin, hair, style, glasses, beard, trim, wide, age } = read(l);
  const B = BONE;
  const w = wide;
  const thing = l.thing ?? '';
  const coat = thing === 'coat';
  const grey = age > 62 && !l.hair ? '#d8d3ce' : hair;
  const light = new THREE.Color(l.suit).getHSL({ h: 0, s: 0, l: 0 }).l > 0.8;
  const gloves = helmet ? (coat ? '#53268c' : thing === 'scarf' ? trim : light ? '#8fc9c2' : '#fbf0e2') : skin;
  const boots = coat ? GOLD : light ? '#8a7f8c' : INK;
  const stripe = thing === 'stripes' ? trim : l.suit;
  k.add('torso', B.torso, l.suit, { b: trim, size: [w, 1, mix(1, w, 0.8)], rough: 0.72 });
  k.shade(B.torso, [0, 0.23, 0], [0.37 * w, 0.43, 0.33 * w]);
  for (const [u, lo] of [[B.upL, B.loL], [B.upR, B.loR]] as const) {
    k.add('limb', u, l.suit, { b: stripe, size: [0.128, 0.29, 0.128], rough: 0.72 });
    k.add('arm', lo, l.suit, { b: gloves, rough: 0.72 });
    k.shade(u, [0, -0.15, 0], [0.13, 0.22, 0.13]);
    k.shade(lo, [0, -0.2, 0], [0.13, 0.27, 0.13]);
  }
  const trousers = coat ? '#53268c' : l.suit;
  for (const [u, lo] of [[B.thL, B.shL], [B.thR, B.shR]] as const) {
    k.add('limb', u, trousers, { b: stripe === l.suit ? trousers : stripe, size: [0.158, 0.33, 0.158], rough: 0.72 });
    k.add('boot', lo, trousers, { b: boots, rough: coat ? 0.3 : 0.6, metal: coat ? 0.3 : 0 });
    k.shade(u, [0, -0.17, 0], [0.16, 0.25, 0.16]);
    k.shade(lo, [0, -0.24, 0.03], [0.17, 0.27, 0.2]);
  }
  if (pregnant > 0.02) k.ball(B.torso, l.suit, [0, 0.14, 0.2 + pregnant * 0.06], [0.2 + pregnant * 0.11, 0.2 + pregnant * 0.12, 0.16 + pregnant * 0.16], { rough: 0.72 });

  // The head
  k.add('head', B.head, skin, { b: grey, glow: helmet ? 0.34 : 0.1, rough: 0.5, metal: l.lips ? 1 : 0, taper: l.child ? 1.22 : 1 });
  hairOn(k, style, grey, helmet);
  if (beard) {
    k.ball(B.head, grey, [0, -0.86, 0.42], [0.5, 0.34, 0.46], { rough: 0.85 });
    for (const s of [-1, 1]) k.ball(B.head, grey, [s * 0.17, -0.41, 0.95], [0.2, 0.07, 0.09], { rot: [0, s * 0.2, -s * 0.28], rough: 0.85, fine: true });
  }
  if (glasses) {
    for (const s of [-1, 1]) k.ring(B.head, INK, [s * 0.37, -0.05, 0.965], [0.235, 0.235, 0.26], { rot: [0, s * 0.24, 0], rough: 0.3 });
    k.pill(B.head, INK, [0, -0.03, 1.02], 0.032, 0.14, { rot: [0, 0, Math.PI / 2], fine: true });
  }
  if (coat) for (const s of [-1, 1]) k.ball(B.head, GOLD, [s * 1.05, -0.38, 0.02], [0.09, 0.12, 0.09], { rough: 0.25, metal: 0.4 });

  if (helmet && coat) {
    // A lady does not press her hair into a helmet. She has a bubble.
    k.add('glass', B.head, WHITE, { at: [0, 0.24, -0.06], size: 1.66, taper: 1 });
  } else if (helmet) {
    const big = 1.42;
    k.add('helmet', B.head, l.suit, { b: l.trim ?? '#3a2b38', size: big, rough: 0.42 });
    k.add('glass', B.head, WHITE, { size: big * 1.01 });
    k.box(B.torso, '#fbf0e2', [0, 0.26, -0.43 - (w - 1) * 0.25], [0.56, 0.68, 0.3], 0.12, { rough: 0.5 });
    k.pill(B.torso, l.suit, [0, 0.52, -0.46 - (w - 1) * 0.25], 0.085, 0.3, { rot: [0, 0, Math.PI / 2], rough: 0.72, fine: true });
    if (!['cook', 'cross', 'stripes'].includes(thing)) k.box(B.torso, '#ffb52e', [0.1, 0.33, 0.325 * mix(1, w, 0.8)], [0.2, 0.13, 0.08], 0.03, { glow: 0.35, fine: true });
    k.shade(B.torso, [0, 0.27, -0.4], [0.26, 0.32, 0.18]);
  }
  k.shade(B.head, [0, coat ? 0.15 : 0, 0], helmet && !coat ? [1.38, 1.38, 1.38] : [1.05, coat ? 1.3 : 1.05, 1.05]);
  THINGS[thing]?.(k, { helmet, suit: l.suit, trim, w, top: helmet ? 1.42 : 1.06, headSize });
}

function hairOn(k: Kit, style: string, color: string, helmet: boolean) {
  const H = BONE.head;
  const cap = (front: number, side: number, back: number, puff: number) => k.add('hair', H, color, { cut: [front, side, back, puff], rough: 0.8 });
  const more: How = { rough: 0.8 };
  if (style === 'short') {
    cap(0.5, -0.02, -0.5, 0.11);
    k.ball(H, color, [0.3, 0.72, 0.62], [0.42, 0.2, 0.26], { ...more, rot: [0.5, 0.35, -0.35] });
  } else if (style === 'long') {
    cap(0.5, -0.35, -0.9, 0.13);
    k.add('soft', H, color, { ...more, at: [0, helmet ? -0.35 : -0.6, -0.62], half: [0.45, helmet ? 0.1 : 0.34, 0], round: [0.34, 0.4, 0.28] });
    for (const s of [-1, 1]) k.ball(H, color, [s * 0.9, -0.42, 0.1], [0.17, helmet ? 0.42 : 0.6, 0.26], { ...more, rot: [0, 0, s * 0.06] });
  } else if (style === 'cloud') {
    cap(0.46, 0.0, -0.55, helmet ? 0.3 : 0.46);
    if (!helmet) for (const [x, y, z] of [[0.62, 0.95, 0.35], [-0.66, 0.92, 0.3], [0, 1.24, 0.1], [1.12, 0.42, -0.1], [-1.12, 0.42, -0.12], [0.55, 0.9, -0.75], [-0.5, 0.95, -0.75]]) k.ball(H, color, [x, y, z], 0.42, { ...more, fine: true });
  } else if (style === 'bun') {
    cap(0.5, -0.1, -0.6, 0.1);
    k.ball(H, color, helmet ? [0, 0.72, -0.78] : [0, 1.2, -0.3], helmet ? 0.28 : 0.37, more);
  } else if (style === 'puffs') {
    cap(0.46, 0, -0.55, 0.1);
    for (const s of [-1, 1]) k.ball(H, color, helmet ? [s * 0.98, 0.3, -0.35] : [s * 1.12, 0.36, -0.25], helmet ? 0.28 : 0.42, more);
  } else if (style === 'spiky') {
    cap(0.48, 0.08, -0.45, 0.09);
    for (const [x, y, z, r] of [[0, 1, 0.5, 1], [0.5, 0.9, 0.35, 1], [-0.5, 0.9, 0.35, 1], [0.28, 1.1, -0.1, 1.1], [-0.3, 1.1, -0.1, 1.1], [0, 0.95, -0.55, 1]]) k.add('soft', H, color, { ...more, at: [x, y, z], rot: [z * 0.9, 0, -x * 0.9], half: [0, 0.08, 0], round: [0.24 * r, helmet ? 0.12 : 0.24, 0.24 * r], taper: -0.72 });
  } else if (style === 'twist') {
    cap(0.5, 0.02, -0.55, 0.15);
    for (const [x, y, z, r] of [[0.02, 0.98, -0.28, 0.56], [0.1, 1.24, -0.24, 0.42], [0, 1.45, -0.16, 0.28]]) k.ball(H, color, [x, y, z], [r, r * 0.62, r], { ...more, rot: [0.15, 0, -0.28] });
    k.ball(H, GOLD, [0.5, 1.02, 0.1], 0.09, { rough: 0.25, metal: 0.4 });
  }
}

interface Wears { helmet: boolean; suit: string; trim: string; w: number; top: number; headSize: number }
/** What one knows them by from far away. */
const THINGS: Record<string, (k: Kit, x: Wears) => void> = {
  // The commander: white stripes on arms and legs, and a star.
  stripes: (k, { trim, w }) => { k.ball(BONE.torso, trim, [-0.15, 0.36, 0.3 * w], [0.075, 0.075, 0.04], { fine: true }); },
  // The engineer: pockets full of tools, a spanner on the back, a lamp on the helmet.
  tools: (k, { helmet, trim, w }) => {
    for (const s of [-1, 1]) k.box(BONE.torso, trim, [s * 0.33 * w, 0.0, 0.17], [0.17, 0.2, 0.15], 0.05);
    if (!helmet) { k.pill(BONE.head, trim, [1.0, 0.18, 0.15], 0.05, 0.6, { rot: [1.2, 0, 0], fine: true }); return; }
    k.pill(BONE.torso, '#8d8790', [0.2, 0.55, -0.66], 0.045, 0.6, { rot: [0, 0, -0.42], metal: 0.5, rough: 0.35 });
    k.ring(BONE.torso, '#8d8790', [0.37, 0.89, -0.66], [0.11, 0.11, 0.3], { metal: 0.5, rough: 0.35 });
    k.can(BONE.head, INK, [0, 1.38, 0.34], 0.22, 0.16, { rot: [0.25, 0, 0] });
    k.ball(BONE.head, '#ffe2a0', [0, 1.46, 0.48], [0.2, 0.2, 0.16], { glow: 0.9 });
  },
  // The gardener carries a small garden.
  plant: (k, { helmet, w }) => {
    if (!helmet) { k.ball(BONE.torso, '#7cc04a', [-0.15, 0.44, 0.33 * w], [0.05, 0.11, 0.04], { rot: [0, 0, 0.4] }); k.ball(BONE.torso, '#4f9a3f', [-0.1, 0.43, 0.34 * w], [0.05, 0.1, 0.04], { rot: [0, 0, -0.5] }); return; }
    k.can(BONE.torso, '#c9603a', [0, 0.72, -0.46], 0.2, 0.26, { taper: 0.25 });
    for (const [x, y, z, r, c] of [[0, 0.98, -0.46, 0.17, '#6fb04a'], [0.15, 1.08, -0.5, 0.15, '#8cc452'], [-0.15, 1.1, -0.48, 0.15, '#4f9a3f'], [0, 1.26, -0.5, 0.15, '#8cc452']] as const) k.ball(BONE.torso, c, [x, y, z], [r, r * 0.9, r], { rough: 0.8 });
    k.ball(BONE.torso, '#ff7a4a', [0.06, 1.42, -0.48], 0.075);
    k.shade(BONE.torso, [0, 1.02, -0.47], [0.24, 0.38, 0.2]);
  },
  cross: (k, { helmet, trim, suit, w }) => {
    const red = trim === WHITE ? WHITE : trim;
    const at = (b: Bone, p: V3, s: number) => { k.box(b, red, p, [s, s * 0.34, 0.06], 0.025); k.box(b, red, p, [s * 0.34, s, 0.06], 0.025); };
    at(BONE.torso, [-0.14, 0.35, 0.3 * w], 0.2);
    if (helmet) at(BONE.torso, [0, 0.27, -0.58 - (w - 1) * 0.25], 0.36);
    if (!helmet && suit === WHITE) { k.ring(BONE.torso, INK, [0, 0.5, 0.06], [0.24, 0.24, 0.12], { rot: [1.2, 0, 0], fine: true }); k.can(BONE.torso, '#a9a5a8', [0.1, 0.24, 0.36], 0.06, 0.05, { rot: [1.5, 0, 0], metal: 0.5, fine: true }); }
  },
  // Whoever was asleep: striped pyjamas, and a nightcap over everything.
  night: (k, { trim, suit, w, top }) => {
    for (const y of [0.1, 0.3]) k.ring(BONE.torso, trim, [0, y, 0], [0.37 * w, 0.325 * w, 0.24], { rot: [Math.PI / 2, 0, 0] });
    const r = top * 0.82;
    k.ring(BONE.head, WHITE, [0, top * 0.56, -0.1], [r, r, 1.5], { rot: [Math.PI / 2 + 0.16, 0, 0], rough: 0.95 });
    for (const [x, y, z, q, c] of [[0, 0.78, -0.14, 0.78, suit], [0.06, 1.16, -0.2, 0.56, trim], [0.3, 1.44, -0.3, 0.38, suit], [0.66, 1.46, -0.4, 0.26, trim]] as const) k.ball(BONE.head, c, [x * top * 0.8, y * top * 0.9, z * top], [q * r * 1.15, q * r * 0.95, q * r * 1.15], { rough: 0.9 });
    k.ball(BONE.head, WHITE, [1.0 * top * 0.8, 1.2 * top * 0.9, -0.46 * top], 0.27, { rough: 1 });
    k.shade(BONE.head, [0.1, top * 1.1, -0.15], [0.62, 0.6, 0.62]);
  },
  // The cook never takes off the hat. Not even for the helmet.
  cook: (k, { w, top }) => {
    const r = top > 1.2 ? 1 : 0.86;
    k.can(BONE.head, WHITE, [0, top + 0.08, -0.08], 0.62 * r, 0.42, { rot: [-0.08, 0, 0], rough: 0.8 });
    for (const [x, y, z, q] of [[0, 0.52, -0.1, 0.56], [0.42, 0.42, 0.08, 0.42], [-0.42, 0.42, 0.06, 0.42], [0.1, 0.44, 0.34, 0.4], [-0.05, 0.42, -0.5, 0.44]]) k.ball(BONE.head, WHITE, [x * r, top + y, z * r], [q * r, q * 0.8, q * r], { rough: 0.85 });
    k.add('soft', BONE.torso, WHITE, { at: [0, 0.13, 0.27 * w], rot: [-0.05, 0, 0], half: [0.11 * w, 0.17, 0], round: [0.07, 0.07, 0.09], rough: 0.85 });
    k.add('soft', BONE.torso, WHITE, { at: [0, -0.13, 0.27 * w], rot: [-0.1, 0, 0], half: [0.19 * w, 0.14, 0], round: [0.08, 0.1, 0.085], rough: 0.85 });
    k.shade(BONE.head, [0, top + 0.35, -0.08], [0.72, 0.5, 0.72]);
  },
  // The geologist: a hammer as long as an arm, and a map.
  pick: (k, { helmet, trim }) => {
    if (!helmet) { k.ring(BONE.head, trim, [0, 0.42, 0], [1.02, 1.02, 0.7], { rot: [Math.PI / 2 - 0.1, 0, 0] }); k.ball(BONE.head, '#ffe2a0', [0, 0.5, 1.0], [0.16, 0.16, 0.1], { glow: 0.7 }); return; }
    k.pill(BONE.torso, '#b98d6c', [0.04, 0.46, -0.66], 0.045, 1.0, { rot: [0, 0, 0.62] });
    k.box(BONE.torso, '#5b5160', [-0.27, 0.9, -0.66], [0.5, 0.15, 0.15], 0.06, { rot: [0, 0, 0.62], metal: 0.5, rough: 0.4 });
    k.pill(BONE.torso, WHITE, [0.1, 0.68, -0.44], 0.09, 0.34, { rot: [0, 0, Math.PI / 2] });
    k.shade(BONE.torso, [-0.2, 0.8, -0.66], [0.3, 0.2, 0.1]);
  },
  // The radio: headphones and something that listens.
  radio: (k, { helmet, trim, top }) => {
    for (const s of [-1, 1]) k.can(BONE.head, INK, [s * (top + 0.04), -0.1, -0.05], 0.34, 0.24, { rot: [0, 0, Math.PI / 2] });
    if (!helmet) { k.ring(BONE.head, INK, [0, 0.0, -0.1], [1.14, 1.16, 0.6], {}); return; }
    k.pill(BONE.head, '#a9a5a8', [1.35, 0.95, -0.25], 0.045, 1.9, { rot: [-0.12, 0, -0.14], metal: 0.5 });
    k.ball(BONE.head, trim, [1.5, 1.95, -0.37], 0.14, { glow: 1.6 });
  },
  // The welder: a mask, pushed up.
  mask: (k, { top, trim }) => {
    const r = top > 1.2 ? 1 : 0.76;
    k.box(BONE.head, trim, [0, top * 0.94, top * 0.52], [1.5 * r, 1.1 * r, 0.26], 0.12, { rot: [-1.02, 0, 0], rough: 0.45 });
    k.box(BONE.head, '#ffb52e', [0, top * 0.99 + 0.1, top * 0.52 + 0.1], [0.84 * r, 0.3 * r, 0.14], 0.05, { rot: [-1.02, 0, 0], glow: 0.3, rough: 0.2 });
    k.shade(BONE.head, [0, top, top * 0.5], [0.7, 0.3, 0.5]);
  },
  bees: (k, { trim, w, top }) => {
    for (const y of [0.18, 0.36]) k.ring(BONE.torso, trim, [0, y, 0], [0.375 * w, 0.33 * w, 0.3], { rot: [Math.PI / 2, 0, 0] });
    k.can(BONE.head, '#efd9a0', [0, top * 0.78, -0.05], top * 1.12, 0.1, { rough: 0.9 });
    k.ball(BONE.head, '#efd9a0', [0, top * 0.86, -0.05], [top * 0.62, 0.42, top * 0.62], { rough: 0.9 });
  },
  gloves: k => { for (const b of [BONE.loL, BONE.loR] as const) k.ball(b, '#ffb52e', [0, -0.38, 0.01], [0.17, 0.2, 0.19]); },
  late: (k, { trim, w }) => { k.box(BONE.torso, trim, [0.38 * w, -0.06, 0.02], [0.16, 0.3, 0.34], 0.06); k.ring(BONE.torso, trim, [0, 0.27, 0], [0.43 * w, 0.43, 0.3], { rot: [0, Math.PI / 2 - 0.1, 0.0] }); },
  // The pilot: one thick orange ring, and a scarf.
  scarf: (k, { trim }) => {
    k.ring(BONE.torso, trim, [0, 0.3, 0], [0.39, 0.34, 0.62], { rot: [Math.PI / 2, 0, 0] });
    k.ring(BONE.torso, trim, [0, 0.58, 0], [0.24, 0.23, 0.55], { rot: [Math.PI / 2, 0, 0] });
    k.box(BONE.torso, trim, [0.2, 0.5, -0.46], [0.16, 0.05, 0.5], 0.02, { rot: [0.35, 0.3, 0] });
  },
  // Augusta Vane: a very good coat.
  coat: (k, { w }) => {
    const V = '#7b3fc4';
    const fur = '#fbf6ff';
    k.add('soft', BONE.skirt, V, { at: [0, -0.28, 0], half: [0, 0.29, 0], round: [0.44 * w, 0.06, 0.4 * w], taper: -0.24, rough: 0.72 });
    k.add('soft', BONE.skirt, GOLD, { at: [0, -0.59, 0], half: [0, 0.015, 0], round: [0.55 * w, 0.025, 0.5 * w], rough: 0.35, metal: 0.3 });
    k.box(BONE.skirt, '#53268c', [0, -0.28, 0.41 * w], [0.035, 0.56, 0.03], 0.012, { rot: [-0.16, 0, 0] });
    for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283 + 0.35; k.ball(BONE.torso, fur, [Math.sin(a) * 0.25, 0.545 - Math.cos(a) * 0.05, Math.cos(a) * 0.23], [0.125, 0.115, 0.125], { rough: 1 }); }
    for (let i = 0; i < 3; i++) k.ball(BONE.torso, GOLD, [0.07, 0.38 - i * 0.14, 0.325 * w + (i === 1 ? 0.015 : 0)], [0.042, 0.042, 0.03], { rough: 0.25, metal: 0.4 });
    for (const b of [BONE.loL, BONE.loR] as const) k.ball(b, fur, [0, -0.235, 0], [0.18, 0.085, 0.18], { rough: 1 });
    k.ring(BONE.torso, GOLD, [0, 0.055, 0], [0.4 * w, 0.35 * w, 0.42], { rot: [Math.PI / 2, 0, 0], rough: 0.35, metal: 0.3 });
    k.ring(BONE.torso, GOLD, [0, 0.64, 0], [0.3, 0.29, 0.2], { rot: [Math.PI / 2, 0, 0], rough: 0.3, metal: 0.4 });
    k.shade(BONE.skirt, [0, -0.3, 0], [0.48, 0.34, 0.44]);
  },
};

// ---------- things to hold ----------

const LAMP_WHITE = '#ffe9b8';
function lantern(k: Kit, y: number, r: number, light: string, trim: string, glow: number) {
  const I = BONE.item;
  k.ball(I, light, [0, y, 0], [r, r * 1.05, r], { glow, rough: 0.4 });
  k.can(I, trim, [0, y + r * 1.02, 0], r * 0.72, r * 0.5, { rough: 0.4, taper: -0.3 });
  k.can(I, trim, [0, y - r * 1.0, 0], r * 0.78, r * 0.34, { rough: 0.4 });
  k.ring(I, trim, [0, y, 0], [r * 1.06, r * 1.06, r * 0.7], { rough: 0.4, fine: true });
}
const ITEMS: Record<string, (k: Kit) => void> = {
  lamp: k => { k.ring(BONE.item, INK, [0, -0.07, 0], [0.085, 0.1, 0.1], { fine: true }); lantern(k, -0.34, 0.145, LAMP_WHITE, INK, 2.2); },
  bigLamp: k => { k.ring(BONE.item, GOLD, [0, -0.08, 0], [0.12, 0.13, 0.14], { metal: 0.3 }); lantern(k, -0.46, 0.24, '#ffcf78', GOLD, 2.6); k.shade(BONE.item, [0, -0.46, 0], [0.24, 0.32, 0.24]); },
  orange: k => sign(k, '#ff6a10'),
  blue: k => sign(k, '#1e8cff'),
  broom: k => {
    // Upper end at the upper hand, and the bristles on the ground.
    k.pill(BONE.item, '#c99a5e', [0, -0.42, 0], 0.036, 1.5);
    k.can(BONE.item, GOLD, [0, -1.16, 0], 0.07, 0.12, { rough: 0.35, metal: 0.3 });
    k.add('soft', BONE.item, '#e8b95a', { at: [0, -1.34, 0], half: [0.1, 0.12, 0], round: [0.09, 0.05, 0.09], taper: -0.42, rough: 0.95 });
    k.shade(BONE.item, [0, -0.42, 0], [0.05, 0.8, 0.05]);
    k.shade(BONE.item, [0, -1.3, 0], [0.22, 0.2, 0.12]);
  },
  bowl: k => {
    k.can(BONE.item, '#fffaf4', [0, 0.03, 0], 0.19, 0.17, { taper: 0.38, rough: 0.35 });
    k.can(BONE.item, '#e4572e', [0, 0.075, 0], 0.225, 0.07, { rough: 0.35 });
    k.can(BONE.item, '#d98a2a', [0, 0.108, 0], 0.205, 0.03, { rough: 0.3 });
  },
  suitcase: k => {
    k.ring(BONE.item, GOLD, [0, -0.04, 0], [0.1, 0.07, 0.14], { metal: 0.3, fine: true });
    k.box(BONE.item, '#53268c', [0, -0.34, 0], [0.24, 0.48, 0.66], 0.07, { rough: 0.5 });
    for (const s of [-1, 1]) k.box(BONE.item, GOLD, [0, -0.34, s * 0.2], [0.26, 0.5, 0.06], 0.02, { rough: 0.35, metal: 0.3 });
    k.shade(BONE.item, [0, -0.34, 0], [0.14, 0.27, 0.36]);
  },
  box: k => {
    k.box(BONE.item, '#fbf0e2', [0, 0.08, 0.04], [0.56, 0.5, 0.5], 0.07);
    k.box(BONE.item, '#e4572e', [0, 0.08, 0.04], [0.16, 0.52, 0.52], 0.04);
    k.shade(BONE.item, [0, 0.08, 0.04], [0.33, 0.3, 0.3]);
  },
  baby: k => {
    k.add('soft', BONE.item, '#fffaf4', { at: [0, 0.06, 0], rot: [0, 0, Math.PI / 2 - 0.25], half: [0, 0.14, 0], round: [0.14, 0.14, 0.14], rough: 0.9 });
    k.ball(BONE.item, '#e9b88c', [0.24, 0.15, 0.03], 0.115);
    k.ball(BONE.item, '#ffb52e', [0.27, 0.18, -0.01], [0.125, 0.125, 0.12], { rough: 0.9 });
  },
  violin: k => {
    const I = BONE.item;
    k.ball(I, '#a4501e', [0, 0, 0.02], [0.15, 0.055, 0.14], { rough: 0.3 });
    k.ball(I, '#a4501e', [0, 0, 0.2], [0.115, 0.05, 0.12], { rough: 0.3 });
    k.box(I, INK, [0, 0.03, 0.4], [0.045, 0.035, 0.46], 0.015, { rough: 0.3 });
    k.ball(I, '#a4501e', [0, 0.03, 0.65], 0.04, { fine: true });
    k.pill(BONE.other, '#e8cfa0', [0, -0.28, 0.02], 0.014, 0.78);
  },
  accordion: k => {
    for (const s of [-1, 1]) k.box(BONE.item, '#e4572e', [s * 0.27, 0, 0], [0.12, 0.42, 0.26], 0.04, { rough: 0.35 });
    for (let i = 0; i < 4; i++) k.box(BONE.item, i % 2 ? INK : WHITE, [-0.157 + i * 0.105, 0, 0], [0.075, 0.37 - (i % 2) * 0.05, 0.22 - (i % 2) * 0.04], 0.02);
    k.shade(BONE.item, [0, 0, 0], [0.34, 0.22, 0.14]);
  },
  drum: k => {
    k.can(BONE.item, '#e4572e', [0, 0.16, 0.5], 0.27, 0.28);
    for (const y of [0.04, 0.28]) k.can(BONE.item, WHITE, [0, y, 0.5], 0.285, 0.05);
    k.shade(BONE.item, [0, 0.16, 0.5], [0.27, 0.16, 0.27]);
  },
  trumpet: k => {
    k.pill(BONE.item, GOLD, [0, -0.5, 1.5], 0.05, 1.0, { rot: [Math.PI / 2, 0, 0], metal: 0.45, rough: 0.25 });
    k.add('soft', BONE.item, GOLD, { at: [0, -0.5, 2.2], rot: [Math.PI / 2, 0, 0], half: [0, 0.16, 0], round: [0.16, 0.03, 0.16], taper: 0.75, metal: 0.45, rough: 0.25 });
    k.ring(BONE.item, GOLD, [0, -0.66, 1.55], [0.16, 0.2, 0.2], { rot: [0, Math.PI / 2, 0], metal: 0.45, rough: 0.25 });
  },
  tool: k => { k.pill(BONE.item, '#a9a5a8', [0, 0.16, 0.05], 0.03, 0.3, { rot: [0.35, 0, 0], metal: 0.5, rough: 0.3, fine: true }); k.ring(BONE.item, '#a9a5a8', [0, 0.36, 0.12], [0.075, 0.075, 0.15], { metal: 0.5, rough: 0.3, fine: true }); },
};
/** A round lamp on a stick. Whoever carries it waits for the player. */
function sign(k: Kit, light: string) {
  k.pill(BONE.item, WHITE, [0, 0.38, 0], 0.036, 1.0);
  lantern(k, 1.12, 0.27, light, WHITE, 2.4);
  k.shade(BONE.item, [0, 1.12, 0], [0.27, 0.36, 0.27]);
}

// ---------- the robots ----------

function percival(k: Kit) {
  const B = BONE;
  const V = '#7b3fc4';
  const gold: How = { rough: 0.3, metal: 0.5 };
  const violet: How = { rough: 0.38 };
  k.can(B.body, GOLD, [0, -0.25, 0], 0.7, 0.35, { ...gold, taper: -0.12 });
  k.can(B.torso, V, [0, 0.55, 0], 0.42, 1.3, { ...violet, taper: -0.2 });
  for (let i = 0; i < 3; i++) k.ball(B.torso, GOLD, [0, 0.95 - i * 0.26, 0.345 + i * 0.045], [0.05, 0.05, 0.035], { ...gold, fine: true });
  k.ring(B.torso, GOLD, [0, 1.16, 0], [0.38, 0.38, 0.38], { ...gold, rot: [Math.PI / 2, 0, 0] });
  // A white shirt front and a bow tie, because one never knows who will come.
  k.add('soft', B.torso, WHITE, { at: [0, 0.94, 0.285], rot: [-0.1, 0, 0], half: [0.03, 0.12, 0], round: [0.11, 0.1, 0.06] });
  for (const s of [-1, 1]) k.ball(B.torso, INK, [s * 0.085, 1.12, 0.36], [0.085, 0.055, 0.045], { rot: [0, 0, s * 0.3] });
  k.add('soft', B.head, V, { round: [0.42, 0.39, 0.42], ...violet });
  for (const s of [-1, 1]) k.ball(B.head, '#ffe08a', [s * 0.16, 0.0, 0.37], 0.095, { glow: 1.1, eye: true });
  k.ring(B.head, GOLD, [0.16, 0, 0.395], [0.17, 0.17, 0.2], gold);
  k.pill(B.head, GOLD, [0.33, -0.19, 0.33], 0.012, 0.3, { ...gold, rot: [0, 0, -0.1], fine: true });
  k.can(B.head, INK, [0, 0.33, 0], 0.47, 0.07, { rough: 0.5 });
  k.can(B.head, INK, [0, 0.6, 0], 0.3, 0.52, { rough: 0.5, taper: 0.06 });
  k.can(B.head, GOLD, [0, 0.42, 0], 0.31, 0.11, gold);
  for (const [u, lo] of [[B.upL, B.loL], [B.upR, B.loR]] as const) {
    k.pill(u, GOLD, [0, -0.2, 0], 0.075, 0.38, gold);
    k.ball(u, V, [0, 0, 0], 0.13, violet);
    k.pill(lo, GOLD, [0, -0.17, 0], 0.065, 0.32, gold);
    k.can(lo, WHITE, [0, -0.3, 0], 0.095, 0.07);
    k.ball(lo, WHITE, [0, -0.41, 0], [0.115, 0.135, 0.12]);
    k.shade(u, [0, -0.2, 0], [0.09, 0.27, 0.09]);
    k.shade(lo, [0, -0.25, 0], [0.1, 0.27, 0.1]);
  }
  k.shade(B.body, [0, -0.42, 0], [0.84, 0.42, 0.84]);
  k.shade(B.torso, [0, 0.55, 0], [0.42, 0.72, 0.42]);
  k.shade(B.head, [0, 0, 0], [0.42, 0.39, 0.42]);
  k.shade(B.head, [0, 0.55, 0], [0.34, 0.38, 0.34]);
  k.shade(B.head, [0, 0.33, 0], [0.47, 0.07, 0.47]);
}
function biscuit(k: Kit) {
  const B = BONE;
  k.box(B.torso, '#ffb52e', [0, 0.65, 0], [1.15, 0.95, 0.95], 0.24);
  k.box(B.torso, '#fbf0e2', [0, 0.42, 0], [1.2, 0.2, 1], 0.09);
  k.box(B.torso, '#fffaf4', [0, 0.74, 0.47], [0.5, 0.3, 0.05], 0.02, { fine: true });
  for (let i = 0; i < 3; i++) k.ball(B.torso, ['#e4572e', '#1f8a9c', '#4f9a3f'][i], [-0.14 + i * 0.14, 0.74, 0.5], 0.045, { glow: 0.3, fine: true });
  for (const x of [-0.58, 0.58]) {
    k.box(B.body, INK, [x, 0, 0], [0.34, 0.56, 1.3], 0.165);
    for (const z of [-0.36, 0, 0.36]) k.can(B.body, '#fbf0e2', [x * 1.06, 0, z], 0.13, 0.32, { rot: [0, 0, Math.PI / 2], fine: true });
  }
  k.pill(B.head, '#a9a5a8', [0, -0.28, 0], 0.09, 0.2, { metal: 0.4 });
  k.add('soft', B.head, '#fbf0e2', { rot: [0, 0, Math.PI / 2], half: [0, 0.18, 0], round: 0.34 });
  k.can(B.head, INK, [0, 0, 0.31], 0.27, 0.16, { rot: [Math.PI / 2, 0, 0] });
  k.can(B.head, '#6fe2ff', [0, 0, 0.38], 0.17, 0.08, { rot: [Math.PI / 2, 0, 0], glow: 1.0, eye: true });
  k.ball(B.head, '#ffffff', [0.05, 0.06, 0.42], 0.035, { glow: 2, eye: true, fine: true });
  k.pill(B.head, '#a9a5a8', [0.3, 0.52, 0], 0.025, 0.5, { metal: 0.4 });
  k.ball(B.head, '#e4572e', [0.3, 0.8, 0], 0.09, { glow: 1.1 });
  k.shade(B.torso, [0, 0.6, 0], [0.62, 0.55, 0.52]);
  k.shade(B.head, [0, 0, 0], [0.52, 0.34, 0.34]);
  // The shapes that throw the shadow reach into the ground, or Biscuit seems to hover.
  for (const x of [-0.58, 0.58]) k.shade(B.body, [x, -0.2, 0], [0.24, 0.46, 0.84]);
}

// ---------- a single figure that belongs to something else, such as whoever drives the rover ----------

/** What others may do with a figure: read its place, and change how it stands. */
export interface Figure extends THREE.Group { userData: { [k: string]: unknown } }

const LOOSE = new THREE.Matrix4();
function single(kind: Doll['kind'], look: Look, high: number): Figure {
  const g = new THREE.Group() as Figure;
  const doll = new Doll(kind, look);
  const piles = new Piles(1);
  doll.dress(true, null);
  g.scale.setScalar(doll.size);
  g.add(piles.group);
  const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, high, 8), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.y = high / 2;
  g.add(hit);
  // Somebody else can hang things on the head.
  const head = new THREE.Group();
  head.matrixAutoUpdate = false;
  g.add(head);
  g.userData = {
    hit, head, doll, piles: piles.group,
    pose: (step: number, walks: number, what: string, time: number) => {
      const s = standing();
      POSES[POSES[what] ? what : ''](s, time, { on: time, own: 0.37, seat: 0.5 });
      if (walks > 0) {
        const r = standing();
        const c = Math.sin(step) * walks;
        r.az = c * 0.3; r.bz = -c * 0.3; r.lz = 0.1 - c * 0.3; r.rz = 0.1 + c * 0.3; r.lean = 0.1;
        blend(s, r, walks);
      }
      if (kind !== 'person') s.shut = Math.sin(time * 0.9) > 0.985 ? 1 : s.shut;
      doll.pose(s);
      head.matrix.copy(doll.bones[BONE.head]);
      if (!piles.group.visible) return;
      piles.begin();
      piles.add(LOOSE, doll.bones, doll.bits, doll.face, { shades: doll.shades, eyes: doll.eyes });
      piles.done();
    },
  };
  (g.userData.pose as (...a: unknown[]) => void)(0, 0, '', 0);
  return g;
}
/** Somebody in a space suit, 2.6 m tall with the helmet. */
export const makePerson = (suit: string, big = 1, look: Partial<Look> = {}): Figure => {
  const g = single('person', { ...lookOf('pilot'), thing: '', suit, ...look }, 2.4);
  g.scale.setScalar(1.12 * big);
  return g;
};
/** Biscuit, a tin on two tracks with one eye. */
export const makeBiscuit = () => single('biscuit', { look: 0, suit: '#ffb52e' }, 2.4);
/** Percival, who belongs to the other company: tall, violet, and very polite. */
export const makePercival = () => single('percival', { look: 0, suit: '#7b3fc4' }, 3);
