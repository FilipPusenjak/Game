// The three later landings as pieces of a story. Each of them lasts until the ship stands, however often it has to be tried.
import { setMood } from '../../ui/sound/player';
import words from '../data/landings.json';
import type { Line, Scene } from '../flow';
import type { Landed } from '../modes/landing';
import { LastLanding, type LastWords } from '../modes/lastLanding';
import { Film } from '../modes/mode';
import { lineOf, type Says } from '../modes/says';
import { ShipTwo, type Thrown, type TwoWords } from '../modes/shipTwo';
import { Simulator } from '../modes/simulator';
import type { Play } from '../play';
import { keepFlight, keptFlight } from '../save';
import type { Flight } from '../rules/flight';
import { KINDS, SIMULATOR, type Cargo, type Kind } from '../rules/landings';
import { mix, smooth } from '../rules/noise';
import { Evening, GAP } from '../scene/evening';
import { Night } from '../scene/night';
import type { Guest } from '../scene/ring';
import { V } from '../world';


const lines = (says: Says, ...keys: string[]) => keys.map(k => lineOf(says, k)).filter((x): x is Line => x !== null);
const sayIn = (p: Play, says: Says, key: string) => p.later(0.6, () => { const x = lineOf(says, key); if (x) p.talk.call(x, 3.4); });

/** After a crash: the curtain, and at once the next try. Everything together takes less than two seconds. */
function* rehearsal(p: Play): Scene {
  yield 1.1;
  yield* p.dark(3);
  p.light();
}

export interface TwoDone { stars: number; what: Cargo; /** where the thing that was thrown out lies */ x: number; z: number; /** takes away the lights and what lies on its parachute, once one does not need them any more */ tidy: () => void }
/** By night, from the small screen. Ends when the ship stands in the ring. Nobody has come out yet, and nobody has said anything about the landing. */
export function* shipTwo(p: Play, told: TwoWords = {}): Scene<TwoDone> {
  const w = p.world;
  const says: Says = { ...words.two.during, ...told.during };
  w.hour(23.2);
  setMood('sky');
  const night = new Night(w, true);
  let again: { flight: Flight; thrown: Thrown } | null = null;
  p.light();
  for (;;) {
    const mode: ShipTwo = new ShipTwo(p, night, told, again);
    const r: Landed = yield* p.play(mode);
    const thrown = mode.thrown!;
    if (r.how === 'broken') {
      yield* rehearsal(p);
      w.scene.remove(thrown.model);
      again = mode.after ? { flight: mode.after, thrown: { ...thrown, t: 0, landed: false } } : null;
      if (again) w.scene.add(thrown.model);
      sayIn(p, says, 'again');
      continue;
    }
    // Everybody runs out to look, and one's eyes get used to the dark.
    setMood('mars');
    const side = w.shipTurn + 0.62;
    p.enter(new Film(p, (shot, t) => {
      const a = side - t * 0.02;
      shot.eye = V(w.f.x + Math.sin(a) * 41, w.f.y + 7, w.f.z + Math.cos(a) * 41);
      shot.aim = V(w.f.x, w.f.y + 7.4, w.f.z);
      shot.speed = 1.5;
      shot.model = 0.6;
    }));
    yield 2.2;
    if (r.how === 'far') yield* p.say(lines(says, 'far'));
    return { stars: r.stars, what: thrown.parcel.what, x: thrown.parcel.x, z: thrown.parcel.z, tidy: () => { night.remove(); w.scene.remove(thrown.model); } };
  }
}

// ---------- the simulator ----------

export interface SimWords { title?: string; text?: string; goal?: string; kinds?: Record<Kind, { name: string; note: string }>; during?: Says; end?: Says; again?: string; other?: string; quit?: string }
/** As often as one likes, against one's own best flight. Ends when one has had enough, with the best stars of each kind. */
export function* simulator(p: Play, told: SimWords = {}): Scene<Record<Kind, number>> {
  const w = p.world;
  const t = { ...words.simulator, ...told };
  const during: Says = { ...words.simulator.during, ...told.during };
  const end: Says = { ...words.simulator.end, ...told.end };
  const was = { hour: w.stage.hour, f: w.f, legs: w.legs, hatch: w.hatch, opens: w.hatchOpens, turn: w.shipTurn, target: w.target.visible };
  const clock = (time: number) => `${time.toFixed(1)} s`;
  let kind: Kind | null = null;
  const first = new Set<Kind>(KINDS);
  let quick = false;
  for (;;) {
    if (!kind) {
      const a: string = yield* p.show({
        title: t.title, text: t.text,
        rows: KINDS.map(k => { const b = keptFlight(k); return { name: t.kinds[k].name, note: b ? clock(b.time) : t.kinds[k].note, stars: b?.stars ?? 0 }; }),
        buttons: [...KINDS.map(k => ({ id: k, label: t.kinds[k].name })), { id: 'quit', label: t.quit, quiet: true }],
      });
      if (a === 'quit') break;
      kind = a as Kind;
    }
    if (!quick) yield* p.dark(4);
    const night: Night | null = kind === 'night' ? new Night(w) : null;
    w.hour(SIMULATOR[kind].hour);
    const best = keptFlight(kind);
    const mode: Simulator = new Simulator(p, kind, best, night, first.has(kind), { goal: t.goal, during });
    first.delete(kind);
    p.light();
    const r: Landed = yield* p.play(mode);
    night?.remove();
    // R: no words, just again.
    quick = r.time < 0;
    if (quick) continue;
    yield r.how === 'broken' ? 0.9 : 1.5;
    const safe = r.how === 'down';
    const better = safe && (!best || r.stars > best.stars || (r.stars === best.stars && r.time < best.time));
    if (better) keepFlight(kind, { trace: mode.trace, time: r.time, stars: r.stars });
    const x = lineOf(end, r.how !== 'down' ? 'broken' : !best ? 'first' : better ? 'better' : 'worse');
    const a: string = yield* p.show({
      title: t.kinds[kind].name, text: x?.[1],
      rows: [{ name: safe ? clock(r.time) : '-', note: safe && r.stars < 3 ? `three stars: ${SIMULATOR[kind].quick} s, and slower than 5` : undefined, stars: r.stars * (safe ? 1 : 0) }, ...(best ? [{ name: clock(best.time), note: words.simulator.best, stars: best.stars }] : [])],
      buttons: [{ id: 'again', label: t.again }, { id: 'other', label: t.other, quiet: true }, { id: 'quit', label: t.quit, quiet: true }],
    });
    if (a === 'quit') break;
    if (a === 'other') kind = null;
  }
  w.hour(was.hour);
  w.f = was.f;
  w.legs = was.legs;
  w.hatch = was.hatch;
  w.hatchOpens = was.opens;
  w.shipTurn = was.turn;
  w.ship.visible = true;
  w.target.visible = was.target;
  return Object.fromEntries(KINDS.map(k => [k, keptFlight(k)?.stars ?? 0])) as Record<Kind, number>;
}

// ---------- the last landing ----------

export interface LastDone { stars: number; /** ring, lamps and the last dust. Everybody still stands there. */ evening: Evening }
/** Those who are called by name stand so that with each voice one more piece of the ring begins to shine. */
function seats(people: Guest[], roll: string[]): Guest[] {
  const n = people.length;
  const named = roll.map(id => people.find(g => g.who.id === id));
  const places: (Guest | undefined)[] = Array.from({ length: n });
  named.forEach((g, i) => { if (g) places[Math.floor(((i + 0.5) / roll.length) * n)] ??= g; });
  const others = people.filter(g => !places.includes(g));
  return places.map(g => g ?? others.shift()).filter((g): g is Guest => g !== undefined);
}

/** Dusk, dust and lamps. Ends in the silence after the landing, when the dust has settled. The hatch is still shut, and the ring stays until "evening.remove()". */
export function* lastLanding(p: Play, people: Guest[], told: LastWords = {}): Scene<LastDone> {
  const w = p.world;
  const says: Says = { ...words.last.during, ...told.during };
  w.hour(17.72);
  setMood('quiet');
  const evening = new Evening(w, seats(people, told.roll ?? words.last.roll));
  p.light();
  for (;;) {
    const r: Landed = yield* p.play(new LastLanding(p, evening, told));
    if (r.how === 'broken') {
      yield* rehearsal(p);
      sayIn(p, says, 'again');
      continue;
    }
    yield* settles(p, evening, r.how === 'far', says);
    return { stars: r.stars, evening };
  }
}
/** Nobody says anything. The dust comes down, and one sees who stands there. */
function* settles(p: Play, evening: Evening, far: boolean, says: Says): Scene {
  const w = p.world;
  const from = w.stage.camera.position.clone();
  evening.blows = false;
  w.hour(17.98, 14);
  const gap = (long: number) => p.enter(new Film(p, (shot, t) => {
    const k = smooth(0, long, t);
    shot.eye = V(from.x, mix(from.y, w.land.at(from.x, from.z) + 1.8, k), from.z);
    shot.aim = V(w.f.x, w.f.y + 8.6 - k, w.f.z);
    shot.speed = 1.2;
    shot.wide = 56 - k * 4;
    shot.model = 0;
    shot.shadows = 60;
  }));
  gap(7);
  if (far) {
    yield 2;
    yield* p.say(lines(says, 'far'));
    evening.ring.gather(w.f.x, w.f.z);
    yield () => !evening.ring.busy;
  } else yield 4.6;
  // And then the faces, from where the ship stands. They still look up.
  p.enter(new Film(p, (shot, t) => {
    const ring = evening.ring;
    const a = 2.14 + t * 0.085;
    const [ox, oz] = [Math.cos(a), Math.sin(a)];
    const at = V(ring.middle.x + ox * (ring.r - 8.5), 0, ring.middle.z + oz * (ring.r - 8.5));
    shot.eye = V(at.x, w.land.at(at.x, at.z) + 1.25, at.z);
    shot.aim = V(at.x + ox * 7 - oz * 5, shot.eye.y + 1.35, at.z + oz * 7 + ox * 5);
    shot.speed = 30;
    shot.wide = 40;
    shot.model = 0;
    shot.shadows = 46;
  }));
  p.cutTo();
  yield 5.4;
  from.set(w.f.x + Math.cos(GAP + 0.1) * (evening.ring.r + 11), 0, w.f.z + Math.sin(GAP + 0.1) * (evening.ring.r + 11));
  from.y = w.land.at(from.x, from.z) + 1.8;
  gap(0.1);
  p.cutTo();
  yield 1.2;
}
