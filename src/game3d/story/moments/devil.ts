// Month 36: the solar fields are brown, and the best broom on Mars is ninety metres high. It runs after warm tracks.
import type { Scene } from '../../flow';
import { Driving } from '../../modes/driving';
import { marksOf } from '../../modes/walking';
import { Film, type Noise, type Shot } from '../../modes/mode';
import { ding, tune } from '../../music';
import type { Play } from '../../play';
import { devilPilot, devilStars, isOpen, keepOut, LIKES, LOOKS, lost, startAt, steerDown, toward, type Line } from '../../rules/devil';
import { newRover } from '../../rules/drive';
import { choose, keepBest } from '../../rules/game';
import { clamp, mix, smooth } from '../../rules/noise';
import { keepStars } from '../../save';
import { Broom, hangOut } from '../../scene/broom';
import { chime } from '../../skySound';
import type { Card } from '../../view';
import { V } from '../../world';
import { backHome, setUp } from '../home';
import { goal, radio, today } from '../words';

/** One leads the devil with one's own tracks, and sees both from above. */
class Leading extends Driving {
  yaw = LOOKS;
  private pitch = 0.33;
  private mid = { x: 0, z: 0, far: 70, up: 0, over: 0 };
  /** where the rover flies, while it is up in the column */
  private up: { t: number; from: { x: number; y: number; z: number; turn: number } } | null = null;
  private fast = false;
  constructor(p: Play, private b: Broom) {
    const w = p.world;
    const pilot = devilPilot(b.yard, w.land);
    super(p, {
      quiet: true,
      pilot: r => pilot(r, b.hunt, 1 / 60),
      hands: (h, r) => toward(r, ...this.keys(), h.is('Space')),
    });
    this.mid.x = w.r.x + Math.sin(LOOKS) * 4;
    this.mid.z = w.r.z + Math.cos(LOOKS) * 4;
  }
  /** Where the keys point, as seen on the screen. */
  private keys(): [number, number] {
    const { hands: h } = this;
    const [s, c] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    return [c * h.right - s * h.ahead, -s * h.right - c * h.ahead];
  }
  goal() {
    const { devil: { does }, clean } = this.b.hunt;
    if (this.b.done) return goal(this.p, 'lose');
    if (does === 'dances' || does === 'bored') return goal(this.p, 'fetch');
    // Whoever has done two of them knows what to do.
    return clean.filter(c => c >= 1).length < 2 ? goal(this.p, 'lead') : null;
  }
  move(dt: number): Noise {
    const { w, b, p } = this;
    w.r.power = 1;
    if (this.up) return this.fly(dt);
    const noise = super.move(dt);
    const r = keepOut(w.r, b.yard.blocks, dt);
    if (r !== w.r) {
      if (r.bump > 0.2 && !this.fast) { ding('crate', { loud: 0.4 }); w.bounce(0.2); }
      this.fast = r.bump > 0.2;
      r.y = r.ground ? w.land.at(r.x, r.z) : r.y;
      w.r = r;
    }
    const { devil, bare } = b.hunt;
    if (!p.talk.line && b.yard.lines.some((l, i) => !bare[i] && Math.hypot(l.x - devil.x, l.z - devil.z) < LIKES + 15)) radio(p, 'nearWashing', 2.6);
    if (this.t > 150 && !this.b.done) p.leave = 'Clean enough';
    return noise;
  }
  /** Up it goes, round and round, and down again somewhere else. Nobody gets hurt. */
  lift() {
    const { x, y, z, turn } = this.w.r;
    this.up = { t: 0, from: { x, y, z, turn } };
    this.w.tracks.lift();
    ding('splash', { loud: 0.5 });
  }
  private fly(dt: number): Noise {
    const { w, b } = this;
    const u = this.up!;
    u.t += dt;
    const k = clamp(u.t / 2.9);
    // While it goes round, one may still choose the side where one comes down.
    if (k < 0.6 && !this.pilot) b.hunt = steerDown(b.hunt, b.yard, w.land, ...this.keys());
    const { devil, to } = b.hunt;
    const a = Math.atan2(u.from.x - devil.x, u.from.z - devil.z) + u.t * 5.2;
    const rise = smooth(0, 0.7, k);
    const at = V(devil.x + Math.sin(a) * 8.5, w.land.at(devil.x, devil.z) + 1 + rise * 13, devil.z + Math.cos(a) * 8.5);
    at.lerp(V(u.from.x, u.from.y, u.from.z), 1 - smooth(0, 0.16, k));
    const down = smooth(0.66, 1, k);
    const land = w.land.at(to.x, to.z);
    at.set(mix(at.x, to.x, down), mix(at.y, land + 0.2, down * down), mix(at.z, to.z, down));
    w.r = { ...w.r, x: at.x, y: at.y, z: at.z, turn: mix(u.from.turn + u.t * 6.5, to.turn + Math.round((u.from.turn + 18.85 - to.turn) / 6.2832) * 6.2832, down), speed: 0, slide: 0, vy: 0, ground: false };
    w.feels = w.r;
    if (k >= 1) this.up = null;
    return { motor: 0.2, turns: 0.9, wind: 0.7 };
  }
  /** It has put the rover down. */
  down() {
    const { w, b } = this;
    const { to } = b.hunt;
    this.up = null;
    w.r = newRover(to.x, to.z, to.turn, w.land);
    w.bounce(0.9);
    w.shake = Math.max(w.shake, 0.35);
    ding('crate', { loud: 0.8 });
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * 6.283;
      w.dust.puff({ at: V(to.x + Math.sin(a) * 2, w.r.y + 0.2, to.z + Math.cos(a) * 2), speed: V(Math.sin(a) * 8, 2, Math.cos(a) * 8), spread: 1, size: 1.5, grows: 5, life: 1.5, a: 0.3, color: '#fbc9a2', drag: 1.6 });
    }
  }
  getOut = () => {};
  backOnTheWay() {
    if (this.up) return;
    // Out from between the houses, back to open land.
    const { w } = this;
    const a = Math.atan2(w.r.x, w.r.z);
    for (let r = Math.max(60, Math.hypot(w.r.x, w.r.z)); r < 130; r += 4) {
      const q = { x: Math.sin(a) * r, z: Math.cos(a) * r };
      if (isOpen(w.land, this.b.yard, q, 4)) { w.r = newRover(q.x, q.z, a, w.land); w.tracks.lift(); return; }
    }
  }
  drag(dx: number, dy = 0) {
    this.yaw -= dx * 0.005;
    this.pitch = clamp(this.pitch + dy * 0.003, 0.24, 0.95);
  }
  shoot(shot: Shot, dt: number) {
    const { w, b, mid } = this;
    const { r } = w;
    const d = b.hunt.devil;
    const [s, c] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    const gap = Math.hypot(d.x - r.x, d.z - r.z);
    // At the beginning the camera comes down from above.
    if (this.t < 0.05) Object.assign(mid, { far: 105, up: 0.3 });
    // Both stay in the picture, as long as the devil is not at the other end of the world. Before it comes, one has to find it.
    const wide = d.does === 'dances' ? 75 : 46;
    const k = gap > 1 ? Math.min(0.42, wide / gap) : 0;
    // What is between both along the view needs more room: otherwise the rover hides behind the cards at the lower edge.
    const deep = Math.abs((d.x - r.x) * s + (d.z - r.z) * c) * Math.min(1, (wide * 2.2) / (gap || 1));
    // And a look at the next brown field.
    const next = b.next;
    const l = next ? Math.hypot(next.x - r.x, next.z - r.z) || 1 : 1;
    const peek = next && gap < 90 ? Math.min(13, l * 0.3) : 0;
    const go = Math.min(1, dt * 2.2);
    const x = mix(r.x, d.x, k) + (next ? ((next.x - r.x) / l) * peek : 0);
    const z = mix(r.z, d.z, k) + (next ? ((next.z - r.z) / l) * peek : 0);
    // Whoever is nearer to the eye, the rover or the devil, stays above the cards at the lower edge.
    const toUs = (q: { x: number; z: number }) => (q.x - x) * s + (q.z - z) * c;
    const low = clamp(Math.max(toUs(r), gap < wide * 2.2 ? toUs(d) : -99) - (0.38 * mid.far - 8), 0, 60);
    mid.x += (x + s * low - mid.x) * go;
    mid.z += (z + c * low - mid.z) * go;
    mid.far += (clamp(44 + Math.min(gap, wide * 2.2) * 0.5 + deep * 0.34, 56, 140) - mid.far) * Math.min(1, dt * 1.2);
    // Behind a house one would not see the rover: then the camera looks down more steeply.
    const hides = b.yard.blocks.some(q => { const along = (q.x - r.x) * s + (q.z - r.z) * c; return along > 2 && along < 22 && Math.abs((q.x - r.x) * c - (q.z - r.z) * s) < 6.5; });
    mid.up += ((hides ? 0.26 : 0) - mid.up) * Math.min(1, dt * 1.6);
    const pitch = Math.min(1.1, this.pitch + mid.up);
    const ground = w.land.at(mid.x, mid.z);
    const flat = Math.cos(pitch) * mid.far;
    shot.eye = V(mid.x + s * flat, ground + Math.sin(pitch) * mid.far + 4, mid.z + c * flat);
    shot.eye.y = Math.max(shot.eye.y, w.land.at(shot.eye.x, shot.eye.z) + 8);
    // No hill may stand between the camera and the rover.
    let over = 0;
    for (let n = 0.1; n < 0.95; n += 0.085) {
      const top = w.land.at(mix(shot.eye.x, r.x, n), mix(shot.eye.z, r.z, n)) + 1.5;
      over = Math.max(over, (top - mix(shot.eye.y, r.y + 1, n)) / (1 - n));
    }
    mid.over += (Math.min(70, over) - mid.over) * Math.min(1, dt * 3);
    shot.eye.y += mid.over;
    shot.aim = V(mid.x, ground + 7, mid.z);
    shot.light = V(mid.x, 0, mid.z);
    shot.shadows = 85;
    shot.wide = 50;
    shot.speed = 9;
    shot.model = 0.55;
  }
  /** One orange lamp: the nearest brown field, or the devil itself. And a blue one over a shirt that lies in the sand. */
  lamps() {
    const { b, w } = this;
    const d = b.hunt.devil;
    if (this.up || this.answer !== null) return [];
    const to = d.does === 'dances' || d.does === 'bored' ? { x: d.x, z: d.z, high: 17 } : b.next && { ...b.next, high: 6 };
    return marksOf(w, [...(to ? [{ id: 'next', says: '', lamp: 'orange' as const, r: 9, ...to }] : []), ...b.hunt.lying.slice(0, 2).map((q, i) => ({ id: `shirt${i}`, says: '', lamp: 'blue' as const, high: 3, ...q }))], w.r);
  }
  card(): Card {
    const { hunt } = this.b;
    return { ...super.card(), power: null, free: false, stones: hunt.clean.filter(x => x >= 1).length, all: hunt.clean.length, icon: 'panel', drag: true, helper: today(this.p).auto ?? undefined } as Card;
  }
}
/** Brown panels, and far behind them somebody who dances. */
function* itDances(p: Play, b: Broom): Scene {
  const w = p.world;
  const { home, fields } = b.yard;
  // The camera stands behind the field, so nothing may be in its way there.
  const clear = (f: { x: number; z: number }) => {
    const l = Math.hypot(home.x - f.x, home.z - f.z) || 1;
    const [dx, dz] = [(home.x - f.x) / l, (home.z - f.z) / l];
    return [14, 17, 20, 24].every(k => isOpen(w.land, b.yard, { x: f.x - dx * k - dz * 13.5, z: f.z - dz * k + dx * 13.5 }, 4)) && isOpen(w.land, b.yard, { x: f.x + dx * 2 - dz * 8.4, z: f.z + dz * 2 + dx * 8.4 }, 1);
  };
  const near = [...fields].sort((x, y) => Math.hypot(x.x - home.x, x.z - home.z) - Math.hypot(y.x - home.x, y.z - home.z));
  const f = near.find(clear) ?? near[0];
  const l = Math.hypot(home.x - f.x, home.z - f.z) || 1;
  const [dx, dz] = [(home.x - f.x) / l, (home.z - f.z) / l];
  const nadia = w.person('nadia');
  const wash = b.yard.lines[0];
  if (wash) {
    // She stays beside her washing until the end.
    nadia.reset();
    nadia.free = false;
    nadia.put(wash.x + Math.cos(wash.turn) * 5.6, wash.z - Math.sin(wash.turn) * 5.6, LOOKS);
    nadia.do('wave', 9999);
  }
  const who = w.person('percival');
  who.reset();
  who.free = false;
  who.put(f.x + dx * 2 - dz * 8.4, f.z + dz * 2 + dx * 8.4, Math.atan2(-dx, -dz) + 0.5);
  who.do('sweep');
  p.enter(new Film(p, (shot, t) => {
    const k = smooth(0, 6.5, t);
    shot.eye = w.ground(f.x - dx * mix(15, 24, k) - dz * mix(13, 15, k), f.z - dz * mix(15, 24, k) + dx * mix(13, 15, k), mix(3.4, 6.5, k));
    shot.aim = V(mix(f.x - dz * 7, home.x, 0.1 + 0.5 * k), w.land.at(f.x, f.z) + mix(3, 17, k), mix(f.z + dx * 7, home.z, 0.1 + 0.5 * k));
    shot.wide = mix(46, 60, k);
    shot.speed = 2.4;
    shot.model = 0.5;
    shot.shadows = 90;
  }, () => ({ wind: 0.25 })));
  p.cutTo();
  p.light();
  p.caption = null;
  yield 3.2;
  who.do('look', 6);
  yield 3.4;
}

/** It bows, and dances away into the evening. */
function* itGoes(p: Play, b: Broom): Scene {
  const w = p.world;
  w.tracks.lift();
  p.enter(new Film(p, (shot, t) => {
    const d = b.hunt.devil;
    const l = Math.hypot(d.x - w.r.x, d.z - w.r.z) || 1;
    const [dx, dz] = [(d.x - w.r.x) / l, (d.z - w.r.z) / l];
    shot.eye = w.ground(w.r.x - dx * 13 + dz * 5, w.r.z - dz * 13 - dx * 5, 3.2 + t * 0.2);
    shot.aim = V(w.r.x + dx * 40, w.r.y + 13, w.r.z + dz * 40);
    shot.wide = 62;
    shot.speed = 3;
    shot.model = 0.2;
    shot.light = V(w.r.x, 0, w.r.z);
    shot.shadows = 60;
  }, (_, dt) => {
    w.r = { ...w.r, speed: 0, slide: 0, y: w.land.at(w.r.x, w.r.z), ground: true, turn: w.r.turn };
    w.feels = w.r;
    void dt;
    return { motor: 0.2, wind: 0.2 };
  }));
  yield 1.4;
  ding('calm');
  yield 6.4;
}

/** Nadia counts her shirts, and behind them the town has power again. */
function* itHangs(p: Play, l: Line): Scene {
  const w = p.world;
  const r = Math.hypot(l.x, l.z) || 1;
  const [ox, oz] = [l.x / r, l.z / r];
  const at = (out: number, side: number): [number, number] => [l.x + ox * out + oz * side, l.z + oz * out - ox * side];
  const [nadia, percival] = [w.person('nadia'), w.person('percival')];
  nadia.free = percival.free = false;
  nadia.put(...at(1.9, -2.5), Math.atan2(ox, oz) + 0.5);
  percival.put(...at(2.3, 1.6), Math.atan2(ox, oz) - 0.6);
  percival.holds = 'broom';
  percival.do('');
  w.pilot.visible = false;
  p.enter(new Film(p, (shot, t) => {
    const k = smooth(0, 9, t);
    const [ex, ez] = at(mix(9.5, 7.6, k), mix(3.2, 1.4, k));
    const [ax, az] = at(-4, -0.4);
    shot.eye = V(ex, Math.max(w.land.at(ex, ez) + 1.2, w.land.at(l.x, l.z) + 2.4), ez);
    shot.aim = V(ax, w.land.at(l.x, l.z) + 1.5, az);
    shot.wide = 46;
    shot.speed = 5;
    shot.model = 0.7;
  }, () => ({ wind: 0.2 })));
  p.cutTo();
  yield 1.2;
}

export function* devil(p: Play): Scene {
  const w = p.world;
  let best = 0;
  let safe = false;
  for (;;) {
    yield* p.dark();
    setUp(p);
    w.tidy.forEach(f => f());
    for (const s of w.people.values()) s.hide();
    w.pilot.visible = false;
    w.hour(16.1);
    tune('drive');
    const b = new Broom(w, p.game!.town, 1 + (p.game!.seed * 7 + Math.floor(w.time * 3)) % 9973);
    const at = startAt(b.yard, w.land);
    w.r = { ...newRover(at.x, at.z, at.turn, w.land), power: 1 };
    w.rover.visible = true;
    w.feels = w.r;
    yield* p.may(itDances(p, b));
    w.person('percival').hide();
    const lead = new Leading(p, b);
    let done = 0;
    b.onEvent = e => {
      if (e.what === 'finds') radio(p, done ? 'again' : 'follows');
      if (e.what === 'bored') radio(p, 'tooFar');
      if (e.what === 'lifts') { lead.lift(); ding('boost'); p.later(1, () => radio(p, 'caught', 2.4)); }
      if (e.what === 'down') lead.down();
      if (e.what === 'clean') {
        chime(done++, true);
        ding('wipe');
        if (b.done) radio(p, 'last'); else radio(p, 'first');
      }
      if (e.what === 'dresses') { ding('flap'); radio(p, 'washing'); }
      if (e.what === 'falls') { ding('flap'); radio(p, 'falls'); }
      if (e.what === 'back') { chime(b.hunt.back); radio(p, 'back'); }
      if (e.what === 'gone') p.nudge('there');
    };
    b.runs = true;
    p.cutTo();
    lead.pilot = p.robot;
    yield* p.play(lead);
    p.leave = null;
    if (b.done) yield* itGoes(p, b);
    const h = b.hunt;
    const stars = b.done ? devilStars(h) : 1;
    const gone = lost(h);
    keepStars('devil', stars);
    best = Math.max(best, stars);
    safe ||= gone === 0;
    const then = yield* p.show({
      title: today(p).name, rows: [{ name: 'Clean fields', note: `${h.clean.filter(c => c >= 1).length} of ${h.clean.length}`, stars }, { name: 'Washing that is missing', note: gone ? String(gone) : 'none' }],
      buttons: [{ id: 'home', label: 'Home' }, { id: 'again', label: 'Dance again', quiet: true }],
    });
    if (then === 'home') {
      p.game = choose(keepBest(p.game!, 'devil', best), 'devil', safe ? 'clean' : 'blown');
      yield* p.dark();
      // The spare fields go back into their box.
      setUp(p);
      hangOut(w, b.yard.lines, gone);
      yield* backHome(p, 17.5);
      tune('town');
      if (b.yard.lines[0]) yield* itHangs(p, b.yard.lines[0]);
      return;
    }
  }
}
