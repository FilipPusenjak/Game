// Ship two comes by night. One flies it from a small screen on the ground, steers by the windows of one's own town,
// and has three seconds to decide what to throw out.
import * as THREE from 'three';
import { play as sound } from '../../ui/sound/player';
import words from '../data/landings.json';
import type { Choice } from '../flow';
import type { Play } from '../play';
import { heightOver, type Flight } from '../rules/flight';
import { away, CARGO, inRiver, mustThrow, padTwo, parcel, parcelAt, pilotTwo, RIVER, throwOut, TOO_HEAVY, TWO_FROM, WITHOUT, type Cargo, type Parcel } from '../rules/landings';
import { PAD } from '../rules/land';
import { clamp, mix, smooth } from '../rules/noise';
import type { Night } from '../scene/night';
import { makeFalling, type Falling } from '../scene/parcel';
import { V } from '../world';
import { Landing } from './landing';
import type { Noise, Shot } from './mode';
import { Radio, type Says } from './says';

/** How long one may think about it. */
const THINKS = 3;
/** The story may bring other words, and names for the three things. */
export interface TwoWords { goal?: string; during?: Says; choices?: Choice[] }

/** What was thrown out, and where it lies now. */
export interface Thrown { parcel: Parcel; model: Falling; t: number; landed: boolean }

export class ShipTwo extends Landing {
  thrown: Thrown | null = null;
  /** seconds since the cards came, and since something went out */
  private asks: number | null = null;
  private since = 99;
  private glances = 0;
  private rung = false;
  private radio: Radio;
  constructor(p: Play, private night: Night, private told: TwoWords = {}, from?: { flight: Flight; thrown: Thrown } | null) {
    super(p, { pad: padTwo(TOO_HEAVY), from: TWO_FROM, goal: told.goal ?? words.two.goal });
    this.radio = new Radio(p.talk, { ...words.two.during, ...told.during });
    if (from) {
      this.thrown = from.thrown;
      this.pad = padTwo(WITHOUT[from.thrown.parcel.what].heavy);
      this.start = from.flight;
    }
  }
  private start: Flight | null = null;
  /** the moment after the throw, from where one may try again */
  after: Flight | null = null;

  begin() {
    super.begin();
    const w = this.w;
    if (this.start) { w.f = { ...this.start }; this.after = this.start; }
    w.target.visible = false;
    w.shipTurn = this.sideways();
  }
  /** While something may be thrown out the hatch looks to the left, where there is nothing but dark land. */
  private sideways() {
    const { fx, fz } = this.heading();
    return Math.atan2(fz * 0.9 - fx * 0.42, -fx * 0.9 - fz * 0.42);
  }
  protected auto(f: Flight) { return pilotTwo(f, this.w.land, this.pad); }

  move(dt: number): Noise {
    const w = this.w;
    const f = w.f;
    if (!this.start && f.time > 0.3) this.radio.say('start', 3.2);
    if (!this.start && f.time > 3.9) this.radio.say('list', 5);
    if (f.fuel < 0.2) this.radio.say('fuel', 4);
    if (!this.thrown && this.asks === null && mustThrow(f, w.land)) {
      this.asks = 0;
      sound('warning');
      this.radio.say('tooHeavy', THINKS);
      this.p.look();
    }
    if (this.asks !== null) {
      this.asks += dt;
      if (this.asks >= THINKS) this.pick(CARGO[0]);
    }
    this.since += dt;
    // Time nearly stands still while one thinks, and then it comes back.
    const to = this.asks !== null ? 0.05 : mix(0.3, 1, smooth(0.1, 1.3, this.since));
    this.pace += (to - this.pace) * Math.min(1, dt * 9);
    const open = this.asks !== null || this.since < 1.5;
    if (!this.answer) w.hatch = clamp(w.hatch + dt * (open ? 1.6 : -1.1));
    if (!this.answer && this.thrown) {
      const way = Math.atan2(-f.x, -f.z) - w.shipTurn;
      w.shipTurn += Math.atan2(Math.sin(way), Math.cos(way)) * Math.min(1, dt * 0.9) * smooth(1.5, 4, this.since);
    }
    const noise = super.move(dt);
    this.falls(dt);
    const off = away(f, PAD);
    if (this.thrown) {
      if (this.since > 0.15 && this.since < 50) this.radio.say('catch', 2.9);
      if (this.since > 3.6 && this.since < 50) this.radio.say(this.thrown.parcel.what, 4);
      if (off < RIVER.from + 4 && f.how === 'flying' && (this.since > 7.4 || off < 74)) this.radio.say('wind', 4);
    }
    // The ring is switched on when they hear the engines.
    this.night.ring.on = clamp(this.start ? 1 : (f.time - 3.3) / 1.9);
    if (!this.start && f.time > 3.3 && !this.rung) { this.rung = true; sound('join'); }
    return { ...noise, wind: Math.max(noise.wind ?? 0, this.thrown ? inRiver(off) * 0.9 : 0.15) };
  }

  private pick(what: Cargo) {
    if (this.asks === null) return;
    const w = this.w;
    this.asks = null;
    this.since = 0;
    w.f = throwOut(w.f, what);
    this.pad = padTwo(WITHOUT[what].heavy);
    const model = makeFalling(what);
    this.thrown = { parcel: parcel(w.f, what, w.land), model, t: 0, landed: false };
    w.scene.add(model);
    this.after = { ...w.f };
    w.shake = Math.max(w.shake, 0.5);
    sound('crate');
    this.p.look();
  }
  press(code: string) {
    const n = Number(code.replace('Digit', '').replace('Numpad', '')) - 1;
    if (CARGO[n]) this.pick(CARGO[n]);
  }

  private falls(dt: number) {
    const x = this.thrown;
    if (!x) return;
    const w = this.w;
    x.t += dt * this.pace;
    const now = parcelAt(x.parcel, x.t);
    // It comes out of the hatch, and only then it belongs to the wind.
    const k = smooth(0, 0.7, x.t);
    const a = w.shipTurn;
    const door = V(w.f.x + Math.sin(a) * 4, w.f.y + 4, w.f.z + Math.cos(a) * 4);
    x.model.position.set(mix(door.x, now.x + Math.sin(a) * 6 * (1 - smooth(1, 5, x.t)), k), mix(door.y, now.y, k), mix(door.z, now.z + Math.cos(a) * 6 * (1 - smooth(1, 5, x.t)), k));
    x.model.userData.set(now.open, now.sway, w.time, now.down);
    const size = smooth(0, 0.35, x.t);
    x.model.scale.setScalar(Math.max(0.01, size) * 1.25);
    this.night.parcel(x.model.position, now.down);
    if (now.down && !x.landed) {
      x.landed = true;
      w.dust.puff({ at: x.model.position.clone().add(V(0, 0.6, 0)), n: 26, spread: 9, size: 2.5, grows: 5, life: 2.2, color: '#e0986a', a: 0.5, drag: 1.6 });
      sound('crate');
      if (w.f.how === 'flying' && w.f.y > 9) this.radio.say(`${x.parcel.what}Down`, 3.6);
    }
  }

  protected marks() {
    super.marks();
    this.thread.visible = false;
    const high = heightOver(this.w.f, this.w.land);
    this.shadow.visible &&= high < 70;
    (this.shadow.material as THREE.MeshBasicMaterial).opacity = 0.5 * smooth(70, 40, high);
  }

  shoot(shot: Shot, dt: number) {
    super.shoot(shot, dt);
    const f = this.w.f;
    const { fx, fz } = this.heading();
    const off = away(f, PAD);
    // Far out the camera flies low behind the ship, so that one sees the black hills against the lights.
    const k = smooth(70, 190, off);
    // It flies a little to the right, or the fire would hide the lights.
    shot.eye.lerp(V(f.x - fx * 50 - fz * 11, f.y + 17, f.z - fz * 50 + fx * 11), k);
    shot.aim.lerp(V(f.x + fx * 60 - fz * 13, f.y - 13, f.z + fz * 60 + fx * 13), k);
    shot.speed = 3.4;
    shot.wide = mix(52, 50, k);
    // A glance to the hatch, and after that a short look at what flies away.
    const look = this.asks !== null ? 1 : 1 - smooth(0.5, 1.9, this.since);
    this.glances += (look - this.glances) * Math.min(1, dt * 5);
    if (this.glances > 0.001) {
      const [lx, lz] = [fz, -fx];
      // While one thinks, the whole ship stands over the cards.
      const far = this.asks !== null ? 1 : 0;
      shot.eye.lerp(V(f.x - fx * mix(21, 27, far) + lx * mix(17, 19, far), f.y + 9, f.z - fz * mix(21, 27, far) + lz * mix(17, 19, far)), this.glances);
      shot.aim.lerp(V(f.x + lx * 3 + fx * 4, f.y + mix(4, -1.5, far), f.z + lz * 3 + fz * 4), this.glances);
      shot.speed = 5;
    }
    shot.model = 0.1;
  }

  card() {
    const c = super.card();
    const off = away(this.w.f, PAD);
    const k = this.thrown && this.w.f.how === 'flying' ? inRiver(off + 14) : 0;
    return {
      ...c, remote: this.w.f.how === 'broken' ? 'snow' as const : 'on' as const, burn: c.burn && this.asks === null && this.since > 1,
      cargo: this.asks === null ? null : { left: 1 - this.asks / THINKS, cards: this.told.choices ?? words.two.choices }, wind: k > 0.1 ? { ...this.onScreen(RIVER.x, RIVER.z), now: inRiver(off) > 0.3 } : null,
    };
  }
}
