// The fall: from space to the ground of Mars, with one ship fewer at the end.
import * as THREE from 'three';
import { LIGHTS, U } from '../air';
import { Glows } from '../small';
import { dust, flame, lump, plasma, trail, type Puff } from '../fx';
import { Props, text, type Game, type Mission } from '../game';
import { clock } from '../hud';
import { clamp, dice, mix, smooth } from '../noise';
import { above, descend, DOWN, lands, mustBurn, newDescent, START, steerDown, type Descent } from '../rules/descent';
import { burn, FIRE, newFire, SEEN, steerFire, STILL, way, type Fire, type Hands } from '../rules/fire';
import { PAD } from '../rules/place';
import type { Scene } from '../script';
import { Ship } from '../ship';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const HEAD = Math.atan2(PAD.x - START.x, PAD.z - START.z);
const MIDDLE = 24;
/** Where the planned way through the fire is after so many seconds. It ends exactly where the long fall begins. */
function road(t: number): THREE.Vector3 {
  const q = 1 - t / FIRE.long;
  const left = FIRE.long * (92 * q + 520 * Math.max(0, q) ** 2.5);
  return V(START.x - Math.sin(HEAD) * left, START.y + FIRE.long * (q * 88 - 29 * q * q), START.z - Math.cos(HEAD) * left);
}
const course = (t: number) => road(t + 0.05).sub(road(t - 0.05)).normalize();
/** Turns a ship so that its dark side meets the air. "along" is where it flies, "tip" how far its nose is raised. */
function lay(o: THREE.Object3D, at: THREE.Vector3, along: THREE.Vector3, tip: number, roll = 0, lx = 0, lz = 0, middle = MIDDLE) {
  const side = V().crossVectors(UP, along).normalize();
  const up = V().crossVectors(along, side).normalize();
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(side.negate(), up, along.clone().negate()));
  o.quaternion.copy(q).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(tip, 0, 0))).premultiply(new THREE.Quaternion().setFromAxisAngle(along, roll));
  if (lx || lz) o.quaternion.premultiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(lz, 0, -lx)));
  o.position.copy(at).add(V(0, middle, 0)).sub(V(0, middle, 0).applyQuaternion(o.quaternion));
}
export type Phase = 'space' | 'fire' | 'descent' | 'down' | 'lost';

export class Fall implements Mission {
  phase: Phase = 'space';
  fire: Fire = newFire();
  s: Descent = newDescent(PAD);
  hull = 1;
  private props: Props;
  private ship: Ship;
  private amity: Ship;
  private halves: { ship: Ship; spin: THREE.Vector3; from: THREE.Vector3; drift: THREE.Vector3; roll: number }[] = [];
  private bits: { m: THREE.Mesh; size: number; from: THREE.Vector3; drift: THREE.Vector3 }[] = [];
  /** the burning fronts of all pieces, so that one sees them from afar */
  private heads = new Glows();
  private pieces: THREE.Group[] = [];
  private glow = plasma(0);
  private glow2 = plasma(0);
  private jets = [0, 1, 2].map(() => flame(70, 1.25));
  private t = 0;
  private off = V(0, 40, -120);
  private look = V(0, 0, 1);
  private fov = 50;
  private told = new Set<string>();
  private legs = 0;
  constructor(private g: Game, from: Phase = 'space') {
    const e = g.engine;
    this.props = new Props(e.scene);
    this.ship = new Ship('01', 'RESOLUTE', { legs: 'fold', dust: 0.05 });
    this.amity = new Ship('04', 'AMITY', { legs: false, dust: 0.05 });
    this.ship.stand(0);
    this.ship.group.add(this.glow);
    this.amity.group.add(this.glow2);
    this.jets.forEach((j, i) => { j.position.set(Math.sin(i * 2.094) * 1.45, 3.5, Math.cos(i * 2.094) * 1.45); j.visible = false; this.ship.group.add(j); });
    this.props.add(this.ship.group);
    this.props.add(this.amity.group);
    for (const [part, i] of [[[31, 99], 0], [[-99, 27], 1]] as [[number, number], number][]) {
      const h = new Ship('04', 'AMITY', { legs: false, dust: 0, lamps: false, part });
      h.heat.value.y = 1.15;
      h.group.visible = false;
      this.props.add(h.group);
      this.halves.push({ ship: h, spin: i ? V(0.5, 0.2, 0.9) : V(-0.7, 0.4, -0.5), from: V(i ? -4 : 5, i ? -14 : 12, i ? -20 : 14), drift: i ? V(-7, -11, -50) : V(9, 4, -38), roll: 0 });
    }
    const r = dice(12);
    for (let i = 0; i < 26; i++) {
      const size = r() ** 2.4;
      const m = trail(90 + size * 330, 0.4 + size * 2.6, 0.45 + size * 0.5);
      m.visible = false;
      this.props.add(m);
      this.bits.push({ m, size, from: V((r() - 0.5) * 20, (r() - 0.5) * 34, (r() - 0.5) * 30), drift: V((r() - 0.5) * 40, (r() - 0.62) * 34, -25 - r() * 70) });
    }
    // The pieces that cross the way: a lump of hull in front, and fire behind it.
    for (const p of this.fire.pieces) {
      const o = new THREE.Group();
      const body = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), lump());
      const q = body.geometry.getAttribute('position') as THREE.BufferAttribute;
      const k = dice(p.seed);
      const seen = new Map<string, number>();
      for (let i = 0; i < q.count; i++) { const key = [q.getX(i), q.getY(i), q.getZ(i)].map(x => x.toFixed(2)).join(); const s = seen.get(key) ?? 0.4 + k() * 0.7; seen.set(key, s); q.setXYZ(i, q.getX(i) * s * 0.5 * p.r, q.getY(i) * s * 0.36 * p.r, q.getZ(i) * s * 0.7 * p.r); }
      o.add(body, trail(60 + p.r * 9, p.r * 0.42, 1.5));
      o.visible = false;
      this.props.add(o);
      this.pieces.push(o);
    }
    this.props.add(this.heads.mesh);
    // Thin clouds of dust and ice, for the ship to fall through
    const puffs: Puff[] = [];
    for (let i = 0; i < 90; i++) { const a = r() * 6.283; const far = 500 + 9500 * r() ** 0.8; puffs.push({ x: START.x + 800 + Math.sin(a) * far, y: 4300 + r() * 500 + 250 * Math.sin(a * 3), z: START.z + 1500 + Math.cos(a) * far, size: 700 + r() * 1100, thick: 0.1 + r() * 0.16, flat: 0.16 }); }
    this.props.add(dust(puffs, { color: [0.62, 0.5, 0.42], eye: V(START.x, START.y + 2000, START.z - 9000), seed: 5 }));
    e.air.sun.castShadow = true;
    if (from === 'descent') this.startDescent(true); else if (from === 'fire') g.teller.run(this.toFire(false)); else this.startSpace();
  }
  leave() { this.props.clear(); U.uHigh.value = 0; this.g.space.mesh.visible = false; this.g.engine.land = true; this.g.engine.lens.glow = 0.05; }

  // ------------------------------------------------------------------ outside
  private startSpace() {
    const { g } = this;
    const e = g.engine;
    this.phase = 'space';
    this.t = 0;
    e.land = false;
    g.space.mesh.visible = true;
    e.air.set(LIGHTS.space, e.lit.evening);
    U.uHigh.value = 1;
    U.uHaze.value.x = 0;
    this.glow.visible = this.glow2.visible = false;
    g.sound.play('space', 0.55);
    g.hud.show(true);
    g.teller.run(this.outside());
  }
  private *outside(): Scene {
    const { g } = this;
    yield* g.clear(2.5);
    yield 1;
    g.hud.caption('Mars', 'Day 211 of the crossing');
    g.hud.keys([['Enter', text('skip')]]);
    yield 4.2;
    g.hud.caption();
    yield 0.6;
    yield* g.until('space');
    yield 1.2;
    yield* this.toFire(true);
  }
  private *toFire(fade: boolean): Scene {
    const { g } = this;
    if (fade) yield* g.black(0.7); else g.blink(true);
    this.fire = newFire();
    this.hull = 1;
    this.told.clear();
    g.hud.keys(); g.hud.caption();
    g.space.mesh.visible = false;
    g.engine.land = true;
    U.uHigh.value = 0;
    this.phase = 'fire';
    this.t = 0;
    this.off.set(0, 0, 0);
    for (const h of this.halves) { h.ship.group.visible = false; h.roll = 0; }
    for (const b of this.bits) b.m.visible = false;
    for (const p of this.pieces) p.visible = false;
    this.amity.group.visible = true;
    this.glow.visible = this.glow2.visible = true;
    this.ship.stand((this.legs = 0));
    this.jets.forEach(j => (j.visible = false));
    g.engine.air.set(LIGHTS.above, g.engine.lit.evening);
    g.engine.lens.glow = 0.09;
    g.engine.stones.reset();
    g.hud.show(true);
    g.sound.play('fall', 0.35);
    yield () => g.engine.ready;
    this.fire = newFire();
    yield* g.clear(0.8);
    this.say();
    g.hud.task(text('fire'));
    yield* g.until('fire1');
    yield () => this.fire.t > 9;
    yield* g.until('fire2');
    yield () => this.fire.t > 14.5;
    yield* g.until('fire3');
    yield () => this.fire.t > 20;
    g.radio.say('fire4', { now: true });
  }

  // ------------------------------------------------------------------ the long fall
  private startDescent(cut: boolean) {
    const { g } = this;
    if (cut) { g.blink(true); this.hull = this.g.kept.down?.hull ?? this.hull; this.off.set(0, 0, 0); g.engine.air.set(LIGHTS.evening, g.engine.lit.evening); this.fire = { ...newFire(), t: FIRE.long }; }
    this.phase = 'descent';
    this.t = 0;
    this.s = newDescent(PAD);
    if (!cut) { const r = this.right(); this.s.x += r.x * this.fire.u; this.s.z += r.z * this.fire.u; this.s.y += this.fire.v; }
    this.amity.group.visible = false;
    for (const h of this.halves) h.ship.group.visible = false;
    for (const b of this.bits) b.m.visible = false;
    for (const p of this.pieces) p.visible = false;
    this.ship.stand((this.legs = 0));
    for (const k of ['late', 'low', 'fuel', 'flip']) this.told.delete(k);
    g.engine.land = true;
    U.uHigh.value = 0;
    g.hud.show(true);
    g.hud.lines('');
    g.hud.alarm();
    g.hud.task(text('land'));
    this.say();
    g.teller.run(this.falling(cut));
  }
  private right() { return V().crossVectors(course(FIRE.long), UP).normalize(); }
  private *falling(cut: boolean): Scene {
    const { g } = this;
    if (cut) { g.sound.play('fall', 0.45); yield* g.clear(0.8); } else yield* g.until('through');
    yield 0.6;
    yield* g.until('sky');
    yield () => above(this.s, this.high) < 3600 || this.s.flips;
    if (!this.s.flips) yield* g.until('late');
  }
  private high = (x: number, z: number) => this.g.engine.relief.height(x, z, 1);

  /** The keys, in the corner */
  private say() { this.g.hud.keys(this.g.auto ? [['T', 'The computer flies. Take over']] : [['W A S D', 'lean the ship'], ...(this.phase === 'descent' ? [['Space', 'turn, then burn'] as [string, string]] : []), ['T', 'let the computer fly']]); }
  /** What the player or the computer does. */
  private hands(): Hands {
    const k = this.g.keys;
    if (this.g.auto) return this.phase === 'fire' ? steerFire(this.fire) : steerDown(this.s, PAD, this.high);
    return this.phase === 'down' ? STILL : { ahead: k.ahead, side: k.side, burn: k.down.has('space') };
  }

  step(dt: number) {
    const { g } = this;
    this.t += dt;
    if (this.phase === 'space') { if (g.keys.hit.has('enter') || g.keys.hit.has('space')) { g.keys.hit.clear(); g.teller.clear(); g.radio.clear(); g.teller.run(this.toFire(true)); this.phase = 'lost'; } return; }
    if (this.phase === 'fire') this.burning(dt);
    else if (this.phase === 'descent') this.fallOn(dt);
  }
  private burning(dt: number) {
    const { g } = this;
    if (!g.engine.ready && this.fire.t < 0.1) return;
    const was = this.fire;
    const f = (this.fire = burn(was, this.hands(), dt));
    this.hull = f.hull;
    if (f.hit) { g.shake = Math.max(g.shake, 1.2 + f.hit * 2); g.flash = 0.25 * f.hit; g.sound.boom(0.5 + f.hit * 0.5); if (g.radio.quiet) g.radio.say('hit', { once: true }); }
    if (was.t < FIRE.breaks && f.t >= FIRE.breaks) this.breaks();
    if (f.heat > 0.72 && was.heat <= 0.72) { g.sound.alarm(); if (g.radio.quiet) g.radio.say('hot', { once: true }); }
    if (f.hull <= 0) { this.lose('burnt'); return; }
    if (f.t >= FIRE.long) this.startDescent(false);
  }
  /** The other ship does not hold. */
  private breaks() {
    const { g } = this;
    this.amity.group.visible = false;
    for (const h of this.halves) h.ship.group.visible = true;
    for (const b of this.bits) b.m.visible = true;
    g.radio.clear();
    g.hud.radio();
    g.flash = 0.3;
    g.shake = 1.4;
    g.sound.boom(1);
    g.sound.play('grief', 0.5);
    g.hud.task(text('pieces'));
    g.teller.run((function* (): Scene { yield 2.1; yield* g.until('break'); yield 1.5; g.sound.play('fall', 0.95); })());
  }
  private fallOn(dt: number) {
    const { g } = this;
    if (!g.engine.ready && this.t < 0.1) { this.t = 0; return; }
    const was = this.s;
    const s = (this.s = descend(was, this.hands(), this.high, dt));
    const up = above(s, this.high);
    if (s.flips && !was.flips) { g.radio.say('turn', { now: true }); g.sound.play('fall', 1); g.hud.task(text('stop')); }
    if (s.flip > 0.4) { this.legs = Math.min(1, this.legs + dt / 2.6); this.ship.stand(smooth(0, 1, this.legs)); if (this.legs >= 1 && !this.told.has('legs')) { this.told.add('legs'); g.sound.clank(1); g.shake += 0.25; } }
    if (s.flips && s.fuel < 5 && !this.told.has('fuel')) { this.told.add('fuel'); g.radio.say('fuel', { now: true }); g.sound.alarm(); }
    if (up < 70 && !this.told.has('low')) { this.told.add('low'); if (s.fuel > 5) g.radio.say('low', { now: true }); }
    if (!s.done) return;
    if (s.done === 'crash') { this.lose(s.why ?? 'fast'); return; }
    this.phase = 'down';
    this.t = 0;
    this.legs = 1;
    this.ship.stand(1);
    g.shake = s.done === 'hard' ? 2.6 : 1;
    g.sound.thud(s.done === 'hard' ? 1.4 : 0.8);
    if (s.done === 'hard') g.sound.clank(1.5);
    g.hud.task(); g.hud.keys(); g.hud.side([]); g.hud.lines(''); g.hud.alarm();
    g.save({ down: { x: s.x, z: s.z, hull: this.hull, hard: s.done === 'hard', touch: s.touch ?? 0 }, night: undefined, water: undefined, dark: undefined });
    g.teller.run(this.standing());
  }
  onDone?: () => void;
  onLost?: (why: string, from: Phase) => void;
  private *standing(): Scene {
    const { g } = this;
    g.radio.clear();
    g.sound.play('grief', 0.45);
    yield 2.6;
    yield* g.until(this.s.done === 'hard' ? 'hard' : 'soft');
    yield 2.2;
    yield* g.black(1.4);
    this.onDone?.();
  }
  private lose(why: string) {
    const { g } = this;
    const from = this.phase;
    this.phase = 'lost';
    g.radio.clear();
    g.teller.clear();
    g.hud.clear();
    g.flash = 1.4;
    g.shake = 3;
    g.sound.boom(1.3);
    g.sound.still();
    g.sound.play('grief', 0.4);
    const me = this;
    g.teller.run((function* (): Scene { yield 0.35; yield* g.black(0.9); yield 1; me.onLost?.(why, from); })());
  }

  // ------------------------------------------------------------------ the picture
  show(dt: number) {
    const { g } = this;
    const e = g.engine;
    if (g.keys.hit.has('t') && (this.phase === 'fire' || this.phase === 'descent')) { g.auto = !g.auto; g.sound.beep(g.auto ? 1100 : 760); this.say(); }
    e.lamps = [];
    this.heads.mesh.visible = this.phase === 'fire';
    if (this.phase === 'space' || (this.phase === 'lost' && !e.land)) this.showSpace(dt);
    else if (this.phase === 'fire') this.showFire(dt);
    else if (this.phase === 'descent' || this.phase === 'down') this.showDown(dt);
  }
  private showSpace(_dt: number) {
    const { g, t } = this;
    const c = g.engine.camera;
    const k = clamp(t / 36);
    lay(this.ship.group, V(0, 0, 0), V(0.25, -0.5, 0.83).normalize(), -0.1, 0.25, 0, 0, 0);
    lay(this.amity.group, V(-105, 14, 46), V(0.25, -0.5, 0.83).normalize(), -0.1, 0.05, 0, 0, 0);
    this.ship.heat.value.y = this.amity.heat.value.y = 0;
    g.space.at.set(0.1, mix(1.34, 1.13, k), 0.05);
    g.space.spin(0.35 + t * 0.0016);
    // Three views, each for about ten seconds.
    const n = t < 13.5 ? 0 : t < 23.5 ? 1 : 2;
    const q = [t / 13.5, (t - 13.5) / 10, (t - 23.5) / 13][n];
    if (n === 0) { c.fov = 42; c.position.set(mix(66, 48, q), mix(64, 56, q), mix(-112, -96, q)); c.lookAt(-38, mix(6, 10, q), 18); }
    else if (n === 1) { c.fov = 34; c.position.set(mix(-58, -64, q), mix(36, 41, q), mix(-6, 4, q)); c.lookAt(mix(-102, -104, q), 37, 46); }
    else { c.fov = 50; c.position.set(mix(34, 26, q), mix(66, 74, q), mix(-30, -46, q)); c.lookAt(mix(-8, -4, q), mix(8, -22, q), 40); }
    c.near = 1;
    c.updateProjectionMatrix();
    g.engine.air.follow(V(n === 1 ? -105 : 0, 25, n === 1 ? 46 : 0), 60);
  }
  private camera(ship: THREE.Vector3, off: THREE.Vector3, look: THREE.Vector3, fov: number, dt: number, quick = 2.2) {
    const c = this.g.engine.camera;
    const k = this.off.lengthSq() < 1 ? 1 : Math.min(1, dt * quick);
    this.off.lerp(off, k);
    this.look.lerp(look, k).normalize();
    this.fov += (fov - this.fov) * k;
    c.position.copy(ship).add(this.off);
    const floor = this.g.engine.relief.height(c.position.x, c.position.z, 2) + 2.6;
    if (c.position.y < floor) c.position.y = floor;
    c.lookAt(V().copy(c.position).addScaledVector(this.look, 100));
    c.fov = this.fov;
    c.near = 1;
    c.updateProjectionMatrix();
  }
  private showFire(dt: number) {
    const { g, fire: f } = this;
    const e = g.engine;
    const along = course(f.t);
    const right = V().crossVectors(along, UP).normalize();
    const lift = V().crossVectors(right, along).normalize();
    const base = road(f.t);
    const at = (u: number, v: number, a = 0) => base.clone().addScaledVector(right, u).addScaledVector(lift, v).addScaledVector(along, a);
    const ship = at(f.u, f.v);
    const strong = smooth(0, 9, f.t) * smooth(FIRE.long + 1, FIRE.long - 16, f.t);
    lay(this.ship.group, ship.clone().addScaledVector(UP, -MIDDLE), along, -0.35 + f.dv * 0.003, f.du * 0.007);
    this.ship.heat.value.y = clamp(f.heat * 0.95 + 0.12 * strong, 0, 1.2);
    this.glow.material.uniforms.uStrong.value = strong * (0.62 + Math.max(0, f.heat - 0.4) * 1.5);
    this.glow.visible = strong > 0.01;
    g.shake = Math.max(g.shake, strong * 0.2 + Math.max(0, f.heat - 0.45) * 1.3);
    // The other ship flies to the left of us, and a little ahead.
    const sick = smooth(13, FIRE.breaks, f.t);
    const A = at(-122 + Math.sin(f.t * 0.3) * 5, 16 + Math.sin(f.t * 0.23) * 6 - sick * 7, 150);
    this.heads.begin();
    if (this.amity.group.visible) {
      const w = Math.sin(f.t * 7) * sick * 0.05;
      lay(this.amity.group, A.clone().addScaledVector(UP, -MIDDLE), along, -0.35 + w, 0.06 + sick * 0.3 + w);
      this.amity.heat.value.y = clamp(0.42 * strong + sick * 0.75, 0, 1.25);
      this.glow2.material.uniforms.uStrong.value = strong * (0.6 + sick * 0.9);
    } else {
      const s = f.t - FIRE.breaks;
      const a0 = at(-122, 9, 150);
      const place = (p: THREE.Vector3, d: THREE.Vector3, k: number) => { const q = s + s * s * 0.16 * k; return a0.clone().addScaledVector(right, p.x + d.x * q).addScaledVector(lift, p.y + d.y * q).addScaledVector(along, p.z + d.z * q); };
      for (const h of this.halves) { const p = place(h.from, h.drift, 0.5); h.ship.group.visible = s < 9; lay(h.ship.group, p.addScaledVector(UP, -MIDDLE), along, -0.35 + h.spin.x * s, h.spin.z * s); }
      const back = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), along.clone().negate());
      for (const b of this.bits) { b.m.visible = s < 11; b.m.position.copy(place(b.from, b.drift, 1)); b.m.quaternion.copy(back); if (b.m.visible) { const q = b.m.position; const k = 0.22 + b.size * 0.25; this.heads.add(q.x, q.y, q.z, 2 + b.size * 8, k, k * 0.5, k * 0.2); } }
    }
    const back = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), along.clone().negate());
    f.pieces.forEach((p, i) => {
      const o = this.pieces[i];
      const left = p.at - f.t;
      o.visible = !Number.isNaN(p.u) && left > -1.5;
      if (!o.visible) return;
      o.position.copy(at(p.u, p.v, left * 165));
      const far = clamp(left / 2);
      this.heads.add(o.position.x, o.position.y, o.position.z, p.r * 1.1, far * 0.5, far * 0.26, far * 0.11);
      o.quaternion.copy(back);
      (o.children[0] as THREE.Mesh).rotation.set(f.t * 2 + i, f.t * 1.4, i);
    });
    this.heads.end();
    const off = along.clone().multiplyScalar(-106).addScaledVector(lift, 27 - f.v * 0.2).addScaledVector(right, -42 - f.u * 0.24);
    this.camera(ship, off, along.clone().multiplyScalar(150).addScaledVector(lift, -17).addScaledVector(right, 42), 52 + strong * 6, dt, 3);
    e.shade.at.copy(ship);
    e.shade.wide = 60;
    e.air.fade(LIGHTS.above, LIGHTS.evening, smooth(20, FIRE.long, f.t));
    g.sound.hold('roar', strong * (0.3 + f.heat * 0.4), 260 + f.heat * 420);
    g.sound.hold('rumble', strong * 0.75, 80 + f.heat * 40);
    g.sound.hold('wind', smooth(40, FIRE.long, f.t) * 0.16, 420);
    // The rings
    const c = e.camera;
    c.updateMatrixWorld();
    c.matrixWorldInverse.copy(c.matrixWorld).invert();
    const size = innerHeight / (2 * Math.tan((c.fov * Math.PI) / 360));
    const wide = FIRE.wide + FIRE.ship;
    let svg = '';
    const out = Math.hypot(f.u - way(f.t)[0], f.v - way(f.t)[1]) > FIRE.wide;
    for (let i = 5; i >= 0; i--) {
      const [u, v] = way(f.t + i * 0.75);
      const [x, y, z] = g.hud.at(at(u, v, i * 105), c);
      if (z < 10 || f.t + i * 0.75 > FIRE.long) continue;
      const k = smooth(0.5, 3, f.t) * smooth(FIRE.long - 1, FIRE.long - 6, f.t);
      svg += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${((size * wide) / z).toFixed(1)}" fill="none" stroke="${i ? '#efe9df' : out ? '#ff5a38' : '#efe9df'}" stroke-width="${i ? 1.2 : out ? 3.4 : 2.2}" opacity="${((i ? 0.5 - i * 0.075 : 0.9) * k).toFixed(2)}"${i ? '' : ' stroke-dasharray="14 7"'}/>`;
    }
    for (const p of f.pieces) {
      const left = p.at - f.t;
      if (Number.isNaN(p.u) || left < 0 || left > SEEN - 0.4) continue;
      const [x, y, z] = g.hud.at(at(p.u, p.v), c);
      const near = Math.hypot(p.u - f.u, p.v - f.v) < p.r + FIRE.ship + 8;
      const r = (size * p.r) / z;
      svg += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(r + left * 15).toFixed(1)}" fill="none" stroke="#ff5a38" stroke-width="${near ? 3 : 1.4}" opacity="${near ? 0.95 : 0.45}"/>`;
    }
    g.hud.lines(svg);
    const pc = (x: number) => `${Math.round(x * 100)}%`;
    g.hud.side([['Skin', `${Math.round(200 + f.heat * 2100)}°`, f.heat > 0.9 ? 'bad' : f.heat > 0.65 ? 'warn' : '', f.heat / 1.15], ['Hull', pc(f.hull), f.hull < 0.4 ? 'bad' : f.hull < 0.75 ? 'warn' : '', f.hull], ['Height', `${((ship.y + 1850) / 1000).toFixed(1)} km`]]);
    g.hud.alarm(out && f.t > 3 ? 'Outside the rings' : undefined);
  }
  private showDown(dt: number) {
    const { g, s } = this;
    const e = g.engine;
    const ground = this.high(s.x, s.z);
    const up = s.y - ground;
    const stands = smooth(0.1, 1, s.flip);
    const way2 = Math.atan2(s.vx, s.vz);
    const fast = Math.hypot(s.vx, s.vz);
    const turn = mix(fast > 25 ? clamp(way2, -0.9, 0.9) : HEAD * 0.5, 0, stands);
    this.yaw += (turn - this.yaw) * Math.min(1, dt * 1.4);
    const dive = mix(clamp(Math.atan2(-s.vy, Math.max(20, fast)), 0.3, 1.25), 0, stands);
    const along = V(Math.sin(this.yaw) * Math.cos(dive), -Math.sin(dive), Math.cos(this.yaw) * Math.cos(dive));
    const k = mix(0.9, 1, stands);
    lay(this.ship.group, V(s.x, s.y, s.z), along, mix(-0.3, 0, stands), 0, s.lx * k, s.lz * k);
    this.ship.heat.value.y = Math.max(0, 0.26 * (1 - this.t / 9) * (this.phase === 'down' ? 0 : 1));
    this.ship.heat.value.x = mix(0.1, 1, smooth(80, 0, up));
    this.glow.visible = false;
    for (const j of this.jets) { j.visible = s.throttle > 0.02; j.material.uniforms.uForce.value = s.throttle * (0.85 + Math.random() * 0.3); j.scale.set(1, 0.35 + s.throttle * 0.65, 1); }
    const middle = V(s.x, s.y + MIDDLE, s.z);
    const fireAt = V(0, -6, 0).applyQuaternion(this.ship.group.quaternion).add(this.ship.group.position);
    if (s.throttle > 0.02) { fireAt.y = Math.max(fireAt.y, ground + 2); e.lamps.push({ at: fireAt, color: [1, 0.62, 0.38], power: s.throttle * 14000, reach: 420 }); g.shake = Math.max(g.shake, s.throttle * (0.16 + 0.35 * smooth(160, 0, up))); }
    // Dust: first a ring that runs away, and then a wall.
    if (s.throttle > 0.05 && up < 190) {
      const force = Math.max(0.45, s.throttle);
      let n = force * smooth(190, 20, up) * 130 * dt;
      while (n > 0) {
        if (g.smoke.chance() > n--) break;
        const a = g.smoke.chance() * 6.28;
        const r = 7 + g.smoke.chance() * 10;
        const v = (14 + g.smoke.chance() * 34) * (0.4 + force * 0.6);
        const [x, z] = [s.x + Math.sin(a) * r, s.z + Math.cos(a) * r];
        g.smoke.puff({ x, y: ground + 1.2, z, vx: Math.sin(a) * v, vz: Math.cos(a) * v, vy: 2 + g.smoke.chance() ** 2 * 15, size: 6 + g.smoke.chance() * 7, grows: 4.2, thick: 0.3 + g.smoke.chance() * 0.35, flat: 0.7, drag: 0.5, life: 7 + g.smoke.chance() * 8 });
      }
    }
    // The camera looks towards the beacon while the ship is high, and at the ground when it is low.
    const to = V(PAD.x - s.x, ground + 20 - middle.y, PAD.z - s.z);
    const flat = Math.hypot(to.x, to.z);
    // Both the beacon and the place where the ship comes down should be seen, and the ship should hide neither.
    const l = lands(s, this.high);
    const low2 = Math.atan2(middle.y - ground, Math.hypot(l.x - s.x, l.z - s.z) + 60);
    const tilt = mix(clamp(Math.atan2(-to.y, flat + 60) * 0.62 + low2 * 0.38, 0.25, 1.02), mix(0.42, 0.13, smooth(420, 30, up)), stands);
    const yaw = clamp(Math.atan2(to.x, to.z) * smooth(200, 1500, flat), -0.6, 0.6) * (1 - stands);
    let look = V(Math.sin(yaw) * Math.cos(tilt), -Math.sin(tilt), Math.cos(yaw) * Math.cos(tilt));
    const aside = V(Math.cos(yaw), 0, -Math.sin(yaw)).multiplyScalar(44 * (1 - stands));
    let off = look.clone().multiplyScalar(-mix(132, 118, stands)).add(V(0, mix(18, 14, stands), 0)).add(aside);
    let fov = mix(56, 50, stands);
    if (this.phase === 'down') { const q = smooth(0, 16, this.t); off = V(mix(0, -46, q), mix(18, -15, q), mix(-118, -84, q)); look = V(mix(0, 0.44, q), mix(-0.13, 0.13, q), 1).normalize(); fov = mix(50, 44, q); }
    this.camera(middle, off, look, fov, dt, this.phase === 'down' ? 1.2 : 2);
    if (this.phase === 'down') { g.smoke.wind.set(1.5, 0, 0.6); g.smoke.blow(e.camera.position, 0.15, dt); }
    e.shade.at.set(s.x, Math.max(s.y, ground) + 20, s.z);
    e.shade.wide = mix(60, 90, smooth(200, 20, up));
    const thin = smooth(0, 30, fast);
    g.sound.hold('wind', this.phase === 'down' ? 0.05 : 0.2 * (1 - stands * 0.7) * thin + 0.05, 380 + -s.vy * 4);
    g.sound.hold('roar', s.throttle * 0.55, 380);
    g.sound.hold('rumble', s.throttle * 0.95 + (this.phase === 'down' ? 0 : 0.14), 95);
    if (this.phase === 'down') return;
    this.numbers(up, ground);
  }
  private yaw = HEAD;
  private numbers(up: number, _ground: number) {
    const { g, s } = this;
    const c = g.engine.camera;
    c.updateMatrixWorld();
    c.matrixWorldInverse.copy(c.matrixWorld).invert();
    const line = (x: number, z: number, r: number, color: string, w: number, o: number, n = 40) => {
      let d = '';
      for (let i = 0; i <= n; i++) { const a = (i / n) * 6.2832; const [px, pz] = [x + Math.sin(a) * r, z + Math.cos(a) * r]; const [sx, sy, sz] = g.hud.at(V(px, this.high(px, pz) + 0.5, pz), c); if (sz < 2) return ''; d += `${i ? 'L' : 'M'}${sx.toFixed(1)} ${sy.toFixed(1)}`; }
      return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" opacity="${o}"/>`;
    };
    const big = Math.max(1, up / 420);
    let svg = line(PAD.x, PAD.z, 26 * big, '#efe9df', 2, 0.9) + line(PAD.x, PAD.z, 60 * big, '#efe9df', 1, 0.5);
    const l = lands(s, this.high);
    const miss = Math.hypot(l.x - PAD.x, l.z - PAD.z);
    const [lx, ly, lz] = g.hud.at(V(l.x, this.high(l.x, l.z), l.z), c);
    const bad = miss > 420 ? '#ff8a4f' : '#9fe0ff';
    if (lz > 2 && up > 12) svg += `<path d="M${lx - 13} ${ly}h26M${lx} ${ly - 13}v26" stroke="${bad}" stroke-width="2.2"/><circle cx="${lx}" cy="${ly}" r="7" fill="none" stroke="${bad}" stroke-width="2"/><text x="${lx + 17}" y="${ly + 5}" fill="${bad}" font-size="12">${up > 200 ? 'you come down here' : ''}</text>`;
    // How high, and where the engines have to light
    if (up < 2600) {
      const top = Math.max(310, innerHeight * 0.38);
      const [x, high] = [innerWidth - 46, innerHeight * 0.84 - top];
      const y = (h: number) => top + high * (1 - clamp(h / 2000));
      const must = mustBurn(s);
      svg += `<path d="M${x} ${top}V${top + high}" stroke="#efe9df" opacity=".4" stroke-width="2"/><path d="M${x - 11} ${y(up)}h22" stroke="#efe9df" stroke-width="3"/>`;
      if (must > 8) svg += `<path d="M${x - 6} ${y(must)}l-9 -6v12z" fill="#ff8a4f"/><text x="${x - 20}" y="${y(must) + 4}" text-anchor="end" fill="#ff8a4f" font-size="12">${s.flips ? 'burn' : 'turn and burn'}</text>`;
    }
    g.hud.lines(svg);
    const far = Math.hypot(PAD.x - s.x, PAD.z - s.z);
    const down = -s.vy;
    const safe = Math.sqrt(2 * (DOWN.thrust * 0.9 - DOWN.g) * Math.max(0, up - 2)) + 3;
    g.hud.mark('pad', { at: V(PAD.x, this.high(PAD.x, PAD.z), PAD.z), label: `Beacon ${far > 950 ? `${(far / 1000).toFixed(1)} km` : `${Math.round(far)} m`}`, always: true });
    g.hud.side([
      ['Height', up > 950 ? `${(up / 1000).toFixed(1)} km` : `${Math.round(up)} m`],
      ['Falling', `${Math.round(down * (down < 10 ? 10 : 1)) / (down < 10 ? 10 : 1)} m/s`, s.flips && down > safe ? 'bad' : up < 60 && down > DOWN.soft ? 'warn' : ''],
      ['Sideways', `${Math.hypot(s.vx, s.vz).toFixed(up < 300 ? 1 : 0)} m/s`, up < 60 && Math.hypot(s.vx, s.vz) > 3.5 ? 'warn' : ''],
      ['Fuel', `${s.fuel.toFixed(0)} s`, s.fuel < 5 ? 'bad' : s.fuel < 9 ? 'warn' : '', s.fuel / DOWN.fuel],
    ]);
    const must = mustBurn(s);
    g.hud.ask();
    if (!s.flips && up < must + 260) { g.hud.ask('Space', text('late')); if (!this.told.has('flip')) { this.told.add('flip'); g.sound.alarm(); } }
    g.hud.alarm(!s.flips && up < must + 60 ? 'Turn now' : s.flips && s.flip >= 1 && up > 25 && down > safe * 1.03 ? 'Burn' : undefined);
  }
}
export { clock };
