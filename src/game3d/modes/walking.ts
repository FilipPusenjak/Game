// On foot. The camera stays behind and above, turns gently along, and never stands in a house or in a hill.
import { ding as sound } from '../music';
import type { Play } from '../play';
import { clamp, mix, smooth } from '../rules/noise';
import { around, newWalker, noSteps, roomNear, walk, type Air, type Floor, type Steps, type Walker } from '../rules/walk';
import { firstTime } from '../save';
import type { Card, Mark } from '../view';
import type { Somebody } from '../scene/people';
import { fill, nameOf } from '../story/words';
import { V, type World } from '../world';
import { Mode, type Noise, type Shot } from './mode';

/** Something one can do with E when one stands near it. */
export interface Thing {
  id: string;
  x: number;
  z: number;
  /** how high it lies, if it is not on the ground */
  y?: number;
  /** from how near one can use it, 2.8 m if nothing else is said */
  r?: number;
  /** "Ring the bell" */
  says: string;
  lamp?: 'orange' | 'blue';
  /** how high over the ground the lamp hangs, over its head or its roof */
  high?: number;
  /** not now */
  off?: boolean;
  /** only a lamp to go to, nothing to use */
  sign?: boolean;
}
export interface Stroll {
  /** what one walks on, if it is not the land */
  floor?: Floor;
  things?: () => Thing[];
  goal?: string;
  /** glide: the camera comes along softly from where it is, for example out of the rover */
  from?: { x: number; z: number; turn: number; glide?: boolean };
  /** what the autopilot does, if there is one */
  pilot?: (w: Walker) => Steps;
  /** the lamp on the chest. By night it is on without being asked */
  lamp?: boolean;
  more?: (w: Walker, dt: number) => void;
  air?: (w: Walker) => Air;
  /** Something was used. If this says true, that was all, and one walks on. */
  use?: (id: string) => boolean;
  /** false: nobody talks to the pilot unless it is one of the things */
  talk?: boolean;
  /** no building view here */
  noBuild?: boolean;
  /** nobody drives now, even if the rover stands right there */
  noRover?: boolean;
  /** nobody is in a hurry: a part of the usual pace, unless one runs */
  slow?: number;
}
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const TALK = 'talk:';

export class Walking extends Mode<string> {
  /** the camera: where it looks, how steep, and how far away it is */
  protected yaw = 0;
  private tip = 0;
  protected far = 8.6;
  private low = 0.26;
  private over = 0;
  private overTo = 0;
  private close = 1;
  private swing = 0;
  private lead = { x: 0, z: 0 };
  private mid = V(0, 0, 0);
  private base = 0;
  private dragged = 9;
  private still = 0;

  private near: Thing | null = null;
  private rover = false;
  /** whoever the pilot talks to waits until it is over */
  private chats: { who: Somebody; free: boolean; left: number } | null = null;
  private company: { x: number; z: number } | null = null;
  private speaks = 0;
  private learns: { walk: number; jump: number; run: number; look: number } | null = null;

  constructor(p: Play, public trip: Stroll = {}) { super(p); }

  begin() {
    const w = this.w;
    const { from, floor } = this.trip;
    w.floor = floor ?? w.openLand;
    if (from) {
      w.me = newWalker(from.x, from.z, from.turn, w.floor);
      w.pilot.jumpCut();
    }
    w.pilot.visible = true;
    const me = w.me;
    const eye = w.stage.camera.position;
    const d = Math.hypot(me.x - eye.x, me.z - eye.z);
    // If the camera is here already, it stays. Otherwise it stands behind the pilot at once.
    const stays = (!from || from.glide) && d > 2 && d < 16 && Math.abs(eye.y - me.y) < 12;
    this.yaw = stays ? Math.atan2(me.x - eye.x, me.z - eye.z) : me.turn;
    this.mid.set(me.x, me.y, me.z);
    this.base = me.y;
    if (!stays) this.p.cutTo();
    w.pilot.lamp = this.wantsLamp() ? 1 : 0;
    if (firstTime('walk')) this.learns = { walk: 0, jump: 0, run: 0, look: 0 };
  }
  end() {
    this.w.pilot.watch = null;
    if (this.chats) this.chats.who.free = this.chats.free;
    if (this.answer !== 'rover') return;
    this.w.pilot.visible = false;
    this.w.floor = this.w.openLand;
  }

  private wantsLamp() { return this.trip.lamp ?? this.w.stage.lamps > 0.75; }
  private get busy() { return this.p.talk.busy || this.answer !== null; }

  move(dt: number): Noise {
    const { w, trip, hands: h } = this;
    let s = noSteps(this.yaw);
    if (!this.busy) {
      s = { ahead: h.ahead, right: h.right, run: h.is('ShiftLeft', 'ShiftRight'), jump: h.is('Space'), cam: this.yaw };
      // Whoever touches a key walks by hand again.
      if (s.ahead || s.right || s.jump) this.pilot = false;
      if (trip.pilot && this.pilot) s = trip.pilot(w.me);
      if (trip.slow && !s.run) s = { ...s, ahead: s.ahead * trip.slow, right: s.right * trip.slow };
    } else w.me = { ...w.me, held: h.is('Space') || w.me.held };
    const air = trip.air?.(w.me);
    w.me = this.busy ? { ...walk(w.me, s, w.floor, dt, air), held: h.is('Space') } : walk(w.me, s, w.floor, dt, air);
    const me = w.me;
    this.meet(dt);
    w.feels = me;
    w.pilot.lamp = this.wantsLamp() ? 1 : 0;
    if (me.hit > 7) w.shake = Math.max(w.shake, (me.hit - 6) * 0.06);
    const k = this.learns;
    if (k && !this.busy) {
      const v = Math.hypot(me.vx, me.vz);
      if (v > 2) k.walk += dt;
      if (v > 5.5 && s.run) k.run += dt;
      if (me.sprang) k.jump += 1;
      if (this.t > 30 || (k.walk > 1.5 && k.run > 1 && k.jump > 1 && k.look > 0.3)) this.learns = null;
    }
    this.choose();
    trip.more?.(me, dt);
    return { wind: 0.05 + clamp(Math.hypot(me.vx, me.vy, me.vz) / 20) * 0.16 };
  }

  /** People make room, and whoever has nothing to do turns round to the pilot. */
  private meet(dt: number) {
    const { w } = this;
    const me = w.me;
    const [sin, cos] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    let look: { x: number; y: number; z: number } | null = null;
    let best = 4.2;
    this.company = null;
    const c = this.chats;
    if (c && ((c.left -= dt) < 0 || Math.hypot(c.who.x - me.x, c.who.z - me.z) > 7)) { c.who.free = c.free; this.chats = null; }
    for (const p of w.people.values()) {
      if (!p.model.visible) continue;
      const [dx, dz] = [me.x - p.x, me.z - p.z];
      const d = Math.hypot(dx, dz);
      const same = Math.abs(p.model.position.y - me.y) < 2;
      if (d < 1 && d > 0.01 && same && me.ground) {
        const k = (1 - d) * Math.min(1, dt * 9);
        me.x += (dx / d) * k;
        me.z += (dz / d) * k;
      }
      // Nobody stands for long between the pilot and the camera.
      if (p.free && !p.walking && p !== c?.who) {
        const back = dx * sin + dz * cos;
        const off = dx * cos - dz * sin;
        if (back > 0.8 && back < 9 && Math.abs(off) < 1.1) p.go(p.x - Math.sign(off || 1) * cos * 2.4, p.z + Math.sign(off || 1) * sin * 2.4);
      }
      if (d >= best || !same) continue;
      best = d;
      look = { x: p.x, y: p.model.position.y + 2, z: p.z };
      this.company = p;
      if (!p.walking && (p.pose === '' || p.pose === 'look' || p.pose === 'wave')) p.turn += wrap(Math.atan2(dx, dz) - p.turn) * Math.min(1, dt * 4);
    }
    if (!look && this.near) look = { x: this.near.x, y: (this.near.y ?? w.floor.at(this.near.x, this.near.z)) + 1.4, z: this.near.z };
    w.pilot.watch = look;
  }

  // ---------- what one can do here ----------

  private things(): Thing[] {
    const { w, trip } = this;
    const all = (trip.things?.() ?? []).filter(t => !t.off);
    if (trip.talk === false) return all;
    for (const p of w.people.values()) {
      if (!p.model.visible || p.pose === 'off' || all.some(t => Math.hypot(t.x - p.x, t.z - p.z) < 0.8)) continue;
      all.push({ id: TALK + p.id, x: p.x, z: p.z, r: 2.7, says: `Talk to ${fill(this.p.game, nameOf(p.id))}` });
    }
    return all;
  }
  /** The nearest thing that the pilot faces. */
  private choose() {
    const { w } = this;
    const me = w.me;
    let best: Thing | null = null;
    let least = Infinity;
    if (!this.busy) for (const t of this.things()) {
      if (t.sign) continue;
      const d = Math.hypot(t.x - me.x, t.z - me.z);
      const r = t.r ?? 2.8;
      if (d > r || Math.abs((t.y ?? w.floor.at(t.x, t.z)) - me.y) > 3) continue;
      const faces = Math.cos(wrap(Math.atan2(t.x - me.x, t.z - me.z) - me.turn));
      if (faces < -0.3 && d > 1.3) continue;
      // A story comes before small talk, and the words do not jump to and fro between two things.
      const score = d / r - faces * 0.5 + (t.id.startsWith(TALK) ? 0.5 : 0) - (t.id === this.near?.id ? 0.25 : 0);
      if (score < least) { least = score; best = t; }
    }
    this.near = best;
    this.rover = !this.busy && !this.trip.noRover && w.rover.visible && Math.hypot(w.r.x - me.x, w.r.z - me.z) < 4.8;
  }
  use() {
    const { w, near } = this;
    if (!near || this.busy) return;
    sound('tap');
    const who = near.id.startsWith(TALK) ? w.people.get(near.id.slice(TALK.length)) : null;
    if (who) {
      if (this.chats) this.chats.who.free = this.chats.free;
      this.chats = { who, free: who.free, left: 7 };
      who.free = false;
      who.put(who.x, who.z);
      this.p.chat(who);
      who.face(w.me.x, w.me.z);
      w.pilot.do('wave', 1.3);
      return;
    }
    if (!this.trip.use?.(near.id)) this.answer = near.id;
  }
  getIn = () => { if (this.rover && !this.busy) this.answer = 'rover'; };
  press(code: string) {
    if (code === 'KeyE') this.use();
    if (code === 'KeyF') this.getIn();
    if (code === 'KeyB' && !this.trip.noBuild && !this.busy && Math.hypot(this.w.me.x, this.w.me.z) < 85) this.answer = 'build';
  }
  hint() { return this.near && !this.busy ? this.near.says : null; }
  goal() { return this.trip.goal ?? null; }
  lamps() { return this.busy ? [] : marksOf(this.w, this.things(), this.w.me); }
  card(): Card {
    const k = this.learns;
    return {
      kind: 'walk', rover: this.rover, pilot: this.trip.pilot ? this.pilot : null,
      keys: k && this.t > 0.6 ? { walk: k.walk > 1.5, run: k.run > 1, jump: k.jump > 1, look: k.look > 0.3 } : null,
    };
  }

  // ---------- the camera ----------

  drag(dx: number, dy: number) {
    this.yaw -= dx * 0.0052;
    this.tip = clamp(this.tip + dy * 0.0036, -0.45, 1.1);
    this.dragged = 0;
    if (this.learns) this.learns.look += (Math.abs(dx) + Math.abs(dy)) * 0.003;
  }
  wheel(dy: number) { this.far = clamp(this.far * (1 + clamp(dy, -120, 120) * 0.0012), 5, 17); }

  shoot(shot: Shot, dt: number) {
    const { w, hands: h } = this;
    const { me, floor } = w;
    const ease = (k: number) => 1 - Math.exp(-k * dt);
    const v = Math.hypot(me.vx, me.vz);
    const fast = smooth(4.6, 7.4, v);
    this.still = v < 0.3 && me.ground ? this.still + dt : 0;

    // It turns along with whoever walks across the picture, but never swings round when one walks towards it.
    this.dragged = h.dragging ? 0 : this.dragged + dt;
    const off = v > 0.8 ? wrap(Math.atan2(me.vx, me.vz) - this.yaw) : 0;
    const want = Math.sin(off) * Math.cos(off / 2) * (1 - smooth(2.2, 2.9, Math.abs(off))) * mix(0.85, 1.1, fast) * clamp(v / 4) * smooth(0.7, 2.4, this.dragged) * (me.ground ? 1 : 0.4);
    // Two who talk are seen a little from the side, over one shoulder.
    const talk = this.p.talk.line !== null && this.company && v < 0.5 && this.dragged > 2;
    let round = 0;
    if (talk && this.company) {
      const to = Math.atan2(this.company.x - me.x, this.company.z - me.z);
      round = clamp(wrap(to + (Math.sign(wrap(this.yaw - to)) || 1) * 0.62 - this.yaw) * 1.5, -0.8, 0.8);
    }
    this.speaks += ((this.p.talk.busy ? 1 : 0) - this.speaks) * ease(2);
    this.swing += (want + round - this.swing) * ease(3.2);
    this.yaw += this.swing * dt;

    // A small jump stays in the picture. Only a high one takes the camera along.
    if (me.ground) this.base += (me.y + me.soft - this.base) * ease(4.5);
    else if (me.y < this.base) this.base += (me.y - this.base) * ease(7);
    const up = Math.max(0, me.y - this.base);
    const high = this.base + 0.35 * Math.min(up, 2.4) + Math.max(0, up - 2.4);
    const look = ease(2.4);
    this.lead.x += (me.vx * 0.26 - this.lead.x) * look;
    this.lead.z += (me.vz * 0.26 - this.lead.z) * look;
    const at = ease(11);
    this.mid.x += (me.x + this.lead.x - this.mid.x) * at;
    this.mid.z += (me.z + this.lead.z - this.mid.z) * at;
    this.mid.y += (high - this.mid.y) * ease(10);

    // Between houses it looks from higher up, and out in the open it stays low, where the far hills are.
    const near = around(floor, me.x, me.z, 15);
    const houses = clamp(near.filter(n => n.w.r > 5).length / 3);
    const view = floor.roof ? 0 : this.view();
    this.low += (mix(mix(0.27, 0.33, houses), 0.13, view * (1 - houses * 0.5)) - this.low) * ease(0.9);
    const far = this.far * (floor.roof ? 0.82 : 1) * mix(0.94, 1.14, fast) * mix(1, 1.1, view) * (1 - this.speaks * 0.14);

    // Something stands between the camera and the pilot: it looks over it, or comes closer.
    const from = V(this.mid.x, this.mid.y + 1.95, this.mid.z);
    const solid = (x: number, z: number) => near.reduce((m, { w: o, base }) => {
      const d2 = (x - o.x) ** 2 + (z - o.z) ** 2;
      return d2 > o.r * o.r ? m : Math.max(m, base + (o.bulk ?? o.top)?.(x, z)! || base + o.high);
    }, floor.at(x, z));
    const ground = Array.from({ length: 14 }, () => 0);
    /** How far the eye can go back, and how much of the way one sees more than the helmet. */
    const free = (pitch: number): [number, number] => {
      const flat = Math.cos(pitch) * far;
      const rise = Math.sin(pitch) * far;
      let room = 1;
      for (let i = 1; i <= 13; i++) {
        const t = i / 13;
        const [x, y, z] = [from.x - Math.sin(this.yaw) * flat * t, from.y + rise * t, from.z - Math.cos(this.yaw) * flat * t];
        ground[i] = solid(x, z);
        if (y < ground[i] + 0.2 + 0.35 * t || (floor.roof && y > floor.roof(x, z) - 0.4)) { room = (i - 1) / 13; break; }
      }
      // The same from the eye to the boots.
      const eye = from.y + rise * room;
      const boots = Math.min(from.y - 1.5, me.y + 0.45);
      for (let i = 2; i < 13 * room; i++) if (mix(boots, eye, i / 13 / room) < ground[i]) return [room, i / 13];
      return [room, 1];
    };
    const pitch = clamp(this.low + this.tip, -0.18, 1.3);
    let least = Infinity;
    let best = 0;
    for (let add = 0; add <= 1.15; add += 0.115) {
      const p = Math.min(1.36, pitch + add);
      const [room, body] = free(p);
      const cost = add + (1 - room) * 2.6 + (1 - body) * 0.9 - (Math.abs(add - this.overTo) < 0.01 ? 0.08 : 0);
      if (cost < least - 1e-6) { least = cost; best = add; }
      if (best === 0 && least <= 0) break;
    }
    this.overTo = best;
    this.over += (best - this.over) * ease(best > this.over ? 4.5 : 1.1);
    const p = Math.min(1.36, pitch + this.over);
    const room = Math.max(0.2, free(p)[0]);
    this.close += (room - this.close) * ease(room < this.close ? 13 : 1.6);

    const d = far * this.close;
    const flat = Math.cos(p) * d;
    shot.eye = V(from.x - Math.sin(this.yaw) * flat, from.y + Math.sin(p) * d, from.z - Math.cos(this.yaw) * flat);
    if (floor.roof) shot.eye.y = Math.min(shot.eye.y, floor.roof(shot.eye.x, shot.eye.z) - 0.4);
    // While somebody speaks, both stand a little higher in the picture, above the words.
    shot.aim = V(from.x, from.y + 0.25 - 0.25 * p - this.speaks * 0.95, from.z);
    shot.speed = Math.min(4000, 3.2 * Math.exp(this.t * 3.6));
    shot.wide = mix(50, 56, fast);
    shot.model = 0.3;
    shot.shadows = 58;
    shot.light = V(from.x + Math.sin(this.yaw) * 26, me.y, from.z + Math.cos(this.yaw) * 26);
  }
  private seen = 0;
  /** How far one can see over the land, 0 to 1. */
  private view() {
    const { me, floor } = this.w;
    let open = 0;
    for (const d of [22, 40, 65, 100, 150]) if (floor.at(me.x + Math.sin(this.yaw) * d, me.z + Math.cos(this.yaw) * d) < me.y + 1.2 + d * 0.02) open += 0.2;
    return (this.seen += (open - this.seen) * 0.05);
  }
}

/** Where one stands after climbing out of the rover. */
export function outOfRover(w: World) {
  const { x, z, turn } = w.r;
  const side = (k: number) => ({ x: x + Math.cos(turn) * k, z: z - Math.sin(turn) * k });
  const free = (p: { x: number; z: number }) => { const q = roomNear(w.openLand, p.x, p.z); return Math.hypot(q.x - p.x, q.z - p.z); };
  const [l, r] = [side(3), side(-3)];
  return { ...(free(l) <= free(r) ? l : r), turn, glide: true };
}

/** Where the lamps of these things are on the screen, or at which edge one has to look for them. Three at most, orange first. */
export function marksOf(w: World, things: Thing[], me: { x: number; z: number }): Mark[] {
  const cam = w.stage.camera;
  cam.updateMatrixWorld();
  const [wide, tall] = [window.innerWidth, window.innerHeight];
  const all = things.filter(t => t.lamp && !t.off)
    .map(t => ({ t, far: Math.hypot(t.x - me.x, t.z - me.z) }))
    .filter(({ t, far }) => far > (t.r ?? 2.8) + 0.6)
    .sort((a, b) => (a.t.lamp === b.t.lamp ? a.far - b.far : a.t.lamp === 'orange' ? -1 : 1))
    .slice(0, 3)
    .map(({ t, far }): Mark => {
      const p = V(t.x, (t.y ?? w.floor.at(t.x, t.z)) + (t.high ?? 3.4), t.z).applyMatrix4(cam.matrixWorldInverse);
      const kind = t.lamp!;
      const k = 1 / (Math.tan((cam.fov * Math.PI) / 360) * Math.max(0.01, -p.z));
      const [x, y] = [wide / 2 + (p.x * k * tall) / 2, tall / 2 - (p.y * k * tall) / 2];
      if (p.z < -0.5 && x > 46 && x < wide - 46) return { x, y: clamp(y, 74, tall - 96), kind, far, edge: null };
      // It is beside or behind the picture: a lamp at the edge shows which way to turn. The further behind, the lower it hangs.
      const side = Math.sign(p.x) || 1;
      const behind = smooth(0.6, 3.1, Math.abs(Math.atan2(p.x, -p.z)));
      return { x: side < 0 ? 40 : wide - 40, y: tall * mix(0.4, 0.68, behind), kind, far, edge: side < 0 ? Math.PI - behind * 0.9 : behind * 0.9 };
    });
  // Lamps at the same edge hang one below the other.
  for (const side of [-1, 1]) {
    const mine = all.filter(m => m.edge !== null && Math.sign(m.x - wide / 2) === side).sort((a, b) => a.y - b.y);
    mine.forEach((m, i) => { if (i) m.y = Math.max(m.y, mine[i - 1].y + 66); });
  }
  return all;
}
