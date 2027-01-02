// Day 8: a race on the Mirror against a car that has already driven it.
import type { Scene } from '../../flow';
import { ding, tune } from '../../music';
import { Film } from '../../modes/mode';
import { EVENING, Racing, type Raced, type RaceWords } from '../../modes/racing';
import type { Play } from '../../play';
import { choose, keepBest } from '../../rules/game';
import { smooth } from '../../rules/noise';
import { BANK, newAhead, newRacer } from '../../rules/race';
import { keepFlight, keepStars, keptFlight } from '../../save';
import { makeCup } from '../../scene/raceCars';
import { makeBanner, beside } from '../../scene/raceTrack';
import { RaceDay, SLOT, STARTER } from '../../scene/raceDay';
import { V } from '../../world';
import { CAMP, everybody, parkRover } from '../home';
import { roam } from '../roam';
import { until } from '../tidy';
import { goal, lines, scene, today } from '../words';

/** Seconds for one round that make the third star. */
const QUICK = 31;
const KEPT = 'race';
const HOME = { id: 'home', label: 'Home for supper' };
const AGAIN = { id: 'again', label: 'Once more' };
/** Here one comes out of the hills: beside the line, behind everybody. */
const GATE = { x: -98, z: 262, r: 26 };

/** The whole town stands on the shore, at the line. */
function crowd(p: Play) {
  const w = p.world;
  const all = everybody(p.game!).filter(id => !['uma', 'ben', 'biscuit', 'percival'].includes(id));
  const front = Math.ceil(all.length / 2);
  all.forEach((id, i) => {
    const row = i < front ? 0 : 1;
    const k = row ? i - front : i;
    const at = beside(-19 + k * 3.1 + row * 1.5 + Math.sin(i * 5) * 0.5, -BANK - 2.2 - row * 2.1 - Math.cos(i * 3) * 0.35);
    const s = w.person(id);
    s.put(at.x, at.z, at.turn + Math.PI / 2);
    s.free = false;
    s.holds = null;
    s.do('');
  });
  // Uma and Ben hold what the two of them could agree on.
  const mid = beside(24, -BANK - 2.6);
  [['uma', -3.2], ['ben', 3.2]].forEach(([id, k]) => {
    const at = beside(24 - (k as number), -BANK - 2.5);
    const s = w.person(id as string);
    s.put(at.x, at.z, mid.turn + Math.PI / 2);
    s.free = false;
    s.holds = null;
    s.do('');
  });
  const flag = beside(STARTER.s, STARTER.off);
  const starter = w.person('percival');
  starter.put(flag.x, flag.z, flag.turn + Math.PI / 2);
  starter.free = false;
  starter.holds = null;
  starter.do('');
  return mid;
}

let stands: { day: RaceDay; away: () => void; line: () => void } | null = null;
/** The lane, her car, and everybody at the line. It stays until "away". */
function prepare(p: Play) {
  const w = p.world;
  w.person('biscuit').hide();
  w.passengers.biscuit.visible = true;
  const mid = crowd(p);
  const day = new RaceDay(w);
  const banner = makeBanner('GO!  (CAREFULLY)');
  banner.position.set(mid.x, w.land.at(mid.x, mid.z), mid.z);
  banner.rotation.y = mid.turn + Math.PI / 2;
  w.scene.add(banner);
  const waits = w.also(dt => day.waits(dt));
  const away = until(() => { waits(); day.remove(); banner.removeFromParent(); stands = null; });
  return stands = { day, away, line: waits };
}
/** Everybody has gone ahead, and one sees from afar what they have built there. */
export function* toTheMirror(p: Play): Scene {
  const w = p.world;
  yield* p.cut(() => {
    prepare(p);
    parkRover(p, CAMP.rover, Math.atan2(GATE.x - CAMP.rover.x, GATE.z - CAMP.rover.z));
    w.pilot.visible = false;
    w.hour(15.5);
    w.hour(EVENING.from, 22);
  }, 3);
  yield* roam(p, {
    goal: goal(p, 'go'), to: { ...GATE, name: 'the Mirror' }, alone: true, drive: true,
    more: at => { if (Math.hypot(at.x - GATE.x, at.z - GATE.z) < 70) for (const s of w.people.values()) if (s.model.visible && s.pose === '') { s.face(at.x, at.z); s.do('wave', 2 + Math.random() * 2); } },
  });
}

export function* race(p: Play): Scene {
  const w = p.world;
  const t = today(p);
  const told: RaceWords = { goals: t.goals, during: t.during, auto: t.auto };
  yield* p.dark(3);
  w.pilot.visible = false;
  w.rover.visible = true;
  w.hour(EVENING.from);
  const { day, away, line } = stands ?? prepare(p);
  line();
  crowd(p);
  day.begin();
  tune('race');
  yield* arrival(p, day);
  let from: 'hairpin' | 'line' = 'hairpin';
  let won = false;
  for (;;) {
    const kept = keptFlight(KEPT);
    const r: Raced = yield* p.play(new Racing(p, day, told, kept, from));
    won ||= r.won;
    const stars = 1 + (r.won ? 1 : 0) + (r.best < QUICK ? 1 : 0);
    if (!kept || r.time < kept.time) keepFlight(KEPT, { trace: r.trace, time: r.time, stars });
    p.game = keepBest(choose(p.game!, 'race', won ? 'won' : 'lost'), 'race', stars);
    keepStars('race', stars);
    p.best.race = Math.max(p.best.race ?? 0, stars);
    const cup = yield* party(p, day, r);
    const a: string = yield* p.show({
      title: r.won ? 'You were first' : 'She was first',
      rows: [
        { name: r.lead < -30 ? 'By a good while' : `By ${Math.max(0.1, Math.abs(r.lead)).toFixed(1)} seconds`, note: r.lead < -30 ? 'The view from the back was very good.' : `${r.time.toFixed(1)} s in all${kept && r.time < kept.time ? ', your best' : ''}`, stars },
        { name: 'Your best round', note: `${r.best.toFixed(1)} s${r.best < QUICK ? '' : `. The third star is under ${QUICK}`}` },
      ],
      // Whoever was second wants to go at once.
      buttons: r.won ? [HOME, AGAIN] : [AGAIN, HOME],
    });
    cup();
    if (a === 'home') break;
    yield* p.dark(4);
    w.pilot.visible = false;
    w.hour(EVENING.from);
    crowd(p);
    from = 'line';
    p.light();
  }
  yield* p.dark();
  away();
  tune(null);
  w.pilot.visible = false;
  w.tracks.lift();
}

/** Salt, a violet car, and everybody. Then one's own rover comes round the bend. */
function* arrival(p: Play, day: RaceDay): Scene {
  const w = p.world;
  day.r = newRacer(-78, 0, w.land);
  day.a = newAhead(SLOT.s, SLOT.hers);
  day.show();
  const step = (_t: number, dt: number) => { day.show(); day.move(dt); return { motor: 0.2, wind: 0.12 }; };
  p.light();
  p.enter(new Film(p, (shot, t) => {
    // Much sky for the words, the low sun in it and under it once more, and a car with nobody in it.
    const k = smooth(0.8, 5.2, t);
    const at = beside(-47 + k * 27, -4.5 + k * 6);
    const look = beside(0, 0).turn + 0.36 * (1 - k) + 0.02;
    shot.eye = V(at.x, w.land.at(at.x, at.z) + 0.8 + k * 0.6, at.z);
    shot.aim = V(at.x + Math.sin(look) * 40, shot.eye.y + 9.5 - k * 6.5, at.z + Math.cos(look) * 40);
    shot.speed = 30;
    shot.wide = 50;
    shot.model = 0.35;
    shot.shadows = 60;
  }, step));
  p.cutTo();
  p.aside(p.words('The race', 'She has already driven it.', 3.6));
  yield* p.may((function* () { yield 5; })());
}

/** Everybody is glad. Her car turns round and round, because it has been told to. */
function* party(p: Play, day: RaceDay, r: Raced): Scene<() => void> {
  const w = p.world;
  const g = p.game!;
  // Here the pilot stands, with everybody around, and the low sun behind them all.
  const here = beside(-7, -4);
  const to = (s: number, off: number) => beside(s, off);
  const starter = w.person('percival');
  yield* p.cut(() => {
    const at = to(-9, 5.2);
    day.r = { ...newRacer(-9, 5.2, w.land), nose: at.turn - 0.75, way: at.turn - 0.75 };
    day.show();
    w.standUp(here.x, here.z, here.turn + Math.PI + 0.35);
    const all = everybody(g).filter(id => id !== 'biscuit' && id !== 'percival');
    all.forEach((id, i) => {
      const k = i / (all.length - 1);
      const row = i % 2;
      const q = to(-7 + Math.cos(0.15 + k * 2.1) * (6 + row * 2.1) + 1, -4.6 - Math.sin(0.15 + k * 2.1) * (5 + row * 2));
      const s = w.person(id);
      s.put(q.x, q.z, Math.atan2(here.x - q.x, here.z - q.z));
      s.do(['cheer', 'clap', 'cheer', 'laugh'][i % 4], 90);
    });
    const at2 = to(-4.9, -3.1);
    starter.put(at2.x, at2.z, Math.atan2(here.x - at2.x, here.z - at2.z));
    starter.do('bow', 2.5);
  }, 3);
  const c = to(17, 1);
  let round = 0;
  const cup = makeCup();
  const stand = to(-4.6, -0.3);
  const ground = w.land.at(stand.x, stand.z);
  const high = 11;
  let falls = -1;
  let down = false;
  cup.visible = false;
  cup.rotation.y = stand.turn + Math.PI - 0.15;
  w.scene.add(cup);
  const gone = until(() => { cup.removeFromParent(); });
  const step = (t: number, dt: number) => {
    // Rings of salt, one after the other. Then it stands still and looks pleased.
    const fast = 1 - smooth(11, 14, t);
    round += dt * 2.5 * fast;
    const R = 4.1;
    day.a = { ...day.a, x: c.x + Math.sin(round) * R, z: c.z + Math.cos(round) * R, nose: round + Math.PI / 2 + 0.95, speed: 10 * fast, swing: 0 };
    day.show();
    day.move(dt);
    if (Math.random() < dt * 0.5 * fast) ding('raceHorn');
    if (falls >= 0) {
      falls += dt;
      const y = Math.max(0, high - falls * 4.2);
      cup.visible = true;
      cup.position.set(stand.x, ground + y, stand.z);
      cup.userData.set(1, Math.sin(falls * 2.4), t, y <= 0);
      if (y <= 0 && !down) {
        down = true;
        ding('crate', { loud: 1 });
        ding('raceBump');
        w.shake = 0.35;
        for (let i = 0; i < 26; i++) { const k = Math.random() * 6.283; w.dust.puff({ at: V(stand.x + Math.sin(k) * 0.6, ground + 0.2, stand.z + Math.cos(k) * 0.6), speed: V(Math.sin(k) * 4, 1.2, Math.cos(k) * 4), spread: 0.8, size: 0.5, grows: 2.4, life: 1, a: 0.4, color: '#fbf3ee', drag: 1.8 }); }
        for (const s of w.people.values()) if (s.model.visible && s.id !== 'percival') s.do(['laugh', 'clap', 'laugh', 'cheer'][Math.floor(Math.random() * 4)], 60);
        starter.do('bow', 2.5);
      }
    }
    return { motor: 0.35 * fast, turns: 0.5 * fast, wind: 0.1 };
  };
  p.enter(new Film(p, (shot, t) => {
    const k = smooth(0, 9, t);
    const at = to(-16.5 + k * 1.5, 1.6 - k * 0.8);
    const see = to(2, -3.4);
    shot.eye = V(at.x, w.land.at(at.x, at.z) + 2 + k * 0.3, at.z);
    shot.aim = V(see.x, w.land.at(see.x, see.z) + 1.9, see.z);
    shot.speed = 20;
    shot.wide = 54;
    shot.model = 0.5;
    shot.shadows = 46;
  }, step));
  p.cutTo();
  ding('triumph', { loud: 0.7 });
  yield 1.8;
  yield* p.say(scene(p, r.won ? 'won' : 'lost'));
  falls = 0;
  yield* p.say(lines(p, today(p).scenes.cup));
  yield () => down;
  yield 1.4;
  return gone;
}
