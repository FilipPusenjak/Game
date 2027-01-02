// Out into the black dust on a rope, and back again. One sees five metres, the wind pushes, and behind one's back a bell is rung.
// The rules are in rules/dark.ts.
import { grip, star, gust, hums, fromStart } from '../darkSound';
import { ding } from '../music';
import type { Play } from '../play';
import { blowAt, FAR, FENCE, GLOVE, gustsOf, haul, knowsWay, onWay, REACH, sure, trudge, trudger, type Blow, type Gust, type Trudger } from '../rules/dark';
import { clamp, mix, smooth } from '../rules/noise';
import { newWalker } from '../rules/walk';
import { Lifeline, Outside, Streaks, type Darkness } from '../scene/darkness';
import type { Somebody } from '../scene/people';
import { call, goal, today, words } from '../story/words';
import type { Card } from '../view';
import { V } from '../world';
import { Mode, type Noise, type Shot } from './mode';

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** From here on one sees nothing of the town any more. */
const AWAY = 20;
/** Where the lamp of the pilot goes out on the way back, and where the first lamps of the others are. */
const LAMP_OUT = 46;
export const ROW = 25;
/** On the way home one sees the two of them from the side, hand over hand. When the lamps begin, one looks where they look. 1 is from the side, 0 from behind. */
const fromSide = (s: number) => smooth(ROW + 10, LAMP_OUT - 2, s);
const SIDE = 1.2;

/** What goes on out there, whether anybody walks or not: the wind, the sand, the rope and the bell. */
export class Night {
  outside: Outside;
  me: Trudger = trudger(0.6);
  blow: Blow;
  t = 0;
  /** 0 to 1: how much the wind may blow. Less while people talk. */
  wild = 1;
  /** nobody is on the rope yet */
  tied = false;
  /** Uma, once she is on the rope too */
  uma: Somebody | null = null;
  /** the glove has been picked up */
  glove = false;
  /** how loud the bell is rung, and how long until the next stroke */
  bell = true;
  private next = 1.2;
  private note = 0.5;
  private streaks = new Streaks();
  private line: Lifeline;
  private wind = V(0, 0, 1);
  private gusts: Gust[];
  constructor(private p: Play, private d: Darkness) {
    const w = p.world;
    this.gusts = gustsOf(p.game!.seed);
    this.blow = blowAt(this.gusts, 0);
    this.outside = new Outside(w);
    this.line = new Lifeline(w);
    d.own(this.outside.group, () => this.outside.remove());
    d.own(this.outside.glows);
    d.own(this.streaks.mesh, () => this.streaks.remove());
    d.own(this.line.mesh, () => this.line.remove());
    d.own(null, w.also(dt => this.move(dt)));
    d.own(null, () => { w.pilot.haul = 0; });
    fromStart();
  }
  /** From here on there are two on the rope. The wind has nearly done its worst: there is twice as much time between the gusts. */
  together(uma: Somebody, me: Trudger) {
    this.uma = uma;
    this.me = me;
    this.t = 0;
    this.gusts = gustsOf(this.p.game!.seed + 1, 9, 9);
  }
  /** The time of the gusts stands still while somebody talks, so nobody is blown over by a line. */
  private move(dt: number) {
    const { w } = this;
    const { me } = this;
    const out = smooth(4, AWAY, me.s);
    w.town.group.visible = me.s < AWAY + 2;
    this.d.set(1, mix(0.62, 1, out), 1.6);
    if (this.wild > 0.5) this.t += dt;
    const b = this.blow = blowAt(this.gusts, this.t);
    const k = this.wild;
    const time = w.time;
    // It always blows a little, and it turns slowly.
    const blows = (3.2 + 1.2 * Math.sin(time * 0.7)) * mix(0.5, 1, k) + b.now * 17 * k + b.soon * (1 - b.now) * 3 * k;
    const want = V(b.x, 0, b.z);
    this.wind.lerp(want.multiplyScalar(blows), 1 - Math.exp(-dt * 4));
    const pilot = w.pilot;
    const chest = V(pilot.position.x + Math.sin(me.turn) * 0.5, pilot.position.y + 1.4, pilot.position.z + Math.cos(me.turn) * 0.5);
    const shines = V(Math.sin(me.turn), -0.1, Math.cos(me.turn)).normalize();
    this.streaks.move(dt, time, V(w.me.x, w.land.at(w.me.x, w.me.z) + 2, w.me.z), this.wind, chest, shines, (0.5 + 0.9 * b.now * k + 0.3 * b.soon * k) * (0.25 + 0.75 * pilot.lamp));
    const cam = w.stage.camera.position;
    const side = Math.atan2(w.me.x - cam.x, w.me.z - cam.z);
    const pan = (x: number, z: number) => Math.sin(wrap(side - Math.atan2(x - cam.x, z - cam.z)));
    gust(b.now * k, b.soon * (1 - b.now) * k, -Math.sin(wrap(side - Math.atan2(-b.x, -b.z))) * -1);
    // A wall of dust runs in front of every gust, so that one also sees it come.
    if (k > 0.5 && b.soon > 0.25 && b.now < 0.9 && Math.random() < dt * 34) {
      const near = mix(13, 2, b.soon);
      const q = (Math.random() - 0.5) * 16;
      w.dust.puff({ at: V(w.me.x - b.x * near + b.z * q, w.land.at(w.me.x, w.me.z) + 0.6 + Math.random() * 1.6, w.me.z - b.z * near - b.x * q), n: 2, spread: 1.2, size: 1.2, grows: 2.6, life: 1, a: 0.22, color: '#8a5038', speed: V(b.x * 8, 0.5, b.z * 8) });
    }
    if (this.bell && (this.next -= dt) < 0) {
      this.next = 2.9;
      const far = clamp(me.s / FAR);
      const home = onWay(0);
      this.d.from.set(home.x, 0, home.z);
      this.d.wave = 1;
      star(mix(0.9, 0.34, far), pan(home.x, home.z) * 0.8);
      ding('bellFar');
    }
    // She hums. One hears it before one sees anything.
    const u = this.outside.seat;
    if (!this.uma && me.s > FAR - 27 && (this.note -= dt) < 0) this.note = hums(smooth(FAR - 27, FAR - 3, me.s) * 0.9 + 0.1, pan(u.x, u.z) * 0.8);
    this.outside.move(time, cam);
    this.rope();
  }
  private get w() { return this.p.world; }
  private rope() {
    const { me, w, uma } = this;
    this.line.mesh.visible = true;
    const belt = V(w.me.x - Math.sin(w.me.turn) * 0.1, w.me.y + 0.92, w.me.z - Math.cos(w.me.turn) * 0.1);
    const hand = uma ? V(w.me.x + Math.sin(w.me.turn) * 0.6, w.me.y + 1.1, w.me.z + Math.cos(w.me.turn) * 0.6) : belt;
    const gap = uma ? Math.hypot(uma.x - w.me.x, uma.z - w.me.z) : 0;
    const hangs = uma ? 9 : 2.6;
    this.line.draw(d => {
      if (d < gap) { const t = d / gap; return V(mix(uma!.x, belt.x, t), mix(w.land.at(uma!.x, uma!.z) + 0.95, belt.y, t) - Math.sin(t * Math.PI) * 0.22, mix(uma!.z, belt.z, t)); }
      const q = d - gap;
      const s = Math.max(-3, me.s - q);
      const at = onWay(Math.max(0, s));
      const beside = me.off * Math.exp(-q / 4) + 0.16 * Math.sin(s * 0.9) * smooth(0, 3, q);
      const x = at.x + Math.cos(at.turn) * beside + (s < 0 ? Math.sin(at.turn) * s : 0);
      const z = at.z - Math.sin(at.turn) * beside + (s < 0 ? Math.cos(at.turn) * s : 0);
      const ground = w.land.at(x, z) + 0.07;
      // On the way back it is tight, and runs from hand to hand.
      const from = belt.clone().lerp(hand, clamp(q / 0.5));
      const lift = mix(from.y, ground + (uma ? 0.45 : 0), smooth(uma ? 0.6 : 0, hangs, q));
      const k = Math.exp(-Math.max(0, q - (uma ? 0.6 : 0)) * 1.4);
      return V(mix(x, from.x, k), Math.max(ground, lift), mix(z, from.z, k));
    }, Math.min(46, me.s + 3 + gap));
  }
}

/** One way along the rope: out to Uma, or home with her. */
export class RopeWalk extends Mode<'there'> {
  private yaw = 0;
  private tip = 0;
  private dragged = 9;
  private swing = 0;
  private mid = V(0, 0, 0);
  private firm = false;
  private pulls = 0;
  private touched = 0;
  private said = 0;
  constructor(p: Play, private n: Night, private back: boolean) { super(p); }

  begin() {
    const { w, n } = this;
    const { me } = n;
    w.floor = w.openLand;
    w.pilot.visible = true;
    w.pilot.watch = null;
    const p = onWay(me.s);
    if (this.back) { me.turn = p.turn + Math.PI; w.pilot.haul = 1; }
    this.yaw = me.turn + (this.back ? SIDE : 0);
    this.stand(0);
    w.pilot.jumpCut();
    this.mid.set(w.me.x, w.me.y, w.me.z);
    this.p.cutTo();
  }
  end() { this.w.pilot.haul = 0; }
  /** The figure stands where the rules say. */
  private stand(dt: number) {
    const { w, n } = this;
    const { me } = n;
    const y = w.land.at(me.x, me.z);
    const [vx, vz] = dt && me.down <= 0 && me.firm < 0.3 ? [me.vx, me.vz] : [0, 0];
    w.me = { ...newWalker(me.x, me.z, me.turn, w.floor), y, vx, vz, ground: true, walked: w.me.walked + Math.hypot(vx, vz) * dt };
  }

  move(dt: number): Noise {
    const { w, n, hands: h, p } = this;
    const busy = p.talk.busy || this.answer !== null;
    const before = n.me;
    const keys = h.ahead !== 0 || h.right !== 0;
    if (!n.tied) {
      if (!busy && (keys || this.pilot || h.is('Space'))) this.tie();
      this.stand(0);
      return { wind: 0.1 };
    }
    if (keys || h.is('Space')) this.pilot = false;
    const to = this.back ? 0 : FAR;
    const s = busy ? { ahead: 0, right: 0, cam: this.yaw, firm: true } : this.pilot ? knowsWay(n.me, n.blow, to) : { ahead: h.ahead, right: h.right, cam: this.yaw, firm: h.is('Space') };
    if (this.back && this.pilot && !busy && !s.firm && n.me.since > REACH + 0.06) this.pull(n.me.hand === 1 ? -1 : 1);
    n.me = trudge(n.me, s, n.blow, dt, this.back);
    const me = n.me;
    this.firm = me.firm > 0.5;
    if (keys) this.touched += dt;
    this.stand(dt);
    if (me.down > 0) { w.pilot.do('kneel', 0.3); w.me.vx = w.me.vz = 0; } else if (me.firm > 0.3) w.pilot.do('brace', 0.25);
    if (this.back) w.pilot.haul = me.down > 0 || me.firm > 0.3 ? 0 : me.hand || 1;
    if (me.falls > before.falls) { w.shake = 0.5; ding('thump'); w.dust.puff({ at: V(me.x, w.me.y + 0.3, me.z), n: 16, spread: 2.4, size: 0.8, grows: 2, life: 1.2, a: 0.4, color: '#a8624a', speed: V(n.blow.x * 3, 0.8, n.blow.z * 3) }); }
    if (me.stood > before.stood) this.say('stood', 3);
    w.shake = Math.max(w.shake, n.blow.now * 0.12);
    this.words(dt);
    if (this.back) this.home(); else w.pilot.lamp = 1;
    if (!this.back && me.s > FAR - 1.6) this.answer = 'there';
    return { wind: 0.3 + 0.5 * n.blow.now };
  }
  /** One hand reaches past the other one, and pulls. */
  private pull(hand: -1 | 1) {
    const good = hand !== this.n.me.hand && this.n.me.down <= 0 && !this.firm;
    this.n.me = haul(this.n.me, hand, this.firm);
    if (!good) return;
    this.pulls++;
    grip(hand, clamp(this.n.me.glide / 4));
    this.w.shake = Math.max(this.w.shake, 0.05);
  }
  private tie() {
    if (this.n.tied) return;
    this.n.tied = true;
    ding('rope');
    this.w.pilot.do('hold', 0.7);
  }
  private say(key: string, sec = 4) { const l = call(this.p, key); if (l) this.p.talk.once(`dark ${key}`, l, sec); }
  /** At most one thing at a time, and never in the middle of a gust. */
  private words(dt: number) {
    const { s } = this.n.me;
    const { blow } = this.n;
    this.said += dt;
    if (this.back) {
      if (this.t > 1) this.say('turn');
      if (s < FAR * 0.66) this.say('half');
      return;
    }
    if (this.t > 1.2) this.say('out');
    if (blow.n === 0 && blow.soon > 0.05) this.say('gust', 5);
    if (s > FENCE.from - 3) this.say('fence', 4.5);
    const { glove } = this.n.outside;
    if (!this.n.glove && Math.hypot(glove.position.x - this.w.me.x, glove.position.z - this.w.me.z) < 2.4) {
      // Nobody has to bend down for it. It is in the pocket, and somebody will be glad of it.
      this.n.glove = true;
      glove.visible = false;
      ding('hook');
      this.say('glove');
    }
    if (s > GLOVE + 5) this.say('lost', 6);
  }
  /** On the way home the pilot's own lamp goes out. And then, one after the other, there are others. */
  private home() {
    const { n, w } = this;
    const { s } = n.me;
    if (n.uma) {
      // One behind the other, and later side by side, or one could not see where one is going.
      const q = fromSide(s);
      const at = besideRope(Math.min(FAR, s + mix(0.3, 1.9, q)), mix(1.25, 0.25, q));
      const d = Math.hypot(at.x - n.uma.x, at.z - n.uma.z);
      n.uma.hurry = d > 2.6;
      if (d > 0.5) n.uma.dash(at.x, at.z);
    }
    w.pilot.lamp = s > LAMP_OUT ? 1 : s > LAMP_OUT - 3 ? (Math.sin(this.t * 31) * Math.sin(this.t * 13) > 0.1 ? 0.7 : 0.05) : 0;
    if (s < LAMP_OUT - 4) this.say('lampOut', 3.6);
    if (s < 2.2) this.answer = 'there';
  }

  hint() { return !this.n.tied && this.t > 0.4 && !this.p.talk.busy ? words.labels.rope : null; }
  press(code: string) {
    if (this.p.talk.busy || this.answer !== null) return;
    if (!this.n.tied) { if (code === 'KeyE' || code === 'Enter') this.tie(); return; }
    const hand = code === 'KeyA' || code === 'ArrowLeft' ? -1 : code === 'KeyD' || code === 'ArrowRight' ? 1 : 0;
    if (this.back && hand) this.pull(hand);
  }
  drag(dx: number, dy: number) { this.yaw -= dx * 0.0052; this.tip = clamp(this.tip + dy * 0.0036, -0.2, 0.7); this.dragged = 0; }
  goal() { return goal(this.p, !this.n.tied ? 'rope' : this.back ? 'back' : 'fields'); }
  card(): Card {
    const { blow: b } = this.n;
    const say = today(this.p).tips as Record<string, string>;
    const gusts = this.n.tied && b.soon > 0.12 && b.lull === 0 && b.soon < 1.01 ? (b.now > 0.1 ? 'now' : b.soon < 1 ? 'soon' : null) : null;
    const hand = this.back && !this.p.talk.busy && this.answer === null ? (this.n.me.hand === -1 ? 'right' : 'left') : null;
    return { kind: 'dark', at: 'rope', gust: gusts, firm: this.firm, hand, learns: this.pulls < 8, keys: !this.back && this.n.tied && this.touched < 2.5 && !this.pilot, pilot: this.pilot, words: say };
  }

  shoot(shot: Shot, dt: number) {
    const { w, n, hands: h } = this;
    const { me } = n;
    const ease = (k: number) => 1 - Math.exp(-k * dt);
    this.dragged = h.dragging ? 0 : this.dragged + dt;
    // It turns along the way as long as there is something to see, and otherwise along with whoever walks.
    const way = onWay(clamp(me.s + (this.back ? -7 : 7), 0, FAR));
    const to = Math.atan2(way.x - w.me.x, way.z - w.me.z) + (this.back ? SIDE * fromSide(me.s) : 0);
    const known = (this.back ? 1 : sure(me.s)) * smooth(0.5, 1.8, this.dragged);
    const walks = Math.hypot(me.vx, me.vz) > 0.7 && me.down <= 0 ? 1 : 0;
    const off = wrap(me.turn - this.yaw);
    const want = mix(Math.sin(off) * walks * smooth(0.7, 2.4, this.dragged) * 0.9, clamp(wrap(to - this.yaw) * 1.5, -0.9, 0.9), known);
    this.swing += (want - this.swing) * ease(3);
    this.yaw += this.swing * dt;
    this.mid.lerp(V(w.me.x, w.me.y, w.me.z), ease(7));
    // It hides behind the pilot, low and near, and is pushed about a little itself.
    const t = w.time;
    // Towards the end it goes up a little, because there is more and more to see.
    const many = this.back ? smooth(ROW + 2, 8, me.s) : 0;
    const far = mix(5.6, 7.4, many) - 0.5 * n.blow.now;
    const pitch = mix(0.2, 0.36, many) + this.tip;
    const a = this.yaw + 0.05 * Math.sin(t * 0.6);
    const aside = 0.55;
    const flat = Math.cos(pitch) * far;
    shot.eye = V(this.mid.x - Math.sin(a) * flat - Math.cos(a) * aside + n.blow.x * n.blow.now * 0.3, this.mid.y + 1.75 + Math.sin(pitch) * far, this.mid.z - Math.cos(a) * flat + Math.sin(a) * aside + n.blow.z * n.blow.now * 0.3);
    shot.aim = V(this.mid.x + Math.sin(a) * 2.5, this.mid.y + 1.45, this.mid.z + Math.cos(a) * 2.5);
    shot.speed = Math.min(4000, 3.5 * Math.exp(this.t * 3));
    shot.wide = 54;
    shot.model = 0.12;
    shot.shadows = 24;
    shot.light = V(w.me.x, w.me.y, w.me.z);
  }
}
/** Where somebody stands beside the rope: so far along it, and so far to the right. */
export const besideRope = (s: number, side: number) => { const p = onWay(s); return { x: p.x + Math.cos(p.turn) * side, z: p.z - Math.sin(p.turn) * side, turn: p.turn - (Math.PI / 2) * Math.sign(side) }; };
