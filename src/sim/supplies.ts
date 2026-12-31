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
import type { Colony, GameData, GameState, Load, Ship, ShipPlan, World } from './types';

const MOST = 128;

/** "next" lasts until the next ship could land. "afterNext" lasts even if that one is lost too, or any one of the ships that leave now. */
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
  const before = forecast(data, s, world, { months: world.travelMonths, flights: s.flights, upTime: worksShareOfTime }).end;
  const after = (ships: ShipPlan[]) => {
    const c = copyColony(before);
    for (const p of ships) unload(data, world, c, p.load, landing);
    placeAll(data, world, c);
    return c;
  };
  const onArrival = after(own);
  const allowed = cargoFor(data, s, world);
  const help = nextWindow(world, s.month + 1) + world.travelMonths;
  const target = help + extraMonths + (cover === 'afterNext' ? world.windows.everyMonths : 0);

  /** The fewest tonnes with which this good lasts until then, for a colony where these ships have landed. */
  const fewest = ({ good, item }: (typeof kinds)[number], from: Colony, until: number, rest: Load): number => {
    const enough = (n: number) => {
      const c = copyColony(from);
      unload(data, world, c, { ...rest, [item.id]: n }, landing);
      // A store that is already full of supplies from Earth cannot take any more.
      if (c.stores[good.id].earth >= (world.stores[good.id] ?? 0) - 0.5) return true;
      const month = forecast(data, s, world, { months: until - landing + 1, upTime: worksShareOfTime, until: good.id }, c, landing).runsOut[good.id];
      return month === null || month >= until;
    };
    if (enough(0)) return 0;
    let few = 0;
    let many = 1;
    while (many < MOST && !enough(many)) [few, many] = [many, many * 2];
    while (many - few > 1) {
      const middle = Math.floor((few + many) / 2);
      if (enough(middle)) many = middle;
      else few = middle;
    }
    return many;
  };

  const wanted: Load = {};
  /** nobody misses these, but a run of bad luck with breakdowns can use them up */
  const extra: Load = {};
  for (const kind of kinds) {
    if (!allowed.includes(kind.item) || onArrival.people === 0) continue;
    const n = fewest(kind, onArrival, target, wanted);
    // Luck with breakdowns varies a lot, so some goods are packed with a little extra.
    const plus = before.people > 0 ? kind.good.packPlus ?? 0 : 0;
    if (n > 0) wanted[kind.item.id] = Math.ceil(n * (kind.good.packTimes ?? 1)) + plus;
    const fits = Math.floor((world.stores[kind.good.id] ?? 0) - onArrival.stores[kind.good.id].earth);
    if (kind.good.packUpTo) extra[kind.item.id] = Math.min(fits, Math.ceil(n * kind.good.packUpTo) + plus);
  }

  // Tonne by tonne onto the ship with the most room, so that losing one ship never loses it all.
  const room = own.map(p => (designOf(s, p.design) ? shipStats(data, s, world, p).carries - loadTonnes(data, p.load) : 0));
  const packed: Load = {};
  const left = { ...wanted };
  const roomiest = (tonnes: number, not = -1) => {
    let ship = -1;
    for (let i = 0; i < room.length; i++) if (i !== not && room[i] >= tonnes && (ship < 0 || room[i] > room[ship])) ship = i;
    return ship;
  };
  const pack = (id: string, ship: number) => {
    room[ship] -= cargoOf(data, id).tonnes;
    packed[id] = (packed[id] ?? 0) + 1;
    own[ship].load[id] = (own[ship].load[id] ?? 0) + 1;
  };
  while (true) {
    let next: string | null = null;
    let least = 1;
    for (const id in wanted) {
      const share = (packed[id] ?? 0) / wanted[id];
      if (left[id] > 0 && share < least) [next, least] = [id, share];
    }
    if (!next) break;
    const ship = roomiest(cargoOf(data, next).tonnes);
    if (ship < 0) break;
    left[next] -= 1;
    pack(next, ship);
  }

  // A ship that is lost takes people with it, and then nobody may be left to run the new machines. The other ships pack for that.
  if (cover === 'afterNext' && own.length > 1) {
    const flight = planned(s, world, own).id;
    own.forEach((plan, i) => {
      if (alwaysLands(world, flight, i) || greatShip(data, s, plan.from)) return;
      for (const kind of kinds) {
        if (!allowed.includes(kind.item)) continue;
        const rest = after(own.filter((_, k) => k !== i));
        const more = rest.people === 0 ? 0 : fewest(kind, rest, help, {});
        if (more === 0) continue;
        wanted[kind.item.id] = (wanted[kind.item.id] ?? 0) + more;
        for (let n = 0; n < more; n++) {
          const ship = roomiest(kind.item.tonnes, i);
          if (ship < 0) break;
          pack(kind.item.id, ship);
        }
      }
    });
  }
  for (const id in extra) {
    for (let ship = roomiest(cargoOf(data, id).tonnes); ship >= 0 && (packed[id] ?? 0) < extra[id]; ship = roomiest(cargoOf(data, id).tonnes)) pack(id, ship);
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
