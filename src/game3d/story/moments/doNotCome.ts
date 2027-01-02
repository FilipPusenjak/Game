// Three words. The further the key is held, the quieter it gets, and everybody stops pretending to be busy.
import type { Scene } from '../../flow';
import { Film, type Shot } from '../../modes/mode';
import { Press } from '../../modes/press';
import { ding as sound, tune } from '../../music';
import type { Play } from '../../play';
import { PAD } from '../../rules/land';
import { luck, mix, smooth } from '../../rules/noise';
import { Props } from '../../scene/props';
import { RadioRoom } from '../../scene/radioRoom';
import { V } from '../../world';
import { backHome, everybody, houseOf } from '../home';
import { asks, roam } from '../roam';
import { call, goal, lines, scene, today, words } from '../words';
import { front } from './along';

/** The room looks out at the landing ring, and from the door one sees the whole of it. */
const AT = { x: PAD.x + 15.5, z: PAD.z - 30.5 };
/** Who is in there, where, and what they do so that nobody notices them. */
const BUSY: [id: string, x: number, z: number, looks: number, pose: string][] = [
  ['rosa', -1.35, 1.55, 2.5, 'look'], ['jun', 1.75, 1.75, 0.4, 'listen'], ['uma', -2.75, 0.75, 0.7, 'work'], ['tom', -3.55, 1.95, 1.9, 'eat'], ['noor', -2.55, 2.5, 0.3, 'look'],
  ['olga', 2.85, 0.85, 5.4, 'work'], ['ada', 3.6, 2.05, 4.2, 'play'], ['ben', 2.75, 2.6, 0.2, 'kneel'], ['nadia', 3.75, -0.1, 4.8, 'rock'], ['pip', -3.3, -0.35, 1.2, 'dance'], ['lotte', -3.95, 0.5, 1.5, 'listen'],
];
/** And where they stand when the good line rings. */
const ROUND: [id: string, x: number, z: number][] = [
  ['pip', -2.05, 1.8], ['lotte', -1.2, 1.75], ['jun', -0.35, 1.5], ['nadia', -2.95, 1.55], ['rosa', -1.6, 0.75], ['uma', -2.65, 0.45], ['tom', -0.55, 0.25], ['noor', -3.6, 0.6], ['olga', -1.85, -0.45], ['ada', 0.5, 0.7], ['ben', -3.2, -0.65],
];
const HOLD = 4;

export function* doNotCome(p: Play): Scene {
  const w = p.world;
  const g = p.game!;
  const mast = houseOf(g, 'radioMast');
  const jun = w.person('jun');
  const door = mast ? front(w.town.door(mast.n)) : { x: -70, z: 9, turn: 1.6 };
  jun.put(door.x + Math.sin(door.turn) * 0.8, door.z + Math.cos(door.turn) * 0.8, door.turn);
  jun.free = false;
  jun.do('wave', 30);
  yield* roam(p, { goal: goal(p, 'mast'), deeds: () => [asks(p, 'jun', function* () { jun.do(''); yield 0.1; }, { says: words.labels.goIn })] });
  yield* radioRoom(p);
  yield* backHome(p, 17);
}

export function* radioRoom(p: Play): Scene {
  const w = p.world;
  const g = p.game!;
  yield* p.dark();
  tune(null);
  const set = new Props(w);
  const room = new RadioRoom();
  const view = Math.atan2(PAD.x - AT.x, PAD.z - AT.z);
  const y = Math.max(w.land.at(AT.x, AT.z), w.land.at(PAD.x, PAD.z)) + 0.9;
  set.add(room.group, AT.x, y, AT.z, view);
  set.also((dt, time) => room.move(dt, time));
  const [sin, cos] = [Math.sin(view), Math.cos(view)];
  const at = (x: number, h: number, z: number) => V(AT.x + cos * x + sin * z, y + h, AT.z - sin * x + cos * z);
  w.pilot.visible = false;
  w.rover.visible = false;
  for (const s of w.people.values()) s.hide();
  const floor = { at: () => y };
  const here = BUSY.filter(([id]) => everybody(g).includes(id));
  const busy = (id: string, looks: number, pose: string) => { const s = w.person(id); s.turn = view + looks; s.sees = null; s.do(pose); };
  for (const [id, x, z, looks, pose] of here) {
    const s = w.person(id);
    const q = at(x, 0, z);
    s.put(q.x, q.z, 0);
    s.floor = floor;
    s.free = false;
    s.helmet = false;
    busy(id, looks, pose);
  }
  set.back(() => { for (const [id] of here) { const s = w.person(id); s.floor = null; s.sees = null; s.helmet = true; s.mood = s.look.mood ?? 0.45; } });
  // Outside there is only Percival, who sweeps a ring on which nobody is going to land.
  const broom = w.person('percival');
  const ring = at(-2.3, 0, 27);
  broom.put(ring.x, ring.z, view + 2);
  broom.holds = 'broom';
  broom.do('sweep');
  w.ship.visible = false;
  w.hour(17.5);
  // The lamps go out one by one, and then only the blue evening is left.
  const dims: NonNullable<typeof w.dims> = s => { s.sun.intensity *= mix(0.04, 0.9, room.light); s.fill.intensity *= mix(0.16, 0.85, room.light); };
  w.dims = dims;
  set.back(() => { if (w.dims === dims) w.dims = null; });
  w.stage.renderer.compile(w.scene, w.stage.camera);

  const shoot = (shot: Shot, eye: [number, number, number], aim: [number, number, number], wide: number) => {
    shot.eye = at(...eye);
    shot.aim = at(...aim);
    shot.wide = wide;
    shot.model = 0.2;
    shot.shadows = 26;
    shot.speed = 5;
  };
  const wide = (shot: Shot, t: number) => shoot(shot, [0.15, 2.2, mix(-5.2, -4.5, smooth(0, 7, t))], [0, 2.25, 3], 58);
  // What one hears when eleven people are very busy with nothing.
  const roll = luck(33);
  let quiet = 0;
  let next = 0;
  const clatter = (dt: number) => {
    next -= dt;
    if (next > 0) return;
    next = 0.16 + roll() * 0.34;
    const loud = (1 - quiet) ** 2 * (0.2 + roll() * 0.4);
    if (loud > 0.03) sound((['tap', 'more', 'fewer', 'tap', 'crate'] as const)[Math.floor(roll() * 5)], { loud });
  };
  room.needle = 0.2;
  p.enter(new Film(p, (shot, t) => wide(shot, t), (_, dt) => { clatter(dt); return { wind: 0.05 }; }));
  p.cutTo();
  p.light();
  yield 2.6;
  const rosa = w.person('rosa');
  const jun = w.person('jun');
  rosa.do('');
  rosa.turn = view + Math.PI - 0.5;
  yield* p.say(lines(p, today(p).go));

  // ---------- one key, four seconds ----------

  const spoken = (today(p).spoken as string[] | undefined) ?? [];
  let still = 0;
  const looksAt = at(0.1, 2.3, -3);
  const freeze = (n: number) => {
    here.forEach(([id, , , looks, pose], i) => {
      if (i < n === i < still) return;
      const s = w.person(id);
      if (i < n) { s.do(''); s.sees = looksAt; s.face(looksAt.x, looksAt.z); s.mood = 0; } else { busy(id, looks, pose); s.mood = s.look.mood ?? 0.45; }
    });
    still = n;
  };
  let started = false;
  yield* p.play(new Press(p, {
    says: words.labels.speak, hold: HOLD, helper: 'Say it for me', goal: goal(p, 'speak'),
    camera: (shot, t, done) => {
      const k = smooth(0, 1, done);
      const c = smooth(0, 2, t) * 0.25;
      shoot(shot, [mix(0.15, 0, k), mix(2.2, 2.05, k), mix(-4.5 + c * 2, -1.5, k)], [0, mix(2.2, 2.1, k), 3], mix(58, 46, k));
      shot.speed = 3.5;
    },
    step: (dt, done, held) => {
      quiet = smooth(0, 0.85, done);
      clatter(dt);
      room.down = held ? 1 : 0;
      room.red = held ? 1 : 0;
      room.needle = held ? 0.35 + done * 0.5 + 0.08 * Math.sin(w.time * 7) : 0.2;
      room.light = 1 - smooth(0.05, 0.9, done);
      room.desk = 1 - 0.9 * smooth(0.2, 0.95, done);
      // First those at the back, and Rosa last.
      freeze(Math.floor(smooth(0.08, 0.9, done) * here.length + 0.01));
      if (held && !started) { started = true; sound('tap', { loud: 1.4 }); }
      if (!held) started = false;
      const n = done < 0.16 ? 0 : done < 0.46 ? 1 : done < 0.8 ? 2 : 3;
      p.caption = n && spoken.length ? { big: spoken.slice(0, n).join(' '), small: '' } : null;
      return { wind: 0.05 * (1 - done) };
    },
  }));
  room.down = 0;
  room.red = 0;
  room.needle = 0;
  const near = (shot: Shot) => { shoot(shot, [0, 2.05, -1.5], [0, 2.1, 3], 46); shot.speed = 2; };
  p.enter(new Film(p, near));
  sound('tap', { loud: 0.7 });
  yield 1.3;
  p.caption = null;
  // Nobody moves, and nobody knows where to put their hands.
  yield 2.6;
  const gone = call(p, 'gone');
  jun.sees = null;
  jun.do('talk', 3);
  if (gone) yield* p.say([gone]);

  // ---------- eleven minutes there, eleven minutes back ----------

  freeze(0);
  here.forEach(([id], i) => { const s = w.person(id); s.sees = null; s.do(['sad', 'look', 'sit', '', 'listen', 'look'][i % 6]); s.turn = view + Math.PI + Math.sin(i * 2) * 0.9; });
  w.hour(17.75, 5);
  room.light = 0.55;
  room.desk = 1;
  p.enter(new Film(p, (shot, t) => { wide(shot, t); shot.speed = 1.4; }, () => ({ wind: 0.02 })));
  yield* p.words('Twenty-two minutes later', '', 3.2);
  yield 0.3;
  sound('question', { loud: 0.6 });
  room.needle = 0.7;
  here.forEach(([id], i) => p.later(i * 0.05, () => { const s = w.person(id); s.do(''); s.sees = at(1.3, 1.9, 3); s.turn = view + Math.sin(i * 2) * 0.5; }));
  yield 0.9;
  const answer = call(p, 'answer');
  jun.face(looksAt.x, looksAt.z);
  if (answer) yield* p.say([answer]);
  here.forEach(([id], i) => { const s = w.person(id); s.mood = 0.8; s.sees = null; s.face(looksAt.x, looksAt.z); p.later(i * 0.07, () => s.do('laugh', 2.2)); });
  room.light = 1;
  quiet = 0;
  yield 2;

  // ---------- the good line ----------

  const phone = RadioRoom.PHONE;
  const ear = at(phone.x, phone.y + 0.3, phone.z);
  room.rings = true;
  let bells = 0;
  const ringing = (dt: number) => { bells -= dt; if (room.rings && bells < 0) { bells = 1.6; for (let i = 0; i < 4; i++) sound('ding', { loud: 0.5, after: i * 0.2 }); } };
  here.forEach(([id]) => { const s = w.person(id); s.do(''); s.sees = ear; });
  p.enter(new Film(p, shot => { shoot(shot, [0.15, 2.2, -4.4], [0, 2.25, 3], 58); }, (_, dt) => { ringing(dt); }));
  yield 1.3;
  // Eleven heads and one small violet telephone, seen from the window.
  room.rear.visible = true;
  for (const [id, x, z] of ROUND) {
    if (!here.some(h => h[0] === id)) continue;
    const s = w.person(id);
    const q = at(x, 0, z);
    s.put(q.x, q.z, view + Math.atan2(phone.x - x, phone.z - z));
    s.do('');
  }
  const line = (shot: Shot, k: number) => { shoot(shot, [mix(-0.55, -0.95, k), mix(2.25, 2.05, k), mix(4.75, 4.5, k)], [mix(-1.5, -1.62, k), mix(1.75, 1.72, k) - (p.talk.busy ? 0.42 : 0), 1.6], mix(62, 52, k)); shot.speed = 2.4; };
  p.cutTo();
  yield* p.play(new Press(p, { says: 'Pick it up', goal: goal(p, 'line'), camera: (shot, t) => line(shot, smooth(0, 4, t) * 0.4), step: dt => { ringing(dt); } }));
  room.rings = false;
  let up = 0;
  p.enter(new Film(p, (shot, t) => line(shot, 0.4 + 0.6 * smooth(0, 11, t)), (_, dt) => { up = Math.min(1, up + dt * 2.5); room.off = smooth(0, 1, up); return { wind: 0.012 }; }));
  sound('tap');
  yield 1;
  yield* p.say(scene(p, 'rings'));
  // A good line. One can hear how nobody says anything on it.
  room.light = 0.06;
  room.desk = 0.55;
  yield 3.6;
  yield* p.say(scene(p, 'silence'));
  yield 0.9;
  room.light = 0.7;
  room.desk = 1;
  yield* p.say(scene(p, 'deal'));
  up = -9;
  room.off = 0;
  sound('tap', { loud: 0.7 });
  yield 0.9;
  yield* p.dark();
  set.remove();
}
