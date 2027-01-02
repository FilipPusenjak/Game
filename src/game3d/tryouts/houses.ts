// Every building on a shelf, in cream and in red, and a big town by day, at sunset and at night.
import { Look } from '../modes/look';
import { Orbit } from '../modes/orbit';
import type { Play } from '../play';
import { luck } from '../rules/noise';
import { CELL } from '../rules/land';
import { isBeside, type Spot, type Stands } from '../rules/town';
import type { Place } from '../scene/yards';
import { KIND_NAMES } from '../scene/houses';
import { clean } from '../story/title';

/** An empty square with buildings on three sides becomes a yard. A stand-in for the rule in rules/town.ts. */
export function yardsOf(town: Stands[], free: Spot[]): Place[] {
  return free.filter(s => !town.some(t => t.i === s.i && t.j === s.j)).flatMap(s => {
    const by = town.filter(t => isBeside(t, s)).map(t => t.id);
    if (by.length < 3) return [];
    const kind = by.includes('greenhouse') ? 'orchard' : by.includes('canteen') ? 'table' : by.includes('school') || by.filter(x => x === 'home').length > 2 ? 'playground' : by.includes('iceWorks') ? 'rink' : 'washing';
    return [{ ...s, kind }];
  });
}

/** Nobody there but houses, in the middle of the flat land. */
function empty(p: Play, hour: number) {
  p.title = false;
  clean(p);
  p.world.ship.visible = false;
  p.world.target.visible = false;
  p.world.hour(hour);
  p.light();
}

// Each letter is a building, a small one is cream, a large one red. A dot is empty ground, a star is a yard.
const KINDS: Record<string, string> = { h: 'home', i: 'iceWorks', g: 'greenhouse', s: 'solarField', r: 'radioMast', c: 'canteen', k: 'kiln', l: 'school', m: 'clinic', b: 'bathHouse', p: 'powerBank', e: 'henHouse', t: 'bellTower', f: 'shipHouse' };
export const BIG_TOWN = [
  '...ss....',
  '.ihHs.rf.',
  '.i*Hg.mh.',
  'pibH*....',
  'gHcHtHhe.',
  '.H*lH*hH.',
  '.h..k....',
  '.........',
  '.........',
];
export function townFrom(map: string[]): Stands[] {
  let n = 0;
  return map.flatMap((row, j) => [...row].flatMap((c, i) => (KINDS[c.toLowerCase()] ? [{ i: i - 4, j: j - 4, id: KINDS[c.toLowerCase()], n: n++, red: c !== c.toLowerCase() }] : [])));
}

export const tryouts = {
  *houses(p: Play) {
    empty(p, 14);
    const w = p.world;
    // Cream and red side by side. They stand a little apart, so that no tunnels come between them.
    const spots: Spot[] = [];
    const flat = (s: Spot) => [-6, 0, 6].every(a => [-6, 0, 6].every(b => Math.abs(w.land.at(s.i * CELL + a, s.j * CELL + b) - w.land.at(s.i * CELL, s.j * CELL)) < 0.16));
    for (let j = -4; j < 9; j += 0.25) for (let i = -5; i <= 5; i += 0.25) {
      if (spots.every(o => Math.abs(o.i - i) >= 1.25 || Math.abs(o.j - j) >= 1.25) && flat({ i, j })) spots.push({ i, j });
    }
    KIND_NAMES.concat(['home', 'home', 'home', 'home']).forEach((id, k) => {
      for (const red of [false, true]) {
        const n = id === 'home' ? (k === 0 ? 0 : k - KIND_NAMES.length + 1) + (red ? 5 : 0) : 20 + k;
        const s: Stands = { id, ...spots[k * 2 + (red ? 1 : 0)], n, red };
        w.stands.push(s);
        w.town.add(s, null);
      }
    });
    yield* p.play(new Look(p, new Orbit(0, 0.72, 118, { x: 0, z: 14 }, 3), true));
  },
  *bigTown(p: Play) {
    empty(p, 15);
    const w = p.world;
    const town = townFrom(BIG_TOWN);
    for (const s of town) { w.stands.push(s); w.town.add(s, null); }
    w.town.yards(yardsOf(town, w.town.free), [], true);
    const homes = town.filter(s => s.id === 'home');
    const roll = luck(4);
    const good: number[] = [];
    for (const s of homes) {
      const wish = { quiet: roll() < 0.8, green: roll() < 0.75, yard: roll() < 0.75 };
      w.town.wishes(s.n, wish);
      if (wish.quiet && wish.green && wish.yard) good.push(s.n);
    }
    w.town.golden(good);
    // Day, evening, night, and round again.
    w.also((_, time) => { const t = (time / 20) % 3; if (p.mode instanceof Look && !('still' in window)) w.hour(t < 1 ? 15 : t < 2 ? 18.2 : 20.6, 6); });
    yield* p.play(new Look(p, new Orbit(0.35, 0.55, 105, { x: 0, z: 2 }, 3), true));
  },
};
