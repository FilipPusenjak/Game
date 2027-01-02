// What would happen if this box stood there: for the label under the mouse, for the lamps over the homes and for the ghost of a yard.
import { householdOf, place, type Box, type Game } from './game';
import { allThree, buildingOf, givesAt, GOODS, same, sums, WISHES, wishes, YARDS, yards, type Good, type Spot, type Wish, type Wishes, type Yard } from './town';

export interface Change {
  /** what the box itself gives there, and why */
  gives: Record<Good, number>;
  why: string[];
  /** what others give more or less because of it */
  others: Record<Good, number>;
  /** yards that would appear, and yards that would be gone */
  comes: Yard[];
  goes: Yard[];
  /** homes that would have other wishes fulfilled than now */
  homes: { n: number; now: Wishes; then: Wishes }[];
  /** a home in the hand: what it would have there */
  own: Wishes | null;
}
export interface Line { text: string; tone?: 'plus' | 'good' | 'no' }

/** Compares the town with and without the box. */
export function change(g: Game, box: Box, s: Spot): Change {
  const after = place(g, box.n, s);
  const { gives, why } = buildingOf(box.id).lays ? { gives: { beds: 0, air: 0, food: 0, power: 0 }, why: [] } : givesAt(box.id, s, g.town, g.soil);
  const [a, b] = [sums(g.town, 0, g.soil).has, sums(after.town, 0, after.soil).has];
  const others = { beds: 0, air: 0, food: 0, power: 0 };
  for (const k of GOODS) others[k] = b[k] - a[k] - gives[k];
  const [before, then] = [yards(g.town), yards(after.town)];
  const homes = g.town.filter(t => t.id === 'home').map(t => ({ n: t.n, now: wishes(t, g.town, before), then: wishes(t, after.town, then) })).filter(h => WISHES.some(w => h.now[w] !== h.then[w]));
  return {
    gives, why, others, homes,
    comes: then.filter(y => !before.some(q => same(q, y))),
    goes: before.filter(y => !then.some(q => same(q, y))),
    own: box.id === 'home' ? wishes(s, after.town, then) : null,
  };
}

const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
/** "the Haddads", "the Haddads and the quartet", "three homes" */
function names(g: Game, ns: number[]): string {
  const all = ns.map(n => householdOf(g, n)?.name ?? 'an empty home');
  return all.length > 2 ? `${NUMBERS[all.length] ?? all.length} homes` : all.join(' and ');
}
const WON: Record<Wish, string> = { quiet: 'Quiet at last for', green: 'Something green for', yard: 'A yard for' };
const LOST: Record<Wish, string> = { quiet: 'Too loud for', green: 'Nothing green any more for', yard: 'No yard any more for' };

/** The same in a few short lines, the most important ones first. */
export function tell(g: Game, box: Box, c: Change): Line[] {
  const lines: Line[] = [];
  const { uses } = buildingOf(box.id);
  const own = GOODS.filter(k => c.gives[k] > 0 && k !== 'beds').map(k => `${c.gives[k]} ${k}`);
  if (own.length) lines.push({ text: own.join(', ') });
  for (const text of c.why) lines.push({ text, tone: 'plus' });
  for (const k of GOODS) if (c.others[k]) lines.push({ text: `${c.others[k] > 0 ? '+' : ''}${c.others[k]} ${k} for the neighbours`, tone: c.others[k] > 0 ? 'plus' : 'no' });
  const now = sums(g.town, 0, g.soil);
  const spare = now.has.power + c.others.power + c.gives.power - now.needs.power - uses;
  const won = c.homes.filter(h => allThree(h.then));
  for (const w of WISHES) {
    const ns = c.homes.filter(h => h.now[w] && !h.then[w]).map(h => h.n);
    if (ns.length) lines.push({ text: `${LOST[w]} ${names(g, ns)}`, tone: 'no' });
  }
  const noYard = c.homes.some(h => h.now.yard && !h.then.yard);
  if (!noYard) for (const y of c.goes) lines.push({ text: `${YARDS[y.kind].the} would be gone` });
  if (won.length) lines.push({ text: `Golden windows for ${names(g, won.map(h => h.n))}`, tone: 'good' });
  for (const y of c.comes) lines.push({ text: `${YARDS[y.kind].name} appears`, tone: 'good' });
  for (const w of WISHES) {
    const ns = c.homes.filter(h => !h.now[w] && h.then[w] && !won.includes(h)).map(h => h.n);
    if (ns.length) lines.push({ text: `${WON[w]} ${names(g, ns)}`, tone: 'good' });
  }
  if (uses > 0 && spare < 0) lines.push({ text: `Then ${-spare} power is missing`, tone: 'no' });
  return lines.slice(0, 4);
}
