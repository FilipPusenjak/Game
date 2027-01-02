// How Uma builds when the player would rather not. She compares all squares and takes the best, and the sensible computer player asks her too.
import { enough, lacksMost, lift, mayTake, peopleSoon, place, take, useful, whyNot, type Box, type Game } from './game';
import { luck } from './noise';
import { allThree, buildingOf, givesAt, GOODS, groundAt, SQUARES, sums, WISHES, wishes, yards, type Spot, type Stands } from './town';

/** How many squares she looks at before she decides. With more of them every town of hers would be perfect, and nobody could beat her. */
const LOOKS = 5;
const lamps = (home: Spot, town: Stands[], all = yards(town)) => {
  const w = wishes(home, town, all);
  return WISHES.filter(k => w[k]).length + (allThree(w) ? 2 : 0);
};

/** How good a town is, for those who live there and for those who will come. Only the difference between two towns means anything. */
export function worth(g: Game): number {
  const { town, soil } = g;
  const s = sums(town, peopleSoon(g), soil);
  let v = 0;
  for (const k of GOODS) if (k !== 'beds') v += Math.min(s.has[k] - s.needs[k], 8) * (s.has[k] < s.needs[k] ? 1.6 : 0.12);
  const all = yards(town);
  const homes = town.filter(t => t.id === 'home');
  for (const h of homes) v += lamps(h, town, all) * 2;
  // Good ground is for whoever needs it, and a loud thing in the middle spoils many squares.
  for (const t of town) {
    const b = buildingOf(t.id);
    const ground = groundAt(t, soil);
    if (ground !== 'plain' && b.on?.ground !== ground && b.needs !== ground) v -= 3;
  }
  return v;
}

/** The best square for a box that waits. Of several, the one nearest to the middle. */
export function bestSpot(g: Game, box: Box, looks = LOOKS): Spot | null {
  let best: { s: Spot; v: number } | null = null;
  const roll = luck(g.seed * 613 + box.n * 97 + g.town.length);
  const fits = SQUARES.filter(s => !whyNot(g, box.id, s));
  // What makes more of something on its own ground goes there without a second thought.
  const own = fits.filter(s => buildingOf(box.id).on?.ground === groundAt(s, g.soil));
  const some = own.length ? own : fits.map(s => ({ s, r: roll() })).sort((a, b) => a.r - b.r).slice(0, looks).map(({ s }) => s);
  for (const s of some) {
    const v = worth(place(g, box.n, s)) - (s.i * s.i + s.j * s.j) * 0.02;
    if (!best || v > best.v) best = { s, v };
  }
  return best?.s ?? null;
}
/** Which box she takes next: what is lacking, and otherwise what makes the town better. */
export function bestBox(g: Game): number | null {
  const { bench } = g;
  if (!bench || !mayTake(g)) return null;
  const need = bench.boxes.findIndex((id, k) => bench.taken[k] === null && id === lacksMost(g));
  if (need >= 0 && enough(g, peopleSoon(g)).length) return need;
  let best: { k: number; v: number } | null = null;
  bench.boxes.forEach((id, k) => {
    if (bench.taken[k] !== null) return;
    const then = take(g, k);
    const box = then.waiting[then.waiting.length - 1];
    const s = bestSpot(then, box);
    const v = (s ? worth(place(then, box.n, s)) : -1e9) + (useful(g, id) ? 1 : 0);
    if (!best || v > best.v) best = { k, v };
  });
  return (best as { k: number } | null)?.k ?? null;
}
/** Everything that waits, one after the other: homes last, when there is something green to look at. */
export function nextBox(g: Game): Box | null {
  const order = (b: Box) => (buildingOf(b.id).lays ? 0 : b.id === 'home' ? 2 : 1);
  return [...g.waiting].sort((a, b) => order(a) - order(b) || a.n - b.n)[0] ?? null;
}
/** One move that makes the town better, or null. Homes that miss something are tried first. */
export function bestMove(g: Game, least = 2): { n: number; to: Spot } | null {
  const now = worth(g);
  const all = yards(g.town);
  const sad = g.town.filter(t => (t.id === 'home' ? !allThree(wishes(t, g.town, all)) : !GOODS.some(k => givesAt(t.id, t, g.town, g.soil).gives[k])));
  let best: { n: number; to: Spot; v: number } | null = null;
  for (const t of sad) {
    const up = lift(g, t.n);
    const box = up.waiting[up.waiting.length - 1];
    const to = bestSpot(up, box);
    if (!to) continue;
    const v = worth(place(up, t.n, to));
    if (v > now + least && (!best || v > best.v)) best = { n: t.n, to, v };
  }
  return best && { n: (best as { n: number }).n, to: (best as { to: Spot }).to };
}
