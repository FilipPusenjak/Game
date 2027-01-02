// Five computer players for the Mars town. Each of them builds a whole chapter, with the same functions that the mouse uses.
import {
  arrive, canGoBack, endDay, enough, give, giveBack, golden, lift, mayTake, newGame, openBench, peopleSoon, place, take, useful, whyNot, type Box, type Game,
} from '../src/game3d/rules/game';
import { luck } from '../src/game3d/rules/noise';
import { buildingOf, givesAt, GOOD_TOWN, GOODS, groundAt, isBeside, isGolden, same, SQUARES, sums, WISHES, wishes, yards, type Spot } from '../src/game3d/rules/town';
import { bestBox, bestSpot, nextBox } from '../src/game3d/rules/uma';

type Roll = () => number;
interface Player { picks: (g: Game, roll: Roll) => number | null; spot: (g: Game, b: Box, roll: Roll) => Spot | null; tidies: number }

const any = <T>(list: T[], roll: Roll): T | null => list[Math.floor(roll() * list.length)] ?? null;
const room = (g: Game, id: string) => SQUARES.filter(s => !whyNot(g, id, s));
const anyBox = (g: Game, roll: Roll) => (g.bench && mayTake(g) ? any(g.bench.taken.flatMap((n, k) => (n === null ? [k] : [])), roll) : null);
const anySpot = (g: Game, b: Box, roll: Roll) => any(room(g, b.id), roll);

/** Like a person: takes what Uma says is missing, and otherwise whatever looks nice. */
const picks = (g: Game, roll: Roll) => {
  const { bench } = g;
  if (!bench || !mayTake(g)) return null;
  return bench.taken[bench.most] === null && enough(g, peopleSoon(g)).length ? bench.most : anyBox(g, roll);
};
/** Like a person: looks at ten squares beside the town. A home goes where most of its own lamps are lit, and everything else where it gives most and wakes nobody. */
const looks = (g: Game, box: Box, roll: Roll): Spot | null => {
  const b = buildingOf(box.id);
  const all = room(g, box.id);
  const own = all.filter(s => b.on && groundAt(s, g.soil) === b.on.ground);
  const near = all.filter(s => g.town.some(t => isBeside(t, s)));
  const some = own.length ? own : (near.length ? near : all).map(s => ({ s, r: roll() })).sort((x, y) => x.r - y.r).slice(0, 10).map(({ s }) => s);
  let best: { s: Spot; v: number } | null = null;
  for (const s of some) {
    const then = place(g, box.n, s);
    const beside = then.town.filter(t => t.id === 'home' && isBeside(t, s));
    const needs = sums(then.town, peopleSoon(g), then.soil);
    let v = yards(g.town).some(y => same(y, s)) ? -2 : 0;
    if (b.lays) v += needs.has.air + needs.has.food;
    else if (box.id === 'home') v += WISHES.filter(w => wishes(s, then.town)[w]).length * 2;
    else {
      const { gives } = givesAt(box.id, s, then.town, then.soil);
      for (const k of GOODS) v += gives[k] * (needs.has[k] - gives[k] < needs.needs[k] ? 1 : 0.2);
      if (b.loud && beside.length) v -= 4;
      v += beside.filter(h => b.helps?.some(w => !wishes(h, g.town)[w])).length * 2;
    }
    if (!best || v > best.v) best = { s, v };
  }
  return best && (best as { s: Spot }).s;
};
/** Moves one home that misses something, if that makes more windows golden. */
const tidy = (g: Game, roll: Roll): Game => {
  const sad = any(g.town.filter(t => t.id === 'home' && !isGolden(t, g.town)), roll);
  if (!sad) return g;
  const up = lift(g, sad.n);
  const to = looks(up, up.waiting[up.waiting.length - 1], roll);
  const then = to ? place(up, sad.n, to) : g;
  return golden(then).length > golden(g).length ? then : g;
};

export const PLAYERS: Record<string, Player> = {
  sensible: { picks, spot: looks, tidies: 2 },
  stubborn: { picks, spot: looks, tidies: 0 },
  uma: { picks: bestBox, spot: (g, b) => bestSpot(g, b), tidies: 0 },
  // Takes the wrong box now and then, and often misses the square that they meant.
  clumsy: {
    picks: (g, roll) => (roll() < 0.35 ? anyBox(g, roll) : bestBox(g)),
    spot: (g, b, roll) => {
      const s = bestSpot(g, b);
      return !s || roll() < 0.55 ? s : any(room(g, b.id).filter(q => isBeside(q, s)), roll) ?? anySpot(g, b, roll);
    },
    tidies: 0,
  },
  random: { picks: anyBox, spot: anySpot, tidies: 0 },
};

/** Puts everything that waits somewhere. In a town that is full, something goes back to Uma that nobody misses. */
function settle(g: Game, pl: Player, roll: Roll): Game {
  for (let i = 0; i < 80; i++) {
    const box = nextBox(g);
    if (!box) return g;
    const s = pl.spot(g, box, roll);
    if (s) { g = place(g, box.n, s); continue; }
    if (canGoBack(box.id)) { g = giveBack(g, box.n); continue; }
    if (buildingOf(box.id).lays) { g = { ...g, waiting: g.waiting.filter(b => b !== box) }; continue; }
    const by = (x: Game) => enough(x).reduce((a, e) => a + e.by, 0);
    const spare = g.town.filter(t => canGoBack(t.id));
    const t = any(spare.filter(x => by(giveBack(lift(g, x.n), x.n)) <= by(g)), roll) ?? any(spare, roll);
    if (t) g = giveBack(lift(g, t.n), t.n);
  }
  return g;
}

/** What the story brings on a day, besides the two boxes of the bench. */
export function morning(g: Game): Game {
  if (g.day === 1) return give(g, 'canteen');
  if (g.day === 2) return give(g, 'bellTower', 'kiln');
  if (g.day === 3) return give(g, 'iceGround', 'iceGround');
  if (g.day === 4) return give(g, 'warmGround', 'warmGround', 'warmGround');
  if (g.day === 5) return arrive(g, 2);
  return g.day === 10 ? give(arrive(g, 3), 'shipHouse') : g;
}

export interface Ending { game: Game; enough: boolean; gold: number; short: number[]; rounds: number; bad: number }
/** Plays all twelve days. "short" are the evenings on which something was missing, "rounds" how often the bench was filled on the last one. */
export function chapter(name: string, seed: number, each: (g: Game) => void = () => {}): Ending {
  const pl = PLAYERS[name];
  const roll = luck(seed * 977 + 3);
  const short: number[] = [];
  let [rounds, bad] = [0, 0];
  // The first day ends only when its town works.
  let g = name === 'random' ? newGame(seed, GOOD_TOWN) : settle(newGame(seed), pl, roll);
  if (enough(g).length) g = newGame(seed, GOOD_TOWN);
  while (g.day < 12) {
    g = settle(morning(endDay(g)), pl, roll);
    each(g);
    for (let r = 0; r < (g.day >= 11 ? 40 : 1) && !(r && !enough(g).length); r++) {
      g = openBench(g);
      if (!g.bench) break;
      if (g.day === 11) rounds++;
      if (g.bench.boxes.filter(id => !useful(g, id)).length > 1) bad++;
      for (let k = pl.picks(g, roll); k !== null; k = pl.picks(g, roll)) g = take(g, k);
      g = settle(g, pl, roll);
      each(g);
    }
    for (let k = 0; k < pl.tidies; k++) g = tidy(g, roll);
    if (enough(g).length && g.day < 11) short.push(g.day);
  }
  return { game: g, enough: !enough(g).length, gold: golden(g).length, short, rounds, bad };
}
