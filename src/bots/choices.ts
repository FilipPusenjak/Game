// How the computer players answer when something happens. They read what a card says will happen, never the real luck.
import { cardOf, whyNot, tryTo, type CardOption, type GameData, type GameState, type Result } from '../sim';

/** Roughly what a result is worth in millions. */
export function worth(data: GameData, r: Result | undefined, deep = true): number {
  if (!r) return 0;
  let total = (r.cash ?? 0) + (r.confidence ?? 0) * 1.5 + (r.mood ?? 0) * 0.6 + (r.goods?.parts ?? 0) * 3 + (r.goods?.food ?? 0) * 0.1 + (r.goods?.air ?? 0) * 0.1;
  const long = Math.min(120, r.months ?? 120) / 12;
  for (const e of r.effects ?? []) {
    if ('plus' in e) total += e.plus! * (e.change.endsWith('costMillions') ? -12 * long : e.change.endsWith('moodPlus') ? 4 : 15);
    else if ('times' in e) total += (e.times! - 1) * long * (e.change.endsWith('riskTimes') || e.change.endsWith('priceTimes') ? -15 : e.change.endsWith('payTimes') ? 40 : 30);
  }
  if (r.stops) total -= r.stops.count * r.stops.months * 2;
  if (r.destroys) total -= 60;
  // A month less of a great crisis, and food for the crews that nobody can reach.
  total += (r.shortens ?? 0) * 10 + (r.fills ?? 0) * 8;
  for (const list of Object.values(r.materials ?? {})) for (const n of Object.values(list)) total += n * 0.4;
  if (r.goodsTimes) total -= 30;
  if (r.who === 'leaves') total -= 40;
  if (r.who === 'crosses') total -= 50;
  if (r.who === 'returns') total += 40;
  // The other company: a month is worth a few millions, and so is some peace. A bet is as likely won as lost.
  total += (r.slows ?? 0) * 3 + (r.truce ?? 0) * 0.8 + (r.people ?? 0) * 3;
  total -= (r.dead ?? 0) * 25 + (r.scouts === 'gone' ? 12 : 0);
  if (r.later && deep) total += (r.later.percent / 100) * Math.max(...cardOf(data, r.later.card).options.map(o => value(data, o, false)));
  return total;
}
const value = (data: GameData, o: CardOption, deep = true): number =>
  worth(data, o.now, deep) + (o.chance ? (o.chance.percent * worth(data, o.chance.good, deep) + (100 - o.chance.percent) * worth(data, o.chance.bad, deep)) / 100 : 0);

export function decide(data: GameData, s: GameState, careless: boolean, pick: (n: number) => number): void {
  if (!s.card) return;
  const able = cardOf(data, s.card.id).options.map((o, i) => ({ i, worth: value(data, o) })).filter(x => whyNot(data, s, { do: 'choose', option: x.i }) === null);
  const best = careless ? able[pick(able.length)] : able.reduce((a, b) => (b.worth > a.worth ? b : a));
  tryTo(data, s, { do: 'choose', option: best.i });
}
