// A walk through the town: somebody to talk to, roofs to jump on, and a field of boulders behind the houses.
import { Driving } from '../modes/driving';
import { Look } from '../modes/look';
import { Orbit } from '../modes/orbit';
import { outOfRover, Walking, type Stroll, type Thing } from '../modes/walking';
import type { Scene } from '../flow';
import type { Play } from '../play';
import { luck } from '../rules/noise';
import { walkTo, type Steps, type Walker } from '../rules/walk';
import { makeStones } from '../scene/ground';
import { rockWalls } from '../scene/solid';
import { afternoon } from './first';

const FIELD = { x: 4, z: 92 };
/** Rocks to jump over and to climb, like a playground that nobody has built. */
function boulders(p: Play) {
  const w = p.world;
  const roll = luck(77);
  const land = { ...w.land, boulders: Array.from({ length: 36 }, () => {
    const a = roll() * 6.283;
    const d = 5 + Math.sqrt(roll()) * 27;
    return { x: FIELD.x + Math.cos(a) * d, z: FIELD.z + Math.sin(a) * d, r: 0.5 + roll() ** 2 * 2.8, turn: roll() * 6.283 };
  }) };
  const drawn = makeStones(land);
  drawn.remove(drawn.children.at(-1)!);
  w.scene.add(drawn);
  for (const r of rockWalls(land, drawn)) w.solids.add(r);
}

/** A stroll through the town and out to the boulders, for whoever wants to watch. */
const ROUND = [[6, 6], [-14, -9], [-32, 2], [-22, 22], [0, 40], [6, 70], [-8, 96], [20, 104], [22, 60], [44, 22], [34, -12], [10, -20]];
function stroll(p: Play) {
  let k = 0;
  let go: ((w: Walker) => Steps) | null = null;
  return (w: Walker): Steps => {
    const [x, z] = ROUND[k % ROUND.length];
    if (Math.hypot(w.x - x, w.z - z) < 3) { k++; go = null; }
    const [u, v] = ROUND[k % ROUND.length];
    go ??= walkTo({ x: u, z: v }, p.world.floor, { run: k % 3 !== 1 });
    return go(w);
  };
}

function* walk(p: Play, hour: number): Scene {
  afternoon(p, hour);
  const w = p.world;
  boulders(p);
  Object.assign(w.r, { x: 16, z: 24, turn: 2.4 });
  w.rover.visible = true;
  const done = new Set<string>();
  const things = (): Thing[] => {
    const uma = w.person('uma');
    return [
      { id: 'uma', x: uma.x, z: uma.z, says: 'Ask Uma what broke', lamp: 'orange' as const, high: 3.6 },
      { id: 'stone', x: FIELD.x, z: FIELD.z, says: 'Look at the odd stone', lamp: 'blue' as const, high: 2 },
      { id: 'ship', x: w.f.x + 7, z: w.f.z, r: 4, says: 'Knock on the ship', lamp: 'blue' as const, high: 3 },
    ].filter(t => !done.has(t.id));
  };
  let from: Stroll['from'] = { x: 1, z: 25, turn: Math.PI };
  for (;;) {
    const what: string = yield* p.play(new Walking(p, { from, things, pilot: stroll(p), goal: 'Nothing to do. Go for a walk.' }));
    from = undefined;
    if (what === 'rover') {
      yield* p.play(new Driving(p, { free: true }));
      from = outOfRover(w);
    } else if (what === 'build') {
      w.pilot.visible = false;
      yield* p.play(new Look(p, new Orbit(2.2, 0.6, 70, { x: w.me.x, z: w.me.z }, 4), true));
      from = { x: w.me.x, z: w.me.z, turn: w.me.turn };
    } else {
      done.add(what);
      if (what === 'uma') yield* p.say([['uma', 'Nothing broke. I am worried.']]);
      if (what === 'stone') yield* p.say([['ada', 'It is a stone. It is a very good stone.']]);
      if (what === 'ship') yield* p.say([['noor', 'We have a doorbell, you know.']]);
    }
  }
}
export const tryouts = {
  walk: (p: Play) => walk(p, 15.2),
  walkNight: (p: Play) => walk(p, 21.5),
};
