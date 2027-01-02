// Ship three comes down by itself, and for once one stands among those who wait.
import people from '../../data/people.json';
import type { Scene } from '../../flow';
import { Waiting } from '../../modes/waiting';
import { Film } from '../../modes/mode';
import { ding, tune } from '../../music';
import type { Play } from '../../play';
import { newFlight } from '../../rules/flight';
import { PAD } from '../../rules/land';
import { mix, smooth } from '../../rules/noise';
import { noSteps, roomNear, walkTo } from '../../rules/walk';
import { Ball } from '../../scene/ball';
import { COLOURS, glue, makeShip } from '../../scene/models';
import { Props } from '../../scene/props';
import { solid } from '../../scene/solid';
import { V } from '../../world';
import { everybody } from '../home';
import { roam } from '../roam';
import { goal, lines, radio, today } from '../words';

/** From the middle of the ring to where everybody stands. Late in the day the ship comes down right in front of the sun. */
const OUT = Math.atan2(0.67, -0.74);
const spot = (a: number, r: number) => ({ x: PAD.x + Math.sin(OUT + a) * r, z: PAD.z + Math.cos(OUT + a) * r });
/** The pilot's own ship stands aside today. */
const ASIDE = { x: -101, z: -3 };
const HOURS = { before: 14.6, lands: 15.35 };
/** Who shows whom round. */
const HOSTS: Record<string, string> = { football: 'paco', bees: 'ben', night: 'ada', engineers: 'olga' };

/** A ship that has few pieces, but still moves its legs and its hatch. */
export function toyShip(body: string, trim: string) {
  const s = makeShip(body, trim);
  const hull = s.children[0];
  const hatch = s.userData.hatch!;
  const legs = hull.children.filter(c => c.children.length === 1 && c !== hatch).map(c => c.children[0]);
  [hatch, ...legs].forEach(o => glue(o));
  glue(hull, [hatch, ...legs]);
  return s;
}

export function* shipThree(p: Play): Scene {
  const w = p.world;
  const g = p.game!;
  yield* p.dark();
  tune('home');
  const set = new Props(w);
  // The ship that flies is always "the" ship of this world. So the pilot's own one is only a model for a while.
  const own = w.ship;
  const back = { f: w.f, legs: w.legs, hatch: w.hatch, opens: w.hatchOpens, turn: w.shipTurn };
  const three = toyShip(COLOURS.cream, COLOURS.teal);
  w.scene.add(three);
  const turn = Math.atan2(-ASIDE.x, -ASIDE.z);
  own.position.set(ASIDE.x, w.land.at(ASIDE.x, ASIDE.z) - 0.15, ASIDE.z);
  own.rotation.set(0, turn, 0);
  own.visible = true;
  own.userData.hatch!.rotation.x = 0;
  const stands = solid(own, 11);
  w.solids.add(stands);
  w.ship = three;
  w.f = { ...newFlight(), x: PAD.x, z: PAD.z, y: 900, vx: 0, vy: 0, vz: 0, how: 'flying' };
  w.shipTurn = OUT;
  w.legs = w.hatch = 0;
  w.hatchOpens = false;
  w.target.visible = true;
  w.rover.visible = false;
  set.back(() => {
    w.solids.delete(stands);
    three.removeFromParent();
    w.ship = own;
    Object.assign(w, { f: back.f, legs: back.legs, hatch: back.hatch, hatchOpens: back.opens, shipTurn: back.turn });
  });
  // Two rows, the small ones in front, and room for one more in the middle.
  const first = ['lotte', 'pip', 'rosa', 'ben', 'nadia', 'jun', 'salma', 'olga'];
  const all = [...first, ...everybody(g).filter(id => !first.includes(id))].filter(id => everybody(g).includes(id)).map(w.person);
  all.forEach((s, i) => {
    const front = i < 8;
    const side = i % 2 ? 1 : -1;
    const k = Math.floor((front ? i : i - 8) / 2);
    const a = spot(side * ((front ? 0.13 : 0.125) + k * 0.085), (front ? 27.4 : 30.6) + (i % 3) * 0.5);
    s.put(a.x, a.z, OUT + Math.PI);
    s.free = false;
    s.do('look');
  });
  const robot = w.person('biscuit');
  const r = spot(0.42, 25.5);
  robot.put(r.x, r.z, OUT + Math.PI);
  robot.free = false;
  const broom = w.person('percival');
  const q = spot(-0.5, 25);
  broom.put(q.x, q.z, OUT + Math.PI);
  w.hour(HOURS.before);
  // The engine is lit once behind the curtain, so that the picture does not stop for a moment when it is lit in the sky.
  three.position.set(PAD.x, 40, PAD.z);
  (three.userData.set as (a: number, b: number, c: number) => void)(0.5, 1, 0);
  w.stage.renderer.compile(w.scene, w.stage.camera);
  w.standUp(-50, 7, -1.75);
  p.light();
  p.later(1.6, () => p.talk.call(['biscuit', 'I have put your ship aside. I asked it first.'], 4.5));
  const mid = spot(0, 26.4);
  yield* roam(p, { goal: goal(p, 'wait'), alone: true, to: { ...mid, r: 3.4, name: 'the ring' } });
  w.hour(HOURS.lands, 16);

  // ---------- it comes down ----------

  const groups = people.households.filter(h => h.ship === 3);
  let out = 0;
  let uma = false;
  let ball: Ball | null = null;
  const where = (i: number) => spot([-0.52, -0.2, 0.3, 0.62][i], 19.5 - (i % 2) * 2);
  /** She comes to wherever one stands, and holds up her lamp on the side of the ship, where one sees it. */
  const umaComes = () => {
    const s = w.person('uma');
    s.free = false;
    s.sees = null;
    s.do('');
    const a = Math.atan2(w.f.x - w.me.x, w.f.z - w.me.z) + 0.5;
    const to = roomNear(w.openLand, w.me.x + Math.sin(a) * 4.6, w.me.z + Math.cos(a) * 4.6);
    s.go(to.x, to.z, () => { s.face(w.me.x, w.me.z); s.holds = 'orange'; uma = true; ding('lampOn'); });
  };
  const comeOut = function* (): Scene {
    yield 3.8;
    tune('town');
    // Nobody stands in a row any more.
    all.forEach((s, i) => p.later(1 + (i % 6) * 0.9, () => { s.sees = null; if (s.walking || Object.values(HOSTS).includes(s.id) || s.id === 'uma') return; s.do(''); s.free = true; }));
    for (const [i, h] of groups.entries()) {
      if (i === groups.length - 1) umaComes();
      const at = where(i);
      const host = w.person(HOSTS[h.id] ?? 'rosa');
      host.go(at.x + Math.sin(OUT) * 2.6, at.z + Math.cos(OUT) * 2.6, () => { host.face(w.f.x, w.f.z); host.do('wave', 3); });
      for (const [k, id] of h.members.entries()) {
        const s = w.person(id);
        s.free = false;
        s.put(w.f.x + Math.sin(OUT) * 3, w.f.z + Math.cos(OUT) * 3, OUT);
        s.holds = k === 1 ? 'suitcase' : k === 3 ? 'box' : null;
        const a = (k / h.members.length) * 6.28 + 0.6;
        s.go(w.f.x + Math.sin(OUT) * 10.5, w.f.z + Math.cos(OUT) * 10.5, () => s.go(at.x + Math.sin(a) * 1.5, at.z + Math.cos(a) * 1.5, () => { s.turn = a + Math.PI; s.do(k % 2 ? 'look' : 'wave', 3.5); }));
        out++;
        if (k === 0) p.later(2.2, () => radio(p, ['club', 'bees', 'nurses', 'engineers'][i], 4.6));
        if (h.id === 'football' && k === 0) p.later(3.6, () => {
          ball = new Ball(w, set, s.x, s.z, h.members.map(w.person), { ...spot(-0.15, 17), r: 20 });
          const to = spot(0.02, 22);
          ball.pass(to.x, to.z, 3);
        });
        yield 0.8;
      }
      yield 1.3;
      // The ones before are shown where they will live. The club has a ball and no time.
      const before = groups[i - 1];
      if (before && before.id !== 'football') p.aside(guide(p, before.id));
      if (i === 1 && ball) ball.live = true;
    }
    p.aside(guide(p, 'engineers'));
    yield () => uma;
    mode.trip.goal = goal(p, 'homes');
    mode.trip.talk = true;
  };
  const u = () => { const s = w.person('uma'); return { id: 'uma', x: s.x, z: s.z, r: 3.4, high: 3.6, says: 'Look at the plan', lamp: 'orange' as const, off: !uma }; };
  let way: ReturnType<typeof walkTo> | null = null;
  const mode = new Waiting(p, {
    goal: undefined, talk: false, noBuild: true, things: () => [u()],
    pilot: p.robot ? me => (uma ? (way ??= walkTo(u(), w.openLand, { close: 2 }))(me) : noSteps()) : undefined,
  }, [...all, robot, broom], what => radio(p, what, 3.6));
  yield* p.say(lines(p, today(p).go));
  p.aside((function* () { yield () => mode.landed; yield* comeOut(); })());
  yield* p.play(mode);
  w.person('uma').holds = null;
  yield* p.dark();
  set.remove();
  for (const s of w.people.values()) s.sees = null;
}
/** Somebody shows four new people the way into the town. */
function* guide(p: Play, home: string): Scene {
  const w = p.world;
  const host = w.person(HOSTS[home] ?? 'rosa');
  const doors = p.game!.town.filter(s => s.id === 'home').map(s => w.town.door(s.n));
  const to = doors[(home.length * 3) % Math.max(1, doors.length)] ?? { x: -30, z: 8 };
  const four = people.households.find(h => h.id === home)!.members.map(w.person);
  yield 0.8;
  host.do('point', 1.6);
  yield 1.2;
  host.go(to.x, to.z + 2);
  for (const [i, s] of four.entries()) { yield 0.45; s.do(''); s.go(to.x + (i % 2 ? 1.6 : -1.6), to.z + 3 + i * 0.7, () => { s.free = true; }); }
}
/** Only the landing, without anybody who plays. */
export function fromAfar(p: Play) {
  const w = p.world;
  return new Film(p, (shot, t) => {
    shot.eye = w.ground(-58, -8, mix(3, 4, smooth(0, 6, t)));
    shot.aim = V(PAD.x, 8, PAD.z);
  });
}
