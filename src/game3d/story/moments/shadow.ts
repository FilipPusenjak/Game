// Month 15: at noon a moon throws its shadow on the land. One drives inside this little night and takes whatever shines.
import type { Scene } from '../../flow';
import { Driving } from '../../modes/driving';
import { Film, type Noise, type Shot } from '../../modes/mode';
import { marksOf } from '../../modes/walking';
import { ding, layers, tune } from '../../music';
import type { Play } from '../../play';
import { newRover } from '../../rules/drive';
import { choose, keepBest } from '../../rules/game';
import { clamp, mix, smooth } from '../../rules/noise';
import { lampPlaces, lampsOf, isLost, LAST, MANY, shadowPilot, shadowStars, shortCut } from '../../rules/shadow';
import { keepStars } from '../../save';
import { LittleNight } from '../../scene/littleNight';
import { chime } from '../../skySound';
import { Birds } from '../../scene/wakeful';
import type { Card, Mark } from '../../view';
import { V } from '../../world';
import { backHome, CAMP } from '../home';
import { call, goal, radio, scene, today } from '../words';

/** The rover waits here for the night, in metres along the curve. */
const WAITS = 26;

/** In the rover, inside the night. */
class NightDrive extends Driving {
  private cuts = false;
  private sunny = 0;
  /** seconds since the night began to run home */
  private runs = 0;
  constructor(p: Play, private n: LittleNight) {
    super(p, {
      goal: goal(p, 'shadow'), quiet: true,
      pilot: r => shadowPilot(p.world.land, n.curve, n.dark, r, n.stones, i => n.taken[i]),
    });
  }
  begin() {
    super.begin();
    this.p.later(0.9, () => radio(this.p, 'into'));
  }
  move(dt: number): Noise {
    const { n, p, w } = this;
    w.r.power = 1;
    const was = n.here;
    const noise = super.move(dt);
    // At the end the night is allowed to run away.
    const inside = n.dark.s > 0 && n.dark.s < n.curve.long - 70;
    // Out of the dark into noon: for a moment one sees nothing.
    if (was > 0.5 && n.here <= 0.5 && inside) w.flashes = Math.max(w.flashes, 0.75);
    this.sunny = n.dark.out > 1.1 ? this.sunny + dt : 0;
    if (inside && this.sunny > 0 && (this.sunny < dt * 1.5 || this.sunny > 8)) {
      const line = call(p, 'outside');
      if (line) p.talk.call(line, 3.2);
      this.sunny = Math.max(this.sunny - 8, dt * 2);
    }
    if (n.dark.s > n.curve.long - LAST + 8) { this.runs += dt; radio(p, 'last', 3); }
    else if (this.t > 13 && !p.talk.line) radio(p, 'front');
    // The more one has found, the more people play.
    layers(clamp(n.found / (n.all * 0.6)));
    if (inside && isLost(n.dark)) this.jump(true);
    if (!this.answer && n.dark.s > n.curve.long) this.answer = 'there';
    return { ...noise, wind: (noise.wind ?? 0) + 0.12 * n.here };
  }
  /** Back into the night, behind a short curtain. */
  private jump(talks: boolean) {
    if (this.cuts || this.answer) return;
    this.cuts = true;
    const { n, p, w } = this;
    const go = () => {
      const q = shortCut(n.curve, n.dark);
      w.r = { ...newRover(q.x, q.z, q.turn, w.land), speed: 14, drove: w.r.drove };
      n.dark = { ...n.dark, me: n.dark.s + 12, out: 0, still: 0 };
      w.tracks.lift();
      this.cuts = false;
      const line = talks && call(p, 'cut');
      if (line) p.talk.call(line, 3.4);
    };
    p.aside((function* () { yield* p.cut(go, 4); })());
  }
  backOnTheWay() { this.jump(false); }
  getOut = () => {};
  /** Once it is known what to do, the sky belongs to the moon. */
  goal() {
    if (this.runs > 0 && this.runs < 5) return goal(this.p, 'last');
    return !this.ends && (this.t < 11 || this.sunny > 0) ? super.goal() : null;
  }
  /** The night is nearly over, and nobody has to run after it any more. */
  private get ends() { return this.answer !== null || this.n.dark.s > this.n.curve.long - 70; }
  /** Out in the sun a lamp shows where the night is. */
  lamps(): Mark[] {
    const { dark, curve } = this.n;
    if (this.sunny < 0.7 || this.ends) return [];
    // At the edge it stays above the card with the stars.
    return marksOf(this.w, [{ id: 'night', says: '', lamp: 'orange', r: 14, high: 9, ...curve.at(dark.s + 10) }], this.w.r).map(m => (m.edge === null ? m : { ...m, y: Math.min(m.y, window.innerHeight * 0.48) }));
  }
  shoot(shot: Shot, dt: number) {
    super.shoot(shot, dt);
    // In the dark the camera sits lower and looks up: half of the picture is sky.
    const k = this.hands.is('KeyQ') ? 0 : smooth(0, 1, this.n.shade.inside);
    const { eye, aim } = shot;
    eye.y = Math.max(eye.y - 0.7 * k, this.w.land.at(eye.x, eye.z) + 2);
    aim.y += 2.1 * k;
    shot.wide += mix(10, 5, clamp(this.w.r.speed / 20)) * k;
  }
  card(): Card {
    const { n } = this;
    return { ...super.card(), power: null, free: false, stones: n.found, all: n.all, stars: n.found ? shadowStars(n.found, n.all) : 0, helper: today(this.p).auto ?? undefined } as Card;
  }
}

/** Noor stands beside the rover and looks up. Then something dark comes over the hills. */
function* itComes(p: Play, n: LittleNight): Scene {
  const w = p.world;
  const a = n.curve.at(WAITS);
  const [fx, fz] = [Math.sin(a.turn), Math.cos(a.turn)];
  const noor = w.person('noor');
  noor.reset();
  noor.put(a.x + fx * 4.6 + fz * 2.1, a.z + fz * 4.6 - fx * 2.1, a.turn + Math.PI - 0.5);
  noor.free = false;
  noor.do('look');
  p.enter(new Film(p, (shot, t) => {
    const k = smooth(0, 7, t);
    const side = mix(4.5, 6.5, k);
    const far = mix(12, 15, k);
    shot.eye = w.ground(a.x + fx * far + fz * side, a.z + fz * far - fx * side, mix(1.5, 2.1, k));
    shot.aim = V(a.x - fx * 10, w.land.at(a.x, a.z) + mix(3.2, 5.5, k), a.z - fz * 10);
    shot.wide = 56;
    shot.speed = 2;
    shot.model = 0.25;
    shot.shadows = 60;
  }, () => ({ wind: 0.05 + 0.5 * smooth(-200, -40, n.dark.s) })));
  p.cutTo();
  p.light();
  p.caption = null;
  yield 1.6;
  n.runs = true;
  yield 2.2;
  noor.do('point', 9);
  ding('bigQuiet', { loud: 0.5 });
  // It runs over her, over the rover and over us.
  yield () => n.dark.s > -2;
  yield 1.1;
}

/** Out in front it gets light again. The night runs away over the mountains, and the birds go out. */
function* itLeaves(p: Play, n: LittleNight): Scene {
  const w = p.world;
  const r = { ...w.r };
  let out = 0;
  p.enter(new Film(p, (shot, t) => {
    const q = n.curve.at(n.dark.s);
    const l = Math.hypot(q.x - r.x, q.z - r.z) || 1;
    const [dx, dz] = [(q.x - r.x) / l, (q.z - r.z) / l];
    shot.eye = w.ground(w.r.x - dx * 15 + dz * 4, w.r.z - dz * 15 - dx * 4, 3.4 + t * 0.35);
    shot.aim = V(w.r.x + dx * 30, w.r.y + 7, w.r.z + dz * 30);
    shot.wide = 58;
    shot.speed = 2.6;
    shot.model = 0.25;
  }, (_, dt) => {
    w.r = { ...w.r, speed: w.r.speed * Math.max(0, 1 - dt * 1.6), slide: 0, power: 1 };
    w.r.x += Math.sin(w.r.turn) * w.r.speed * dt;
    w.r.z += Math.cos(w.r.turn) * w.r.speed * dt;
    w.r.y = w.land.at(w.r.x, w.r.z);
    // Day comes, and one light after the other goes out.
    if (n.here < 0.4 && (out += dt * (4 + n.birds.all.length * 0.32)) >= 1) {
      out -= 1;
      const b = n.birds.all.find(x => !x.out);
      if (b) {
        b.out = true;
        w.dust.puff({ at: b.p, n: 3, spread: 1, size: 0.25, grows: 0.1, life: 0.9, color: '#fff3dc', a: 0.9, falls: 2 });
        ding('lampOff');
      }
    }
    return { motor: 0.35, wind: 0.1 };
  }));
  yield 2.6;
  radio(p, 'end', 4);
  yield () => n.birds.all.every(b => b.fire <= 0);
  yield 1.4;
}

export function* littleNight(p: Play): Scene {
  const w = p.world;
  let best = 0;
  let most = 0;
  for (;;) {
    yield* p.dark();
    w.tidy.forEach(f => f());
    for (const s of w.people.values()) s.hide();
    w.pilot.visible = false;
    w.hour(12);
    tune('quiet');
    const n = new LittleNight(w, 1 + (Math.floor(w.time * 7) + p.game!.seed) % 9973);
    n.runs = false;
    const a = n.curve.at(WAITS);
    w.r = { ...newRover(a.x, a.z, a.turn, w.land), power: 1 };
    w.rover.visible = true;
    w.tracks.lift();
    w.feels = w.r;
    yield* p.may(itComes(p, n));
    // Whoever did not want to wait finds the night already here.
    n.runs = true;
    if (n.dark.s < -2) n.dark = { ...n.dark, s: -2 };
    w.person('noor').hide();
    n.onTake = (q, row) => {
      chime(row, q.worth > 1);
      if (n.found >= n.all) radio(p, 'every');
      else radio(p, 'first');
    };
    tune('night');
    const drive = new NightDrive(p, n);
    p.cutTo();
    drive.pilot = p.robot;
    yield* p.play(drive);
    yield* itLeaves(p, n);
    const stars = shadowStars(n.found, n.all);
    keepStars('shadow', stars);
    best = Math.max(best, stars);
    most = Math.max(most, n.found);
    const then = yield* p.show({
      title: today(p).name, rows: [{ name: 'Stones that shine', note: String(n.found), stars }], text: 'The moon comes round three times a day.',
      buttons: [{ id: 'home', label: 'Home' }, { id: 'again', label: 'Wait for the next one', quiet: true }],
    });
    if (then === 'home') {
      p.game = choose(keepBest(p.game!, 'shadow', best), 'shadow', most >= n.all * MANY ? 'many' : 'few');
      p.game = choose(p.game, 'lamps', String(lampsOf(most)));
      yield* p.dark();
      n.remove();
      break;
    }
  }
  // Uma has found poles for them.
  yield* backHome(p, 17.7);
  tune('town');
  layers(p.game!.town.length / 36);
  w.pilot.visible = false;
  yield* p.may(theyLight(p));
}

/** Uma says what a blue lamp means. Then the birds fly out of the rover, one after the other, and each one moves into a lamp. */
function* theyLight(p: Play): Scene {
  const w = p.world;
  const uma = w.person('uma');
  let street = 0;
  p.enter(new Film(p, (shot, _, dt) => {
    if (street) street += dt;
    const k = smooth(0, 2.4, street);
    const far = smooth(2, 9, street);
    // First her face. Then past her shoulder along the street, and slowly back.
    shot.eye = V(mix(uma.x - 3.9, mix(-74, -84, far), k), w.land.at(-74, 8) + mix(1.9, mix(2.5, 4.6, far), k), mix(uma.z + 3.7, mix(5, 4, far), k));
    shot.aim = V(mix(uma.x, mix(-52, -54, far), k), w.land.at(-64, 9) + mix(1.75, mix(4, 3.2, far), k), mix(uma.z, mix(15, 13, far), k));
    shot.wide = mix(40, 52, k);
    shot.speed = 6;
    shot.model = 0.7;
  }));
  p.cutTo();
  uma.face(uma.x - 3.4, uma.z + 3.2);
  uma.holds = 'blue';
  yield 0.8;
  yield* p.say(scene(p, 'blue'));
  uma.holds = null;
  uma.face(-50, 14);
  street = 0.01;
  w.hour(18.3, 7);
  yield 1.6;
  const places = lampPlaces(Number(p.game!.choices.lamps));
  const lit: typeof places = [];
  const birds = new Birds(w);
  // Three fly to each lamp, and the first one lights it.
  birds.onHome = i => {
    const q = places[Math.floor(i / 3)];
    if (lit.includes(q)) return;
    lit.push(q);
    w.town.posts(lit);
    ding('lampOn');
    chime(lit.length - 1);
  };
  const stop = w.also((dt, time) => birds.move(dt, time, { ...CAMP.rover, y: w.land.at(CAMP.rover.x, CAMP.rover.z), vx: 0, vz: 0 }, 1));
  const away = () => { stop(); birds.remove(); w.tidy.delete(away); };
  w.tidy.add(away);
  for (const { x, z } of places) {
    for (let i = 0; i < 3; i++) {
      birds.add(CAMP.rover.x, w.land.at(CAMP.rover.x, CAMP.rover.z) + 2, CAMP.rover.z, false, V(x, w.land.at(x, z) + 3.6, z));
      yield 0.09;
    }
  }
  const end = w.time + 7;
  yield () => lit.length === places.length || w.time > end;
  away();
  w.town.posts(places);
  yield 1.4;
}
