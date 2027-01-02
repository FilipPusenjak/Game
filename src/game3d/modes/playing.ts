// At the piano. One key of the keyboard is one key of the piano, and with the mouse one can wipe over all of them.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Play } from '../play';
import { Bits } from '../scene/bits';
import { paint } from '../scene/models';
import type { Somebody } from '../scene/people';
import { BEATS, key, TUNE } from '../story/wishes/sounds';
import type { Piano } from '../story/wishes/piano';
import type { Card } from '../view';
import { V } from '../world';
import { Mode, type Noise, type Shot } from './mode';

const CODES = ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon', 'Quote'];
const COLORS = ['#ffc23a', '#ff8a3a', '#2f9fa8', '#f4517a', '#fffaf0', '#7fce5a'];
export interface Concert { piano: Piano; goal: string; hints: [string, string][]; listen: () => Somebody[]; helper: string; mine: string; /** somebody has played what everybody knows */ knows: () => void; /** a key that is not there */ dead: () => void }

/** A black dot with a stick. */
function noteShape() {
  const head = new THREE.SphereGeometry(0.3, 10, 7).scale(1.25, 0.9, 0.5).rotateZ(0.4);
  const stick = new THREE.CylinderGeometry(0.05, 0.05, 1.1, 5).translate(0.33, 0.55, 0);
  const flag = new THREE.BoxGeometry(0.4, 0.14, 0.06).rotateZ(-0.5).translate(0.5, 0.98, 0);
  return mergeGeometries([head, stick, flag]);
}

export class Playing extends Mode<string> {
  played: number[] = [];
  private press_: number[] = [];
  private bits: Bits;
  private over = -1;
  private beat = 0;
  private note = 0;
  private fun = 0;
  constructor(p: Play, private o: Concert) {
    super(p);
    this.press_ = o.piano.keys.map(() => 0);
    this.bits = new Bits(noteShape(), paint('#ffffff', { rough: 0.5, glow: 0.25 }), 70, () => -99);
  }
  begin() { this.w.scene.add(this.bits.mesh); }
  end() {
    this.w.scene.remove(this.bits.mesh);
    this.o.piano.keys.forEach(k => { k.rotation.x = 0; });
    for (const s of this.o.listen()) s.do('');
  }
  strike(i: number, loud = 1) {
    if (i < 0 || i >= this.o.piano.keys.length) return;
    this.press_[i] = 1;
    const lives = key(i, loud);
    this.played = [...this.played.slice(-31), i];
    const at = this.o.piano.keys[i].localToWorld(V(0, 0.1, 0.3));
    if (!lives) {
      // Only a little sand comes out.
      for (let k = 0; k < 4; k++) this.w.dust.puff({ at, speed: V(0, 0.9, 0), spread: 0.4, size: 0.16, grows: 1.6, life: 0.9, a: 0.5, color: '#e2a06e', drag: 2 });
      this.o.dead();
      return;
    }
    this.fun = Math.min(6, this.fun + 0.55);
    this.bits.add({ x: at.x, y: at.y + 0.3, z: at.z, vx: (Math.random() - 0.5) * 0.5, vy: 1.5 + Math.random() * 0.8, vz: (Math.random() - 0.5) * 0.5, size: 0.3 + Math.random() * 0.14, color: COLORS[i % COLORS.length], life: 2.6, falls: -0.1, sways: 0.9, drag: 0.7 });
    if (this.played.slice(-8).join() === TUNE.slice(0, 8).join()) this.o.knows();
  }
  /** Which key lies under this point of the screen. */
  private keyAt(x: number, y: number): number {
    const c = new THREE.Raycaster();
    c.ray.copy(this.w.ray(x, y));
    let [best, far] = [-1, 0.17];
    const g = this.o.piano.keys;
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(V(0, 1, 0), g[0].localToWorld(V(0, 0.04, 0.3)));
    const q = c.ray.intersectPlane(plane, V(0, 0, 0));
    if (!q) return -1;
    g.forEach((k, i) => { const m = k.worldToLocal(q.clone()); if (Math.abs(m.x) < far && m.z > -0.3 && m.z < 0.8) { best = i; far = Math.abs(m.x); } });
    return best;
  }
  press(code: string) {
    if (code === 'KeyE') { this.answer = 'up'; return; }
    const i = CODES.indexOf(code);
    const n = code.startsWith('Digit') ? (Number(code.slice(5)) + 9) % 10 : -1;
    if (i < 0 && n < 0) return;
    this.pilot = false;
    this.strike(i >= 0 ? i : n);
  }
  togglePilot() { super.togglePilot(); this.note = 0; this.beat = 0.3; }
  move(dt: number): Noise {
    const { hands: h } = this;
    const on = h.held && h.mouse.inside ? this.keyAt(h.mouse.x, h.mouse.y) : -1;
    if (on >= 0 && on !== this.over) { this.pilot = false; this.strike(on, 0.8); }
    this.over = on;
    if (this.pilot && (this.beat -= dt) <= 0) {
      this.strike(TUNE[this.note], 1);
      this.beat = BEATS[this.note] * 0.4;
      this.note = (this.note + 1) % TUNE.length;
      if (!this.note) this.beat += 1.2;
    }
    this.press_ = this.press_.map((v, i) => { this.o.piano.keys[i].rotation.x = v * 0.12; return Math.max(0, v - dt * 4.5); });
    this.bits.move(dt);
    // Nobody can stand still for long.
    this.fun = Math.max(0, this.fun - dt * 0.75);
    this.o.listen().forEach((s, i) => { if (this.fun > 2 + i * 0.4 && s.pose !== 'dance') s.do('dance', 2.6); });
    return {};
  }
  goal() { return this.o.goal; }
  card(): Card { return { kind: 'hand', hints: this.o.hints, bar: null, pilot: this.pilot, helper: this.o.helper, mine: this.o.mine, buttons: [['KeyE', 'E', 'Get up']] }; }
  shoot(shot: Shot) {
    const g = this.o.piano;
    const s = Math.sin(this.t * 0.23) * 0.16;
    shot.eye = g.localToWorld(V(-2.15 + s, 3.75, 2));
    shot.aim = g.localToWorld(V(0.3, 1.7, 0.45));
    shot.wide = 44;
    shot.model = 0.45;
    shot.shadows = 16;
    shot.speed = 2.6;
  }
}
