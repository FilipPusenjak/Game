// What somebody had to throw out of ship two lies somewhere in the land. Here it comes home, in its own way.
import * as THREE from 'three';
import type { Line, Scene } from '../../flow';
import { Film } from '../../modes/mode';
import { Playing } from '../../modes/playing';
import { ding } from '../../music';
import type { Play } from '../../play';
import { PLACES } from '../../rules/land';
import type { Cargo } from '../../rules/landings';
import { smooth } from '../../rules/noise';
import { newLoad } from '../../rules/rope';
import type { Model } from '../../scene/models';
import type { Somebody } from '../../scene/people';
import { makeFalling } from '../../scene/parcel';
import { makeStatue } from '../../scene/places';
import { V } from '../../world';
import { roam } from '../roam';
import { lines, words } from '../words';
import type { Wish } from './index';
import { leave } from './left';
import { makePiano, makeStool, type Piano } from './piano';
import { goalOf, home } from './ride';
import { BEATS, crash, key, plop, TUNE } from './sounds';

const AT = PLACES.present;
const HOME = { x: -74, z: -32, r: 20, name: 'the town' };
/** Beside the pot. Whoever plays looks at the town. */
const SPOT = { x: -70.5, z: 10, turn: -Math.PI / 2 };
/** From the plinth to the feather on her hat. */
const TALL = 5.9;
interface Words { begin: Line[]; lamp: string; during: Record<string, Line>; end: Line[]; morning?: Line[]; again?: Line[]; helper: string; mine: string; up: string }
const what = (p: Play) => p.game?.choices.thrown as 'piano' | 'present' | 'hens' | undefined;
const told = (p: Play) => words.wishes.thrown[what(p)!] as unknown as Words;
const say = (p: Play, k: string, seconds = 4.5) => { const l = told(p).during[k]; if (l) p.talk.once(`thrown ${k}`, l, seconds); };
/** In the piano's own directions: +z is where one sits. */
const from = (x: number, y: number, z: number) => V(x, y, z).applyAxisAngle(V(0, 1, 0), SPOT.turn).add(V(SPOT.x, 0, SPOT.z));

const cloths = new Map<Cargo, THREE.Object3D>();
/** Its parachute, which has had enough. */
function cloth(p: Play, kind: Cargo) {
  let g = cloths.get(kind);
  if (!g) {
    const f = makeFalling(kind);
    for (let t = 0; t < 4; t += 0.1) f.userData.set(1, 0, t, true);
    f.remove(f.userData.cargo);
    cloths.set(kind, g = f);
  }
  g.position.set(AT.x + 1, p.world.land.at(AT.x + 4, AT.z) - 0.1, AT.z);
  return leave(p, { model: g });
}
/** Miss Vane as she came down. She is pulled out of the ground like a carrot, and then comes home with her boots in front. */
function lady(): Model {
  const g = new THREE.Group() as Model;
  const s = makeStatue(false);
  g.add(s);
  const pose = (k: number) => {
    const a = -Math.PI + k * (Math.PI / 2 - 0.16);
    s.rotation.x = a;
    s.position.set(0, (TALL - 2.3) * (1 - k) + 1.45 * k + Math.sin(k * Math.PI) * 0.8, 2 * k);
  };
  pose(0);
  g.userData.ring = V(0, 0.7, 2.2);
  g.userData.pose = pose;
  return g;
}
/** How it lies there until somebody comes: a piece of it is always in the sand. */
let gone: () => void = () => {};
function lies(p: Play) {
  gone();
  const w = p.world;
  const kind = what(p);
  const m: Model = kind === 'piano' ? makePiano(true) : lady();
  m.position.set(AT.x, w.land.at(AT.x, AT.z) - (kind === 'piano' ? 0.25 : 0), AT.z);
  m.rotation.set(kind === 'piano' ? 0.1 : 0, 2.2, kind === 'piano' ? 0.13 : 0);
  return gone = leave(p, { model: m, solid: 3 });
}

function* fetch(p: Play): Scene<boolean> {
  const w = p.world;
  const kind = what(p)!;
  const piano = kind === 'piano';
  const hour = w.stage.hour;
  const later = hour < 12 ? hour + 2.5 : Math.max(hour, 16.9);
  const there = yield* roam(p, { goal: goalOf('thrown', kind), to: { x: AT.x, z: AT.z, r: 30, name: 'it' }, alone: true, leave: 'Not now' });
  if (there === 'left') { yield* home(p, hour); return false; }
  say(p, 'see');
  gone();
  const load = newLoad(piano ? 'piano' : 'statue', AT.x, AT.z, w.land, 2.2);
  const model = w.loads.show(load, piano ? makePiano(true) : lady());
  const start = { x: load.x, z: load.z };
  let note = 0;
  let way = 0;
  let out = false;
  let hooked = false;
  let quiet = 0;
  const towed = yield* roam(p, {
    goal: goalOf('thrown', piano ? 'towPiano' : 'towPresent'), loads: [load], home: HOME, alone: true, leave: 'Not now', drive: w.rover.visible && !w.pilot.visible,
    more: (_, dt) => {
      quiet -= dt;
      const moved = Math.hypot(load.x - start.x, load.z - start.z);
      if (!hooked && w.rope.on) { hooked = true; say(p, 'hooked'); }
      if (!piano) {
        const k = smooth(0.3, 4.2, moved);
        (model.userData.pose as (k: number) => void)(k);
        if (k > 0.35 && !out) {
          out = true;
          plop(); crash(0.5);
          w.shake = Math.max(w.shake, 0.5);
          for (let i = 0; i < 26; i++) { const a = i * 0.24; w.dust.puff({ at: V(start.x + Math.sin(a) * 0.8, w.land.at(start.x, start.z) + 0.3, start.z + Math.cos(a) * 0.8), speed: V(Math.sin(a) * 2.2, 2.5 + (i % 5) * 0.7, Math.cos(a) * 2.2), spread: 0.7, size: 0.9, grows: 2.6, life: 1.8, a: 0.5, color: '#e0935f', drag: 1.1, falls: 2 }); }
        }
      } else {
        // It plays by itself: a note for every few metres, so whoever drives sets the time.
        way += Math.hypot(load.vx, load.vz) * dt;
        if (way > 4.2 * BEATS[note % TUNE.length]) {
          way = 0;
          const i = TUNE[note++ % TUNE.length];
          key(i, 0.55);
          press(model as Piano, i);
          if (note === 15) say(p, 'tune', 5);
        }
      }
      if (load.bump && load.bump > 0.16 && quiet < 0) {
        quiet = 0.5;
        if (piano) { for (const i of [5, 1, 3, 11].slice(0, 2 + Math.round(load.bump * 3))) { key(i, 0.5 + load.bump * 0.5, Math.random() * 0.06); press(model as Piano, i); } } else ding('thump');
        if (load.bump > 0.3) say(p, 'bump');
      }
      if (piano) relax(model as Piano, dt);
    },
  });
  if (towed === 'left') { yield* home(p, hour, () => w.loads.take(load)); return false; }
  ding('thump');
  say(p, 'home');
  yield 2.2;
  yield* p.dark();
  p.talk.clear();
  w.loads.take(load);
  w.hour(later);
  yield* piano ? evening(p) : morning(p);
  yield* home(p, later, undefined, 'thrown');
  return true;
}
const press = (m: Piano, i: number) => { m.keys[i].rotation.x = 0.12; };
const relax = (m: Piano, dt: number) => m.keys.forEach(k => { k.rotation.x = Math.max(0, k.rotation.x - dt * 0.5); });

/** Kai plays what everybody knows, as far as the keys reach. */
function* evening(p: Play): Scene {
  const w = p.world;
  const off = stays(p, false);
  const all = family(p);
  w.pilot.visible = false;
  w.rover.visible = false;
  const g = standing!;
  let n = 0;
  let wait = 1;
  p.enter(new Film(p, (shot, t) => {
    const s = Math.min(t, 14) * 0.035;
    shot.eye = from(-4.1 + s, 2.25, 0.9 + s);
    shot.aim = from(0.75, 1.5, 0.95);
    shot.wide = 38; shot.model = 0.5; shot.shadows = 20; shot.speed = 2;
  }, (_, dt) => {
    relax(g, dt);
    wait -= dt;
    if (wait > 0 || n > 29) return;
    const i = TUNE[n];
    key(i, 0.8);
    press(g, i);
    wait = BEATS[n] * 0.46;
    n++;
    if (n === 8) all.slice(1).forEach(s => s.do('dance', 9));
  }));
  p.light();
  // Once through the first half, and then somebody has to say something.
  yield () => n >= 15;
  yield 0.5;
  yield* p.say(lines(p, told(p).end));
  yield 0.4;
  off();
}
/** She stands beside the pot, and can not see anything from there. */
function* morning(p: Play): Scene {
  const w = p.world;
  const off = stays(p, false);
  w.pilot.visible = false;
  const a = w.person('percival');
  const b = w.person('olga');
  const [x, z] = [SPOT.x, SPOT.z];
  const y = w.land.at(x, z);
  // One on each side of her, as in front of a painting.
  const beside = (s: Somebody, k: number) => { s.free = false; s.put(x + 0.74 * k + 0.9, z - 0.67 * k + 1, 0); s.face(x, z); };
  beside(a, 2.7);
  beside(b, -2.9);
  a.holds = null;
  b.do('look');
  p.enter(new Film(p, (shot, t) => {
    const far = 12.6 - t * 0.14;
    shot.eye = V(x + 0.67 * far, y + 1.3, z + 0.74 * far);
    shot.aim = V(x, y + 1.75, z);
    shot.wide = 41; shot.model = 0.4; shot.shadows = 24; shot.speed = 2;
  }));
  p.light();
  yield 1.4;
  yield* p.say(lines(p, told(p).end));
  yield 0.4;
  off();
}

const family = (p: Play): Somebody[] => {
  const w = p.world;
  const k = w.person('kai');
  const at = from(0, 0, 1.55);
  k.sit(at.x, at.z, SPOT.turn + Math.PI, 0.6);
  k.free = false;
  const rest = ['ilse', 'bo'].filter(id => w.people.has(id)).map((id, i) => { const s = w.person(id); const q = from(i ? 2.9 : 2, 0, i ? 0.7 : 2.6); s.put(q.x, q.z, 0); s.face(SPOT.x, SPOT.z); s.free = false; return s; });
  return [k, ...rest];
};

let standing: Piano | null = null;
function stays(p: Play, busy = true): () => void {
  const w = p.world;
  const y = w.land.at(SPOT.x, SPOT.z);
  if (what(p) === 'present') {
    const s = makeStatue(false);
    s.rotation.set(-Math.PI, 2.2, 0.05);
    s.position.set(SPOT.x, y + TALL - 0.75, SPOT.z);
    return leave(p, { model: s, wall: { x: SPOT.x, z: SPOT.z, r: 1.2, high: 6 } });
  }
  if (what(p) !== 'piano') return () => {};
  const g = standing = makePiano(false);
  g.position.set(SPOT.x, y, SPOT.z);
  g.rotation.y = SPOT.turn;
  const stool = makeStool();
  const at = from(0, 0, 1.55);
  stool.position.set(at.x, w.land.at(at.x, at.z), at.z);
  const k = busy ? w.person('kai') : null;
  if (k) { k.put(from(2.4, 0, 1).x, from(2.4, 0, 1).z); k.face(at.x, at.z); k.free = false; }
  // In the evening somebody always tries again. One hears it from the pot.
  let n = 0;
  let wait = 2;
  const off = [
    leave(p, { model: g, solid: 2, move: dt => {
      if (!k || p.busyWish) return;
      relax(g, dt);
      const far = Math.hypot(w.me.x - SPOT.x, w.me.z - SPOT.z);
      if (w.stage.hour < 16.5 || far > 34 || !w.pilot.visible || p.talk.busy) return;
      if (k.pose !== 'sit') k.sit(at.x, at.z, SPOT.turn + Math.PI, 0.6);
      if ((wait -= dt) > 0) return;
      const i = TUNE[n];
      key(i, 0.5 * (1 - far / 40));
      press(g, i);
      wait = BEATS[n] * 0.5 + (n % 15 === 14 ? 4 : 0);
      n = (n + 1) % TUNE.length;
    } }),
    leave(p, { model: stool }),
  ];
  return () => off.forEach(f => f());
}

/** Afterwards: sit down and play, or say good morning to the boots. */
function* again(p: Play): Scene {
  const w = p.world;
  if (what(p) !== 'piano') {
    w.pilot.do('wave', 1.6);
    const a = w.person('percival');
    if (!a.model.visible || Math.hypot(a.x - w.me.x, a.z - w.me.z) > 16) { yield* p.say(lines(p, told(p).morning)); return; }
    a.face(w.me.x, w.me.z);
    yield* p.say(lines(p, told(p).morning));
    return;
  }
  const k = w.person('kai');
  const at = from(0.25, 0, 1.8);
  const side = from(2.5, 0, 0.7);
  if (k.model.visible) { k.put(side.x, side.z); k.face(SPOT.x, SPOT.z); k.free = false; }
  w.standUp(at.x, at.z, SPOT.turn + Math.PI);
  w.me = { ...w.me, y: w.me.y + 0.34 };
  w.pilot.do('sit');
  const near = () => [...w.people.values()].filter(s => s.model.visible && !s.walking && Math.hypot(s.x - SPOT.x, s.z - SPOT.z) < 12);
  const t = told(p);
  const how = yield* p.play(new Playing(p, {
    piano: standing!, goal: goalOf('thrown', 'play'), hints: [['A S D F G H J K L', 'or wipe over the keys with the mouse']], listen: near, helper: t.helper, mine: t.mine,
    knows: () => say(p, 'knows', 5), dead: () => say(p, 'dead', 4),
  }));
  void how;
  w.standUp(from(-1.9, 0, 2.4).x, from(-1.9, 0, 2.4).z, SPOT.turn + Math.PI);
  w.pilot.do('');
}

export const wish: Wish = {
  *go(p) { if (p.game!.wishes.includes('thrown')) { yield* again(p); return true; } return yield* fetch(p); },
  again: true,
  off: p => what(p) !== 'piano' && what(p) !== 'present',
  told: p => (what(p) === 'hens' || !what(p) ? null : { lamp: told(p).lamp, begin: told(p).begin }),
  at: p => {
    if (!p.game!.wishes.includes('thrown')) return null;
    if (what(p) === 'piano') { const q = from(0, 0, 2.2); return { x: q.x, z: q.z, r: 2.6, says: words.labels.piano }; }
    return { x: SPOT.x, z: SPOT.z, r: 3.6, says: words.labels.boots };
  },
  always: p => {
    const kind = what(p);
    if (!kind) return;
    if (p.game!.day > 5 || p.game!.did) cloth(p, kind);
    if (kind !== 'hens' && !p.game!.wishes.includes('thrown') && (p.game!.day > 5 || p.game!.did)) lies(p);
  },
  stays,
};
