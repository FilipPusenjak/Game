// Ready-made situations for the checks.
import { advance, gameData as data, newGame, placeAll, worldOf, type Colony, type GameData, type GameState, type Machine } from '../src/sim';

export type Stores = Record<string, [number, number]>;

export const change = (edit: (d: GameData) => void): GameData => {
  const d = structuredClone(data);
  edit(d);
  return d;
};
/** The same rules with a sales office that is asleep, so the player picks every job. */
export const byHand = change(d => (d.settings.missions.officeAtStart = null));
/** The same rules with nothing breaking down, no sales office, no decisions, special missions, rival, great crises, emergencies, storms, disease or lost ships, and investors who take nothing. */
export const calm = change(d => {
  d.settings.missions.officeAtStart = null;
  d.settings.breakdowns.percentEachMonth = 0;
  d.events.forEach(e => (e.percentEachGap = 0));
  d.rocketParts.forEach(p => { p.risk = 0; p.landRisk = 0; });
  d.settings.rocket.newPartRisk = [];
  d.choices.forEach(c => (c.often = 0));
  d.emergencies.forEach(e => (e.often = 0));
  d.specials.first = 1e9;
  d.rival.from = 1e9;
  d.crises.first = 1e9;
  d.investors.payout.sharePercent = 0;
});

export const crate = (cargo: string, n: number, spot: number | null = null): Machine => ({ id: `mars/${cargo}/${n}`, cargo, arrived: 1, spot, perks: '', outUntil: 0, hitBy: null, repair: null });

/** The same rules without the other company. */
export const alone = change(d => (d.rival.from = 1e9));

/** A colony with these buildings on their best squares, and [from Earth, made on Mars] in store. */
export function colony(people: number, list: Record<string, number>, stores: Stores = {}, d: GameData = data, luck = 'a'): Colony {
  const c: Colony = {
    ...newGame(d, luck).colonies.mars,
    people,
    machines: Object.entries(list).flatMap(([cargo, n]) => Array.from({ length: n }, (_, i) => crate(cargo, i + 1))),
    stores: Object.fromEntries(d.goods.map(g => [g.id, { earth: stores[g.id]?.[0] ?? 0, local: stores[g.id]?.[1] ?? 0 }])),
  };
  placeAll(d, worldOf(d, 'mars'), c);
  return c;
}

export const FULL: Stores = { air: [400, 0], food: [1000, 0], parts: [60, 0] };
export const TOWN = { habitat: 9, waterPlant: 5, greenhouse: 5, solarField: 6, reactor: 3, workshop: 3 };

/** A town of 110 at an open window that makes nearly everything it needs. */
export function town(people = 110, luck = 'a', d: GameData = data, list: Record<string, number> = TOWN, stores = FULL): GameState {
  const s: GameState = { ...newGame(d, luck), cash: 3000, month: 192, coming: [], pads: [], tech: { ...newGame(d, luck).tech, done: ['betterCrops', 'marsElectronics'] } };
  s.colonies.mars = { ...colony(people, list, stores, d, luck), flightsSent: 7 };
  for (const m of s.colonies.mars.machines) m.arrived = 170;
  return s;
}

export const go = (d: GameData, s: GameState, n: number) => {
  for (let i = 0; i < n && !s.outcome; i++) s = advance(d, s);
  return s;
};
export const running = (list: Machine[], cargo: string) => list.filter(m => m.cargo === cargo).length;
