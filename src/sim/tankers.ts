// Tankers leave the filling station on Titan every month. They bring plastics to the moulding shops of every town, so
// that it can make its own spare parts and buildings, and fuel to the ports where ships fill their tanks. What is left
// is sold to strangers. Numbers are in tankers.json, and what each building can do is in cargo.json.
import { planMonth } from './colony';
import { met } from './conditions';
import { cargoOf, onOrIn, worldOf } from './data';
import { asBuilt, standing } from './map';
import { cents, moveMoney } from './money';
import { tell } from './news';
import { rulesFor } from './rules';
import type { Cargo, Colony, GameData, GameState, TankerFor } from './types';

const tenth = (x: number) => Math.round(x * 10) / 10;
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

export const tankersOpen = (data: GameData, s: GameState): boolean => met(s, data.tankers.needs);

/** The town where the tankers leave, if there is one. */
export const pourer = (data: GameData, s: GameState): string | null => data.worlds.find(w => w.lake && s.colonies[w.id].people > 0)?.id ?? null;

/** Plastics that the moulding shops of a town need in a month. */
export const shopsUse = (data: GameData, c: Colony): number => tenth(sum(standing(c).filter(m => m.wish !== 'rest').map(m => (cargoOf(data, m.cargo).moulds ? cargoOf(data, m.cargo).burns?.[data.tankers.feeds] ?? 0 : 0))));

/** Whether ships or docks take their fuel from this town. */
function isPort(data: GameData, s: GameState, id: string): boolean {
  const { fills } = data.tankers;
  const c = s.colonies[id];
  return c.people > 0 && (data.worlds.some(w => w.refuels?.world === id && w.refuels.of === fills) || standing(c).some(m => cargoOf(data, m.cargo).burns?.[fills] || cargoOf(data, m.cargo).port?.uses[fills]));
}

/** Who gets something first, as the player chose. */
export const firstFor = (files: GameData, c: Colony): TankerFor => (files.tankers.first.find(f => f.id === c.lake?.first) ?? files.tankers.first[0]).serves;

export interface TankerStop { id: string; of: string; /** tonnes that it would like, and tonnes that it gets */ wants: number; gets: number }
export interface TankerPlan {
  /** tonnes that the stations can send this month */
  pours: number;
  stops: TankerStop[];
  sold: number;
  pays: number;
}

/** What the tankers would take today. */
export function tankerPlan(files: GameData, s: GameState): TankerPlan {
  const home = pourer(files, s);
  const empty: TankerPlan = { pours: 0, stops: [], sold: 0, pays: 0 };
  if (!home) return empty;
  const data = rulesFor(files, s, home);
  const { feeds, fills, shopMonths, portTonnes, tonneMillions, tonnesMost } = data.tankers;
  const c = s.colonies[home];
  const pours = Math.round(sum(planMonth(data, c, s.month).running.map(m => asBuilt(data, m).pours ?? 0)));
  const others = files.worlds.filter(w => w.id !== home && s.colonies[w.id].people > 0);
  const most = (id: string) => files.materials.find(m => m.id === id)!.most;
  const wish = (id: string, of: string, n: number): TankerStop => ({ id, of, wants: tenth(Math.max(0, Math.min(most(of), n) - s.colonies[id].materials[of])), gets: 0 });
  // Whoever has the least gets something first.
  const shops = others.map(w => wish(w.id, feeds, shopsUse(data, s.colonies[w.id]) * shopMonths)).filter(x => x.wants > 0).sort((a, b) => s.colonies[a.id].materials[feeds] - s.colonies[b.id].materials[feeds] || (a.id < b.id ? -1 : 1));
  const ports = others.filter(w => isPort(data, s, w.id)).map(w => wish(w.id, fills, portTonnes)).filter(x => x.wants > 0).sort((a, b) => s.colonies[a.id].materials[fills] - s.colonies[b.id].materials[fills] || (a.id < b.id ? -1 : 1));
  const own = sum(standing(c).map(m => cargoOf(data, m.cargo).burns?.[fills] ?? 0)) * 3;
  let [left, tar, tank] = [pours, c.materials[feeds], Math.max(0, c.materials[fills] - own)];
  let sold = 0;
  const serve = (list: TankerStop[], shop: boolean) => {
    // Everybody gets the same share, and what somebody does not need goes to the others.
    for (let n = list.length; n > 0; n--) {
      const stop = list[list.length - n];
      const gets = tenth(Math.min(stop.wants, left / n, shop ? tar / n : tank / n));
      stop.gets = gets;
      left = tenth(left - gets);
      if (shop) tar = tenth(tar - gets);
      else tank = tenth(tank - gets);
    }
  };
  const first = firstFor(files, c);
  const order: TankerFor[] = [first, ...files.tankers.first.map(f => f.serves).filter(x => x !== first)];
  for (const who of order) {
    if (who === 'shops') serve(shops, true);
    else if (who === 'ports') serve(ports, false);
    else {
      // While Earth is silent, no strangers pass by.
      sold = s.silence ? 0 : Math.floor(Math.min(left, tank, tonnesMost));
      left = tenth(left - sold);
      tank -= sold;
    }
  }
  // The first tonnes pay the most.
  return { pours, stops: [...shops, ...ports], sold, pays: cents(tonneMillions * sold * (1 - sold / (2 * tonnesMost))) };
}

export const tankerMoney = (files: GameData, s: GameState): number => (tankersOpen(files, s) ? tankerPlan(files, s).pays : 0);

/** At the end of a month the tankers leave, and arrive as well: there is always another one on the way. */
export function tankersLeave(files: GameData, s: GameState): void {
  const home = pourer(files, s);
  if (!home || !tankersOpen(files, s)) return;
  const plan = tankerPlan(files, s);
  const { feeds, fills } = files.tankers;
  const tanks = s.colonies[home].materials;
  for (const { id, of, gets } of plan.stops) {
    if (gets <= 0) continue;
    const there = s.colonies[id].materials;
    if (of === feeds && there[feeds] === 0 && !s.colonies[id].moulded) {
      s.colonies[id].moulded = true;
      tell(s, 'good', `The first plastics ${onOrIn(worldOf(files, id))}`, 'From now on this town can make its own spare parts, and buildings too. Nobody has to wait for a ship from Earth.', false);
    }
    there[of] = tenth(there[of] + gets);
    tanks[of] = tenth(tanks[of] - gets);
  }
  tanks[fills] = tenth(tanks[fills] - plan.sold);
  moveMoney(s, 'Fuel sold to passing ships', plan.pays, 'income');
}

/** Towns that could have a moulding shop, and those where one works. */
export function mouldedTowns(files: GameData, s: GameState): { done: number; all: number } {
  const shop = files.cargo.filter(k => k.moulds);
  const towns = files.worlds.filter(w => s.colonies[w.id].people > 0 && shop.some(k => !k.onlyTo || k.onlyTo.includes(w.of ?? w.id)));
  return { done: towns.filter(w => moulds(files, s.colonies[w.id])).length, all: towns.length };
}
const moulds = (data: GameData, c: Colony) => standing(c).some(m => cargoOf(data, m.cargo).moulds && !m.repair) && c.materials[data.tankers.feeds] > 0;

/** Tonnes of plastics a month that no shop needs yet, those on their way counted too. For mayors and for the card "What now?". */
export function sparePlastics(files: GameData, s: GameState): number {
  const home = pourer(files, s);
  if (!home) return 0;
  const data = rulesFor(files, s, home);
  const c = s.colonies[home];
  const made = sum(planMonth(data, c, s.month).running.map(m => asBuilt(data, m).digs?.[data.tankers.feeds] ?? 0));
  const use = (k: Cargo) => (k.moulds ? k.burns?.[data.tankers.feeds] ?? 0 : 0);
  const towns = sum(Object.values(s.colonies).flatMap(x => x.machines.map(m => use(cargoOf(data, m.cargo)))));
  const flying = sum(s.flights.flatMap(f => f.ships).flatMap(x => Object.entries(x.load).map(([id, n]) => use(cargoOf(data, id)) * n)));
  return tenth(made + c.materials[data.tankers.feeds] / 24 - towns - flying);
}
