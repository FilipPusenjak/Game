// How the computer players build on the Moon.
import { cargoOf, crates, bestSpot, freePads, howMany, rocketStats, tryTo, whyNot, worldOf, type GameData, type GameState } from '../sim';

const MOON = 'moon';
export const HOPPER = { name: 'Hopper', build: { nose: 'slimNose', tank: 'shortTank', engines: 'kerosene', shield: 'noShield', legs: 'simpleLegs' } };

/** Sends the next building of the plan, if there is money and a pad for a month. */
export function buildOnTheMoon(data: GameData, s: GameState, plan: string[], canSpend: (price: number) => boolean): void {
  const c = s.colonies[MOON];
  const world = worldOf(data, MOON);
  for (const m of crates(c)) {
    const spot = bestSpot(data, world, c, m.cargo);
    if (spot !== null) tryTo(data, s, { do: 'place', world: MOON, machine: m.id, spot });
  }
  const seen: Record<string, number> = {};
  const next = plan.find(id => (seen[id] = (seen[id] ?? 0) + 1) > howMany(s, world, id));
  if (!next || freePads(s).length === 0) return;
  const load = { [next]: 1 };
  const cheapest = s.designs
    .map(d => ({ d, price: rocketStats(data, s, d.build).price }))
    .filter(x => canSpend(x.price + cargoOf(data, next).priceMillions) && whyNot(data, s, { do: 'launch', world: MOON, ships: [{ design: x.d.id, load }] }) === null)
    .sort((a, b) => a.price - b.price)[0];
  if (cheapest) tryTo(data, s, { do: 'launch', world: MOON, ships: [{ design: cheapest.d.id, load }] });
}

/** The goals that these players like best, the surest first. */
const LIKED = ['biggerTown', 'homeCooking', 'ownAir', 'busyPads', 'ownParts', 'moreSatellites', 'moonTown', 'safeHands'];
export function promise(data: GameData, s: GameState, careless: boolean, pick: (n: number) => number): void {
  if (s.suggested.length === 0) return;
  const list = s.suggested.map(g => g.id);
  tryTo(data, s, { do: 'goal', goal: careless ? list[pick(list.length)] : list.sort((a, b) => LIKED.indexOf(a) - LIKED.indexOf(b))[0] });
}
