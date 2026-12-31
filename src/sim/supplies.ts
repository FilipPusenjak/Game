// Food and spare parts pack themselves. This works out how much is needed until
// the next ship could land, and shares it between the ships that still have room.
import { nextWindow } from './calendar';
import { copyColony } from './game';
import { shipStats } from './ports';
import { designOf } from './rockets';
import { alwaysLands, cargoFor, loadTonnes, unload } from './flights';
import { placeAll } from './map';
import { forecast } from './outlook';
import { cargoOf } from './data';
import { greatShip } from './projects';
import type { GameData, GameState, Load, Ship, ShipPlan, World } from './types';

const MOST = 128;

/** "next" lasts until the next ship could land. "afterNext" lasts even if that one is lost too. */
export type Cover = 'next' | 'afterNext';

export interface Packed {
  ships: ShipPlan[];
  /** tonnes of each kind of supplies that are wanted, and that there is room for */
  wanted: Load;
  packed: Load;
}

export function packSupplies(data: GameData, s: GameState, world: World, plans: ShipPlan[], cover: Cover = 'next'): Packed {
  const { extraMonths, worksShareOfTime } = data.settings.packing;
  const kinds = data.goods.filter(g => g.packWith).map(g => ({ good: g, item: cargoOf(data, g.packWith!) }));
  const own: ShipPlan[] = plans.map(p => ({ design: p.design, ...(p.from ? { from: p.from } : {}), ...(p.crew?.length ? { crew: p.crew } : {}), load: Object.fromEntries(Object.entries(p.load).filter(([id, n]) => n > 0 && cargoOf(data, id).type !== 'supplies')) as Load }));
  const landing = s.month + world.travelMonths;
  const onArrival = forecast(data, s, world, { months: world.travelMonths, flights: s.flights, upTime: worksShareOfTime }).end;
  for (const p of own) unload(data, world, onArrival, p.load, landing);
  placeAll(data, world, onArrival);
  const allowed = cargoFor(data, s, world);
  const target = nextWindow(world, s.month + 1) + world.travelMonths + extraMonths + (cover === 'afterNext' ? world.windows.everyMonths : 0);

  const wanted: Load = {};
  for (const { good, item } of kinds) {
    if (!allowed.includes(item) || onArrival.people === 0) continue;
    const enough = (n: number) => {
      const c = copyColony(onArrival);
      unload(data, world, c, { ...wanted, [item.id]: n }, landing);
      // A store that is already full of supplies from Earth cannot take any more.
      if (c.stores[good.id].earth >= (world.stores[good.id] ?? 0) - 0.5) return true;
      const month = forecast(data, s, world, { months: target - landing + 1, upTime: worksShareOfTime, until: good.id }, c, landing).runsOut[good.id];
      return month === null || month >= target;
    };
    if (enough(0)) continue;
    let few = 0;
    let many = 1;
    while (many < MOST && !enough(many)) [few, many] = [many, many * 2];
    while (many - few > 1) {
      const middle = Math.floor((few + many) / 2);
      if (enough(middle)) many = middle;
      else few = middle;
    }
    // Luck with breakdowns varies a lot, so some goods are packed with a little extra.
    wanted[item.id] = Math.ceil(many * (good.packTimes ?? 1));
  }

  // Tonne by tonne onto the ship with the most room, so that losing one ship never loses it all.
  const room = own.map(p => (designOf(s, p.design) ? shipStats(data, s, world, p).carries - loadTonnes(data, p.load) : 0));
  const packed: Load = {};
  const left = { ...wanted };
  while (true) {
    let next: string | null = null;
    let least = 1;
    for (const id in wanted) {
      const share = (packed[id] ?? 0) / wanted[id];
      if (left[id] > 0 && share < least) [next, least] = [id, share];
    }
    if (!next) break;
    const { tonnes } = cargoOf(data, next);
    let ship = -1;
    for (let i = 0; i < room.length; i++) if (room[i] >= tonnes && (ship < 0 || room[i] > room[ship])) ship = i;
    if (ship < 0) break;
    room[ship] -= tonnes;
    left[next] -= 1;
    packed[next] = (packed[next] ?? 0) + 1;
    own[ship].load[next] = (own[ship].load[next] ?? 0) + 1;
  }
  return { ships: own, wanted, packed };
}

const asShips = (s: GameState, plans: ShipPlan[]): Ship[] => plans.map(p => ({ name: '', paint: 0, build: designOf(s, p.design)?.build ?? {}, load: p.load, risk: 0 }));

const planned = (s: GameState, world: World, plans: ShipPlan[]) => ({
  id: `${world.id}/flight${s.colonies[world.id].flightsSent + 1}`,
  world: world.id,
  launched: s.month,
  lands: s.month + world.travelMonths,
  ships: asShips(s, plans),
});

/** How long things would last if these ships left now, all landed, and every crate stood on its best square. */
export function outlookAfter(data: GameData, s: GameState, world: World, plans: ShipPlan[]) {
  return forecast(data, s, world, { flights: [...s.flights, planned(s, world, plans)] });
}

/** What would run out before help if the single worst ship of this flight were lost. Null if nothing would. */
export function worstLoss(data: GameData, s: GameState, world: World, plans: ShipPlan[]): { ship: number; good: string; month: number } | null {
  const flight = planned(s, world, plans);
  const help = nextWindow(world, s.month + 1) + world.travelMonths;
  let worst: { ship: number; good: string; month: number } | null = null;
  flight.ships.forEach((_, i) => {
    if (alwaysLands(world, flight.id, i) || greatShip(data, s, plans[i].from)) return;
    const rest = { ...flight, ships: flight.ships.filter((_, k) => k !== i) };
    const { runsOut } = forecast(data, s, world, { flights: [...s.flights, rest], months: help - s.month + 1 });
    for (const good of data.goods) {
      const month = runsOut[good.id];
      if (month !== null && month < help && (worst === null || month < worst.month)) worst = { ship: i, good: good.id, month };
    }
  });
  return worst;
}
