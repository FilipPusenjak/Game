// How the computer players build on the Moon.
import {
  bestSpot, cargoOf, crates, flawOf, freePads, crewAt, howMany, planPrice, portOf, rocketStats, stillNeeds, tryTo, whyNot, worldOf, yardsOn,
  type GameData, type GameState, type Load,
} from '../sim';

export const MOON = 'moon';
export const HOPPER = { name: 'Hopper', build: { nose: 'slimNose', tank: 'shortTank', engines: 'kerosene', shield: 'noShield', legs: 'simpleLegs' } };

/** How many of something are there already or on their way. */
const there = (data: GameData, s: GameState, id: string) =>
  howMany(s, worldOf(data, MOON), id) + (id === 'settler' ? s.colonies[MOON].people : 0);

/** Sends the next ship of the plan, if there is money and a pad for a month. */
export function buildOnTheMoon(data: GameData, s: GameState, plan: Load[], canSpend: (price: number) => boolean): void {
  const c = s.colonies[MOON];
  const world = worldOf(data, MOON);
  for (const m of crates(c)) {
    const spot = bestSpot(data, world, c, m.cargo);
    if (spot !== null) tryTo(data, s, { do: 'place', world: MOON, machine: m.id, spot });
  }
  const wanted: Load = {};
  const next = plan.filter(load => Object.keys(load).every(id => !stillNeeds(data, s, cargoOf(data, id).needs))).find(load => {
    for (const [id, n] of Object.entries(load)) wanted[id] = (wanted[id] ?? 0) + n;
    return Object.keys(load).some(id => there(data, s, id) < wanted[id]);
  });
  if (!next || freePads(s).length === 0) return;
  const load = Object.fromEntries(Object.entries(next).flatMap(([id, n]) => { const less = Math.min(n, wanted[id] - there(data, s, id)); return less > 0 ? [[id, less]] : []; }));
  // Somebody who knows about digging goes with the first people.
  const boss = load.settler ? crewAt(s, null).filter(p => p.skills.foreman === 2 && !flawOf(data, p.flaw).staysOnEarth).slice(0, 1).map(p => p.id) : [];
  const ships = (id: number) => [{ design: id, load, crew: boss }];
  const cheapest = s.designs
    .map(d => ({ d, price: planPrice(data, s, ships(d.id)) }))
    .filter(x => canSpend(x.price) && whyNot(data, s, { do: 'launch', world: MOON, ships: ships(x.d.id) }) === null)
    .sort((a, b) => a.price - b.price || rocketStats(data, s, a.d.build).landRisk - rocketStats(data, s, b.d.build).landRisk)[0];
  if (cheapest) tryTo(data, s, { do: 'launch', world: MOON, ships: ships(cheapest.d.id) });
}

/** How many ships the yards on the Moon could build today. */
export function shipsFromTheMoon(data: GameData, s: GameState): number {
  const port = portOf(data, s, MOON);
  if (!port) return 0;
  const enough = Object.entries(port.uses).map(([id, n]) => Math.floor(s.colonies[MOON].materials[id] / n));
  return Math.min(yardsOn(data, s, MOON).length, ...enough);
}

/** The goals that these players like best, the surest first. */
const LIKED = ['biggerTown', 'homeCooking', 'ownAir', 'busyPads', 'ownParts', 'moreSatellites', 'moonTown', 'safeHands'];
export function promise(data: GameData, s: GameState, careless: boolean, pick: (n: number) => number): void {
  if (s.suggested.length === 0) return;
  const list = s.suggested.map(g => g.id);
  tryTo(data, s, { do: 'goal', goal: careless ? list[pick(list.length)] : list.sort((a, b) => LIKED.indexOf(a) - LIKED.indexOf(b))[0] });
}
