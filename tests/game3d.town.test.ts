// The growing town of the Mars chapter: yards, wishes, Uma's bench, the saved game, and computer players who build it all.
import { describe, expect, it } from 'vitest';
import mars from '../src/game3d/data/mars.json';
import {
  arrive, check, choose, endDay, enough, fulfil, give, giveBack, golden, householdOf, keepBest, lacksMost, LAST_DAY, lift, mayTake, MONTHS, monthOf, move, newGame, nextRed,
  openBench, openWishes, peopleOf, peopleSoon, place, take, takeUp, useful, whyNot, type Game,
} from '../src/game3d/rules/game';
import { makeLand } from '../src/game3d/rules/land';
import { change, tell } from '../src/game3d/rules/tell';
import {
  allSpots, BUILDINGS, buildingOf, flatEnough, givesAt, goldenHomes, GOOD_TOWN, groundAt, isGolden, same, SQUARES, sums, townStars, wishes, yards, type Spot, type Stands,
} from '../src/game3d/rules/town';
import { bestBox, bestSpot, nextBox } from '../src/game3d/rules/uma';
import { chapter, morning } from './game3d.town.players';

/** A little town from words: ['home', 0, 0], ['greenhouse', 1, 0] */
const town = (...list: [string, number, number][]): Stands[] => list.map(([id, i, j], n) => ({ id, i, j, n }));
const at = (i: number, j: number): Spot => ({ i, j });
/** Uma plays up to a day. */
function until(day: number, seed = 1): Game {
  let g = newGame(seed, GOOD_TOWN);
  const all = () => { for (let b = nextBox(g); b; b = nextBox(g)) { const s = bestSpot(g, b); if (!s) break; g = place(g, b.n, s); } };
  while (g.day < day) {
    g = morning(endDay(g));
    if (g.day === day) break;
    all();
    for (g = openBench(g); mayTake(g); all()) g = take(g, bestBox(g)!);
  }
  return g;
}

describe('the squares', () => {
  it('are the flat ones of the land', () => {
    const land = makeLand();
    expect(SQUARES).toEqual(allSpots.filter(s => flatEnough(land, s)));
    expect(SQUARES.length).toBe(54);
  });
});

describe('the first day', () => {
  it('is as it was', () => {
    expect(mars.people).toBe(8);
    expect(mars.crates).toEqual(['home', 'home', 'iceWorks', 'greenhouse', 'solarField', 'radioMast']);
    expect(newGame().waiting.map(b => b.id)).toEqual(mars.crates);
    const s = sums(GOOD_TOWN);
    expect(s).toEqual({ has: { beds: 8, air: 10, food: 9, power: 9 }, needs: { beds: 8, air: 8, food: 8, power: 7 }, enough: true });
    expect(townStars(GOOD_TOWN)).toBe(3);
    expect(townStars(town(['home', 0, 0], ['iceWorks', 1, 0]))).toBe(1);
  });
});

describe('a yard', () => {
  it('needs buildings on three sides of an empty square', () => {
    const two = town(['home', 0, -1], ['home', 1, 0]);
    expect(yards(two)).toEqual([]);
    const three = [...two, ...town(['solarField', -1, 0])];
    expect(yards(three)).toEqual([{ i: 0, j: 0, kind: 'washing' }]);
    expect(yards([...three, { id: 'radioMast', i: 0, j: 0, n: 9 }]).some(y => same(y, at(0, 0)))).toBe(false);
  });
  it('becomes what its neighbours make of it', () => {
    const kind = (...ids: [string, string, string]) => yards(town([ids[0], 0, -1], [ids[1], 1, 0], [ids[2], -1, 0]))[0].kind;
    expect(kind('greenhouse', 'canteen', 'home')).toBe('orchard');
    expect(kind('canteen', 'home', 'home')).toBe('table');
    expect(kind('home', 'home', 'home')).toBe('playground');
    expect(kind('school', 'solarField', 'home')).toBe('playground');
    expect(kind('iceWorks', 'home', 'solarField')).toBe('rink');
    expect(kind('home', 'kiln', 'solarField')).toBe('washing');
  });
});

describe('three wishes', () => {
  const home: [string, number, number] = ['home', 0, 0];
  it('are quiet, something green and a yard, right next door', () => {
    expect(wishes(at(0, 0), town(home))).toEqual({ quiet: true, green: false, yard: false });
    for (const loud of ['iceWorks', 'kiln', 'henHouse']) expect(wishes(at(0, 0), town(home, [loud, 1, 0])).quiet, loud).toBe(false);
    expect(wishes(at(0, 0), town(home, ['greenhouse', 0, 1])).green).toBe(true);
    expect(wishes(at(0, 0), town(home, ['greenhouse', 1, 1])).green).toBe(false);
  });
  it('can come from the clinic, the school and the bath house', () => {
    expect(wishes(at(0, 0), town(home, ['kiln', 1, 0], ['clinic', -1, 0])).quiet).toBe(true);
    expect(wishes(at(0, 0), town(home, ['school', 1, 0])).yard).toBe(true);
    const gold = town(home, ['bathHouse', 1, 0]);
    expect(isGolden(gold[0], gold)).toBe(true);
    expect(goldenHomes(gold).map(t => t.n)).toEqual([0]);
  });
  it('are only for homes', () => {
    const t = town(['solarField', 0, 0], ['bathHouse', 1, 0]);
    expect(isGolden(t[0], t)).toBe(false);
  });
});

describe('the ground', () => {
  it('can be changed: ice helps the ice works, warm water the greenhouse', () => {
    const soil = { ice: [at(1, 1)], warm: [at(0, 1)] };
    expect(groundAt(at(1, 1), soil)).toBe('ice');
    expect(givesAt('iceWorks', at(1, 1), [], soil).gives.air).toBe(10);
    expect(givesAt('iceWorks', at(1, 1), []).gives.air).toBe(5);
    expect(givesAt('greenhouse', at(0, 1), [], soil).gives.food).toBe(10);
  });
  it('lets a bath house stand on warm squares only, and can be taken up again', () => {
    let g = give(newGame(1, GOOD_TOWN), 'warmGround', 'bathHouse');
    const [warm, bath] = g.waiting;
    expect(whyNot(g, 'bathHouse', at(0, 1))).toBe('cold');
    g = place(g, warm.n, at(0, 1));
    expect(whyNot(g, 'bathHouse', at(0, 1))).toBe(null);
    expect(takeUp(g, at(0, 1)).waiting.map(b => b.id)).toEqual(['bathHouse', 'warmGround']);
    g = place(g, bath.n, at(0, 1));
    expect(takeUp(g, at(0, 1))).toBe(g);
  });
});

describe('every kind of building', () => {
  it('has a name, short sentences and a reason to be there', () => {
    for (const id of ['home', 'iceWorks', 'greenhouse', 'solarField', 'radioMast', 'canteen', 'kiln', 'school', 'clinic', 'bathHouse', 'powerBank', 'henHouse', 'bellTower', 'shipHouse']) expect(buildingOf(id), id).toBeTruthy();
    for (const b of BUILDINGS) {
      expect(b.name.length, b.id).toBeGreaterThan(2);
      expect((b.later ?? b.note).length, b.id).toBeLessThan(80);
      if (b.bench) expect(!!(b.beds || b.air || b.food || b.power || b.helps), b.id).toBe(true);
    }
    expect(BUILDINGS.filter(b => b.loud).map(b => b.id).sort()).toEqual(['henHouse', 'iceWorks', 'kiln']);
  });
});

describe('the days', () => {
  it('bring people, and a home for each household', () => {
    let g = newGame(3, GOOD_TOWN);
    expect([peopleOf(g), monthOf(g)]).toEqual([8, 0]);
    expect(MONTHS.length).toBe(LAST_DAY + 1);
    for (let d = 0; d < 5; d++) g = endDay(g);
    expect(peopleSoon(g)).toBe(20);
    g = arrive(g, 2);
    expect(peopleOf(g)).toBe(20);
    expect(g.waiting.filter(b => b.id === 'home').length).toBe(3);
    expect(arrive(g, 2).waiting.length).toBe(3);
    expect(enough(g).some(e => e.good === 'beds' && e.by === 12)).toBe(true);
    const first = g.waiting[0].n;
    g = place(g, first, at(0, 1));
    expect(householdOf(g, first)?.id).toBe('haddads');
    expect(householdOf(move(g, first, at(1, 1)), first)?.id).toBe('haddads');
  });
  it('end with red walls once the kiln burns: new houses at once, and one old one every night', () => {
    let g = newGame(1, GOOD_TOWN);
    expect(nextRed(g)).toBe(null);
    expect(endDay(g).town.some(t => t.red)).toBe(false);
    g = give(g, 'kiln');
    g = place(g, g.waiting[0].n, at(3, 3));
    expect(give(g, 'greenhouse').waiting[0].red).toBe(true);
    const was = nextRed(g)!;
    expect(was.id).toBe('home');
    const next = endDay(g);
    expect(next.town.filter(t => t.red).map(t => t.n)).toEqual([was.n]);
    expect(next.town.filter(t => !t.red).every(t => g.town.includes(t))).toBe(true);
  });
  it('remember wishes, choices and the best stars', () => {
    let g = { ...newGame(1, GOOD_TOWN), day: 7 };
    const open = openWishes(g);
    expect(open.length).toBe(2);
    g = fulfil(g, open[0]);
    expect(openWishes(g)).not.toContain(open[0]);
    expect(choose(g, 'percival', 'friend').choices.percival).toBe('friend');
    expect(keepBest(keepBest(g, 'rope', 3), 'rope', 2).stars.rope).toBe(3);
  });
});

describe("Uma's bench", () => {
  it('has four boxes, always with the one that the town lacks most, and the same ones for the same luck', () => {
    for (const day of [1, 2, 3, 4, 6, 7, 8, 9, 11]) for (const seed of [1, 2, 3]) {
      const g = until(day, seed);
      const { bench } = openBench(g);
      expect(bench!.boxes.length).toBe(4);
      expect(bench!.boxes[bench!.most], `day ${day}`).toBe(lacksMost(g));
      expect(openBench(g).bench).toEqual(bench);
    }
    expect(new Set([1, 2, 3, 4, 5, 6].map(seed => openBench(until(6, seed)).bench!.boxes.join())).size).toBeGreaterThan(2);
  });
  it('never has a useless box while a useful one is left in the cupboard', () => {
    for (const seed of [1, 2, 3, 4, 5]) for (const day of [2, 4, 6, 8]) {
      const g = openBench(until(day, seed));
      const bad = g.bench!.boxes.filter(id => !useful(g, id)).length;
      const all = BUILDINGS.filter(b => b.bench && b.bench.from <= day && useful(g, b.id)).length;
      if (all >= 4) expect(bad).toBeLessThan(2);
    }
  });
  it('gives two, and takes one back while it was not placed', () => {
    const g = openBench(until(2));
    const one = take(g, 0);
    expect([mayTake(g), mayTake(one), mayTake(take(one, 1))]).toEqual([2, 1, 0]);
    expect(take(take(one, 1), 2)).toEqual(take(one, 1));
    expect(take(one, 0).waiting).toEqual(g.waiting);
    const stands = place(one, one.waiting[one.waiting.length - 1].n, at(0, 1));
    expect(take(stands, 0)).toBe(stands);
  });
  it('is filled again and again on the day of the list, but only when both boxes stand', () => {
    let g = openBench(until(11));
    for (const k of [0, 1]) g = take(g, k);
    expect(openBench(g).bench!.round).toBe(0);
    for (const b of [...g.waiting]) g = place(g, b.n, SQUARES.find(s => !whyNot(g, b.id, s))!);
    expect(openBench(g).bench!.round).toBe(1);
    expect(openBench({ ...until(5) }).bench).toBe(null);
  });
  it('takes things back for a town that is full, but never a home', () => {
    const g = give(newGame(1, GOOD_TOWN), 'home', 'solarField');
    expect(giveBack(g, g.waiting[0].n).waiting.length).toBe(2);
    expect(giveBack(g, g.waiting[1].n).waiting.length).toBe(1);
  });
});

describe('the label under the mouse', () => {
  it('tells what will really happen', () => {
    for (const day of [4, 6]) {
      const g = openBench(until(day));
      for (const k of [0, 1, 2, 3]) {
        const then = take(g, k);
        const box = then.waiting[then.waiting.length - 1];
        for (const s of SQUARES.filter(q => !whyNot(then, box.id, q))) {
          const c = change(then, box, s);
          const after = place(then, box.n, s);
          const [a, b] = [sums(then.town, 0, then.soil).has, sums(after.town, 0, after.soil).has];
          for (const good of ['air', 'food', 'power'] as const) expect(b[good] - a[good]).toBe(c.gives[good] + c.others[good]);
          expect(yards(after.town).length - yards(then.town).length).toBe(c.comes.length - c.goes.length);
          for (const h of c.homes) expect(wishes(after.town.find(t => t.n === h.n)!, after.town)).toEqual(h.then);
          expect(tell(then, box, c).length).toBeLessThan(5);
        }
      }
    }
  });
  it('names whoever cannot sleep', () => {
    const g = give(newGame(1, GOOD_TOWN), 'iceWorks');
    const box = g.waiting[0];
    expect(tell(g, box, change(g, box, at(0, -1))).map(l => l.text).join()).toMatch(/Too loud for Rosa's house/);
  });
});

describe('a saved game', () => {
  it('opens again exactly as it was', () => {
    for (const day of [0, 2, 5, 8, 11]) {
      const g = openBench(until(day, 4));
      expect(check(JSON.parse(JSON.stringify(g)))).toEqual(g);
    }
  });
  it('is not opened when something is wrong with it', () => {
    const g = openBench(until(6));
    const bad: unknown[] = [
      null, 7, 'x', [], {}, { ...g, version: 2 }, { ...g, day: 99 }, { ...g, seed: 'x' }, { ...g, here: ['nobody'] }, { ...g, town: [...g.town, g.town[0]] },
      { ...g, town: [{ ...g.town[0], id: 'castle' }] }, { ...g, town: [{ ...g.town[0], i: 1, j: -1 }] }, { ...g, soil: { ice: [] } }, { ...g, next: 1 }, { ...g, waiting: 'x' },
      { ...g, bench: { ...g.bench, boxes: ['castle'] } }, { ...g, name: 5 },
    ];
    for (const [k, b] of bad.entries()) expect(check(b), `broken game ${k}`).toBe(null);
  });
});

describe('whoever builds the town', () => {
  const play = (name: string, many: number) => Array.from({ length: many }, (_, k) => chapter(name, k + 1, g => { expect(check(g)).toBe(g); }));
  const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;
  it('always has enough for 36 people in the end, however badly they play', () => {
    for (const name of ['stubborn', 'clumsy', 'random']) for (const e of play(name, 12)) {
      expect(peopleOf(e.game), name).toBe(36);
      expect(e.enough, name).toBe(true);
      expect(e.rounds, name).toBeLessThan(20);
    }
  }, 30000);
  it('gets golden windows for it: a sensible player most of them, a careless one few', () => {
    const good = play('sensible', 24);
    const careless = play('random', 24);
    expect(good.every(e => e.enough)).toBe(true);
    expect(mean(good.map(e => e.gold))).toBeGreaterThanOrEqual(5);
    expect(mean(careless.map(e => e.gold))).toBeLessThan(4);
    expect(mean(good.map(e => e.short.length))).toBeLessThan(2);
  }, 30000);
  it('can ask Uma, who does it well but not perfectly', () => {
    const uma = play('uma', 12);
    expect(mean(uma.map(e => e.gold))).toBeGreaterThan(5);
    expect(mean(uma.map(e => e.gold))).toBeLessThan(8.5);
    expect(golden(uma[0].game).length).toBe(uma[0].gold);
  }, 30000);
  it('can lift and put down anything without losing it', () => {
    let g = until(8);
    for (const t of g.town) expect(place(lift(g, t.n), t.n, t).town.length).toBe(g.town.length);
    g = lift(g, g.town[0].n);
    expect(check(g)).toBe(g);
  });
});
