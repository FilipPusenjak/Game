// "Pack the essentials": adds the supplies that the people and factories in a
// load will need until the next ship can land. It does the sums, not the choosing.
import { nextWindow } from './calendar';
import { colonyMoney } from './colony';
import { expectedCash } from './company';
import { copyColony, copyGame } from './game';
import { forecast } from './outlook';
import { alwaysLands, cargoFor, dealToShips, launch, peopleIn, shipsNeeded, unload } from './flights';
import { cents } from './money';
import type { GameData, GameState, Load, World } from './types';

/** Careful about luck: assumes machines work only this share of the time. */
const CAREFUL = 0.8;
const MOST = 128;

export function packEssentials(data: GameData, s: GameState, world: World, wanted: Load): Load {
  const { coverMonths, smallColonyPeople, smallColonyCoverMonths } = data.settings.packing;
  const load: Load = { ...wanted };
  const allowed = cargoFor(data, s, world);
  const landing = s.month + world.travelMonths;
  const onArrival = forecast(data, s, world, { months: world.travelMonths, flights: s.flights, upTime: CAREFUL }).end;
  const nextLanding = nextWindow(world, s.month + 1) + world.travelMonths;

  const lastsUntil = (good: string, freePower: boolean) => {
    const c = copyColony(onArrival);
    unload(data, world, c, load, landing);
    if (c.people === 0) return { month: null, people: 0, full: false };
    const store = c.stores[good];
    const full = store.earth + store.local >= (world.stores[good] ?? 0) - 0.5 && good in world.stores;
    return { month: forecast(data, s, world, { months: smallColonyCoverMonths, upTime: CAREFUL, freePower, until: good }, c, landing).runsOut[good], people: c.people, full };
  };

  // Life support first, then the power to run it all, then parts for everything.
  const rank = { peopleDie: 0, machinesStop: 1, machinesBreak: 2 };
  const inOrder = [...data.goods].sort((a, b) => rank[a.whenShort.rule] - rank[b.whenShort.rule]);
  // Food and air are first worked out as if there were power for everything. Once the power is chosen they are
  // checked again, because crews that must look after solar fields cannot look after greenhouses.
  const lifeSupport = inOrder.filter(g => g.whenShort.rule === 'peopleDie');
  const steps = [...inOrder.map(good => ({ good, freePower: lifeSupport.includes(good) })), ...lifeSupport.map(good => ({ good, freePower: false }))];
  for (const { good, freePower } of steps) {
    const item = allowed.find(c => c.id === good.packWith);
    if (!item) continue;
    delete load[item.id];
    const enough = (n: number) => {
      if (n > 0) load[item.id] = n;
      else delete load[item.id];
      const { month, people, full } = lastsUntil(good.id, freePower);
      const small = people <= smallColonyPeople && item.type === 'supplies';
      const target = Math.max(nextLanding + 2, landing + (small ? smallColonyCoverMonths : coverMonths) - 1);
      if (month === null || month >= target || (full && item.type === 'supplies')) return true;
      // A machine that wears out before the target cannot be fixed by sending more of them today.
      return item.type === 'machine' && month >= landing + (item.wearsOutAfterMonths ?? Infinity);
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
    load[item.id] = many;
  }
  return load;
}

const planned = (s: GameState, world: World, ships: Load[]) => ({
  id: `${world.id}/flight${s.colonies[world.id].flightsSent + 1}`,
  world: world.id,
  launched: s.month,
  lands: s.month + world.travelMonths,
  ships,
});

/** How long things would last if this load were launched now and every ship landed. */
export function outlookAfter(data: GameData, s: GameState, world: World, load: Load) {
  return forecast(data, s, world, { flights: [...s.flights, planned(s, world, [load])] });
}

export interface LossCheck {
  /** true if there is no ship that could be lost */
  safe: boolean;
  /** the good that runs out before help, if the worst ship is lost */
  good: string | null;
  month: number | null;
}

/** What would happen if the single worst ship of this flight were lost at landing. */
export function checkLosses(data: GameData, s: GameState, world: World, load: Load, helpLands: number): LossCheck {
  const ships = dealToShips(data, load, shipsNeeded(data, world, load));
  const flight = planned(s, world, ships);
  const risky = ships.map((_, i) => i).filter(i => world.ship.lostPercent > 0 && !alwaysLands(world, flight, i));
  let worst: LossCheck = { safe: risky.length === 0, good: null, month: null };
  for (const i of risky) {
    const rest = { ...flight, ships: ships.filter((_, k) => k !== i) };
    const { runsOut } = forecast(data, s, world, { flights: [...s.flights, rest], months: helpLands - s.month + 1 });
    for (const good of data.goods) {
      const month = runsOut[good.id];
      if (month !== null && month < helpLands && (worst.month === null || month < worst.month)) worst = { safe: false, good: good.id, month };
    }
  }
  return worst;
}

/** The money at the next window after launching this load: with every pad kept busy, and with nothing new signed. */
export function moneyAfter(files: GameData, s: GameState, world: World, load: Load): { busy: number; quiet: number } {
  const t = copyGame({ ...s, quiet: true });
  launch(files, t, world.id, load);
  const next = nextWindow(world, s.month + 1);
  // The people on board cost and earn money once they land.
  const c = t.colonies[world.id];
  const before = colonyMoney(files, world, c);
  const after = colonyMoney(files, world, { ...c, people: c.people + peopleIn(files, load) });
  const change = (after.income - after.cost - before.income + before.cost) * Math.max(0, next - s.month - world.travelMonths);
  return { busy: cents(expectedCash(files, t, next, true) + change), quiet: cents(expectedCash(files, t, next) + change) };
}
