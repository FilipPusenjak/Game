// The morning after: the pilot turns the last screw of the ship by hand. For a moment nothing happens. Then all of it does.
// It took nine months to build, and is down in ten seconds.
import type { Scene } from '../../flow';
import { Film } from '../../modes/mode';
import { Press } from '../../modes/press';
import { ding } from '../../music';
import type { Play } from '../../play';
import { clamp, mix, smooth } from '../../rules/noise';
import { makeDrone } from '../../scene/models';
import { Props } from '../../scene/props';
import { CUT, HINGE, makeShell, SCREW } from '../../scene/shell';
import { V } from '../../world';
import { CAMP, everybody } from '../home';
import { goal, scene, words } from '../words';

/** So long nothing happens at all. */
const HUSH = 1.5;
/** When each leg falls over. */
const LEGS = [0, 0.3, 0.5, 0.62].map(t => t + HUSH);
/** So long one stands close to it. */
const NEAR = 2.15;
/** The rest begins here. */
const REST = 1.1;
const LONG = 11.4;

export function* apart(p: Play): Scene {
  const w = p.world;
  yield* p.dark();
  const set = new Props(w);
  w.landShip(CAMP.ship.x, CAMP.ship.z);
  w.ship.visible = false;
  w.rover.visible = false;
  w.pilot.visible = true;
  const { x, z } = CAMP.ship;
  const ground = w.land.at(x, z);
  // It falls over to the side, as seen from the town, and everybody stands where they can see it.
  const view = Math.atan2(-30 - x, 4 - z);
  const side = view + Math.PI / 2;
  const { trunk, nose, legs, screw } = makeShell();
  for (const m of [trunk, nose, screw, ...legs]) { m.rotation.order = 'YXZ'; set.add(m); }
  const drones = Array.from({ length: 4 }, () => set.add(makeDrone()));
  const at = (fore: number, across: number) => ({ x: x + Math.sin(view) * fore + Math.sin(side) * across, z: z + Math.cos(view) * fore + Math.cos(side) * across });
  const all = everybody(p.game!);
  for (const s of w.people.values()) s.hide();
  all.forEach((id, i) => {
    const s = w.person(id);
    const row = Math.floor(i / 12);
    const q = at(13 + row * 2, -13 + (i % 12) * 2.5 + row);
    s.put(q.x, q.z, view + Math.PI);
    s.free = false;
    s.holds = null;
    s.do(i % 3 === 0 ? 'look' : '');
    s.sees = { x, y: 8, z };
  });
  const stand = (id: string, fore: number, across: number) => { const s = w.person(id); const q = at(fore, across); s.put(q.x, q.z, view + Math.PI); s.free = false; return s; };
  const olga = stand('olga', 5.5, 2.1);
  const uma = stand('uma', 7.3, 5.6);
  stand('biscuit', 8, 8);
  w.hour(9);

  // ---------- what moves ----------

  /** how often the screw has been turned */
  let turns = 0;
  let out = false;
  /** seconds since the screw is out */
  let t = 0;
  let bumped = false;
  const thumps = LEGS.map(() => false);
  const mine = view + Math.PI / 4;
  const bolt = { x: x + Math.sin(mine) * (HINGE.r + SCREW.z), y: ground + HINGE.y + SCREW.y, z: z + Math.cos(mine) * (HINGE.r + SCREW.z) };
  let drop = 0;
  const move = (dt: number, time: number) => {
    if (out) t += dt;
    // The screw comes out a little with every turn, and then lies in the sand.
    screw.rotation.set(0, mine, turns * Math.PI * 2);
    const far = Math.min(1, turns / 3) * 0.62;
    drop = out ? Math.min(1, drop + dt * 2.6) : 0;
    screw.position.set(bolt.x + Math.sin(mine) * (far + drop * 0.5), mix(bolt.y, ground + 0.24, drop * drop), bolt.z + Math.cos(mine) * (far + drop * 0.5));
    if (drop > 0) screw.rotation.x = drop * 1.2;
    legs.forEach((l, i) => {
      const a = mine + (i * Math.PI) / 2;
      const u = clamp((t - LEGS[i]) / 0.55);
      const k = u < 1 ? u * u : 1;
      l.position.set(x + Math.sin(a) * HINGE.r, ground + mix(HINGE.y, 0.36, k), z + Math.cos(a) * HINGE.r);
      l.rotation.set(-1.2 * k, a, 0);
      if (u >= 1 && !thumps[i]) {
        thumps[i] = true;
        ding('crate', { loud: 1 });
        w.shake = Math.max(w.shake, 0.16);
        for (let n = 0; n < 7; n++) w.dust.puff({ at: V(x + Math.sin(a) * (3 + n * 0.7), ground + 0.3, z + Math.cos(a) * (3 + n * 0.7)), speed: V(Math.cos(a) * (n % 2 ? 2 : -2), 0.7, Math.sin(a) * (n % 2 ? -2 : 2)), n: 1, spread: 0.5, size: 0.9, grows: 1.8, life: 1.6, a: 0.3, drag: 1.4 });
      }
    });
    const s = Math.max(0, t - REST);
    const up = smooth(1.7, 3.4, s);
    const away = smooth(3, 6.4, s);
    const [nx, nz] = [Math.sin(side) * -18 * away, Math.cos(side) * -18 * away];
    const ny = ground + 3 + CUT + up * 4.5 - smooth(5.6, 8, s) * (CUT + 6.3);
    // Without its legs it hangs from four drones, and they notice it.
    const sags = smooth(0, 0.3, s - 0.9) * Math.exp(-Math.max(0, s - 0.9) * 2) * Math.sin(Math.max(0, s - 0.9) * 9) * 0.5;
    nose.position.set(x + nx + Math.sin(time * 1.7) * 0.15 * up, ny - sags, z + nz);
    nose.rotation.set(0, view, Math.sin(time * 1.3) * 0.05 * up);
    // The trunk leans, and is laid down softly, like somebody who is asleep.
    const lie = smooth(3.8, 7.2, s);
    const lean = lie * (Math.PI / 2);
    trunk.rotation.set(0, view, -lean);
    const over = smooth(3.5, 5.4, s) * 1.3 * (1 - smooth(6, 7.4, s));
    trunk.position.set(x + Math.sin(side) * mix(0, -5, lie), ground + mix(3, 3.1, lie) + over - sags, z + Math.cos(side) * mix(0, -5, lie));
    if (!bumped && s > 7.25) {
      bumped = true;
      w.shake = 0.5;
      ding('bigLanding', { loud: 0.4 });
      for (let i = 0; i < 34; i++) { const a = i * 2.4; const q = at(Math.sin(a) * 4, -5 + (i / 34) * 15); w.dust.puff({ at: V(q.x, ground + 0.3, q.z), speed: V(Math.sin(view) * (1 + (i % 3)), 0.8, Math.cos(view) * (1 + (i % 3))), n: 1, spread: 0.6, size: 1.3, grows: 2.2, life: 2.2, a: 0.34, drag: 1.4 }); }
      for (const o of w.people.values()) if (o.model.visible && o.id !== 'biscuit') p.later(0.3 + o.own * 0.6, () => { if (!gone) o.do(o.own > 0.5 ? 'cheer' : 'clap', 3); });
      w.pilot.do('cheer', 1.8);
      olga.do('bow', 2);
    }
    // Two drones hold the nose, and two the upper end of the trunk.
    drones.forEach((d, i) => {
      d.userData.move?.(time, dt);
      const s2 = i % 2 ? 1 : -1;
      if (i < 2) {
        const gone = smooth(8.2, 10, s) * 14;
        d.position.set(nose.position.x + Math.cos(view) * s2 * 1.7, nose.position.y + 3.9 + gone, nose.position.z - Math.sin(view) * s2 * 1.7);
      } else {
        const gone = smooth(7.6, 9.6, s) * 16;
        const reach = CUT * 0.86;
        const top = V(trunk.position.x + Math.sin(side) * Math.sin(lean) * reach, trunk.position.y + Math.cos(lean) * reach, trunk.position.z + Math.cos(side) * Math.sin(lean) * reach);
        d.position.set(top.x + Math.sin(view) * s2 * 3.4, top.y + 1.6 + lie * 2.4 + gone, top.z + Math.cos(view) * s2 * 3.4);
      }
    });
  };
  let gone = false;
  set.back(() => { gone = true; for (const s of w.people.values()) s.sees = null; });
  move(0, 0);
  set.also(move);

  // ---------- one screw, by hand ----------

  const me = { x: bolt.x + Math.sin(mine) * 1.25 + Math.cos(mine) * 0.45, z: bolt.z + Math.cos(mine) * 1.25 - Math.sin(mine) * 0.45 };
  w.standUp(me.x, me.z, Math.atan2(bolt.x - me.x, bolt.z - me.z));
  for (const s of [olga, uma]) { s.face(bolt.x, bolt.z); s.sees = bolt; s.do(''); }
  uma.do('listen');
  const close = (shot: Parameters<ConstructorParameters<typeof Film>[1]>[0], k: number) => {
    const q = at(mix(0.2, 1, k), mix(9.6, 8.6, k));
    const a = at(4.2, 3.1);
    shot.eye = w.ground(q.x, q.z, mix(2.3, 2.1, k));
    shot.aim = V(a.x, ground + 1.75, a.z);
    shot.wide = mix(48, 42, k);
    shot.speed = 3;
    shot.model = 0.45;
    shot.light = V(x, 0, z);
    shot.shadows = 34;
  };
  p.enter(new Film(p, (shot, k) => close(shot, smooth(0, 9, k) * 0.5)));
  p.cutTo();
  p.light();
  yield 0.7;
  yield* p.say(scene(p, 'screw'));
  let clicks = 0;
  yield* p.play(new Press(p, {
    says: words.labels.screw, hold: 2.4, stays: true, helper: 'Let Olga do it', goal: goal(p, 'screw'),
    camera: (shot, k, done) => close(shot, 0.5 + 0.3 * smooth(0, 3, k) * 0.5 + done * 0.35),
    step: (_, done, held) => {
      turns = done * 3;
      if (held) w.pilot.do('work', 0.25);
      // Every half turn squeaks a little higher.
      const n = Math.floor(turns * 4);
      if (n > clicks) { clicks = n; ding(n % 2 ? 'more' : 'tap', { loud: 0.6 + 0.5 * done }); }
    },
  }));
  turns = 3;
  out = true;
  ding('thump');
  w.pilot.do('');
  p.later(0.4, () => { if (!gone) ding('ding', { loud: 0.3 }); });
  // Everybody looks up, and nobody breathes.
  for (const s of [olga, uma]) { s.sees = { x, y: ground + 9, z }; s.do('look'); }
  yield 0.75;
  yield* p.may(falls());

  // ---------- and then all of it ----------

  function* falls(): Scene {
    const q0 = at(8.2, -2.6);
    w.standUp(q0.x, q0.z, view + Math.PI);
    w.pilot.do('look', 3);
    const o = at(8.9, -5);
    olga.put(o.x, o.z, view + Math.PI);
    olga.do('look', 3);
    const u = at(9.4, 5.2);
    uma.put(u.x, u.z, view + Math.PI);
    uma.do('look', 3);
    p.enter(new Film(p, (shot, time) => {
      if (time < NEAR) {
        // Close enough to see that it stands on nothing any more.
        const e = at(13.2 - time * 0.12, -0.2);
        shot.eye = w.ground(e.x, e.z, 1.9);
        shot.aim = V(x, ground + 4.1, z);
        shot.wide = 50;
        shot.speed = 30;
        shot.model = 0.4;
        shot.light = V(x, 0, z);
        shot.shadows = 30;
        return;
      }
      const k = smooth(0, LONG, time);
      const q = at(27 - k * 2, 1.5 - k * 5);
      shot.eye = w.ground(q.x, q.z, 3.4);
      const y = mix(9, 4.6, smooth(4.5, 8.5, time));
      shot.aim = V(x + Math.sin(side) * mix(0, 1.5, smooth(4, 9, time)), ground + y, z + Math.cos(side) * mix(0, 1.5, smooth(4, 9, time)));
      shot.wide = 54;
      shot.speed = time < NEAR + 0.1 ? 30 : 2.6;
      shot.model = 0.7;
      shot.light = V(x, 0, z);
      shot.shadows = 60;
    }));
    p.cutTo();
    yield NEAR;
    p.cutTo();
    yield LONG - 1.4 - NEAR;
    p.talk.call(scene(p, 'pocket')[0], 2.6);
    yield 2.6;
    yield* p.dark();
  }
  p.talk.clear();
  set.remove();
}
