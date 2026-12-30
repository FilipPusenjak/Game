// "Pack the essentials": adds the supplies that the people and factories in a
// load will need until the next ship can land. It does the sums, not the choosing.
import { nextWindow } from './calendar';
import { copyColony } from './game';
import { lookAhead } from './outlook';
import { cargoFor, unload } from './flights';
import type { GameData, GameState, Load, World } from './types';

/** Careful about luck: assumes machines work only this share of the time. */
const CAREFUL = 0.8;

export function packEssentials(data: GameData, s: GameState, world: World, wanted: Load): Load {
  const { coverMonths, smallColonyPeople, smallColonyCoverMonths } = data.settings.packing;
  const load: Load = { ...wanted };
  const allowed = cargoFor(data, s, world);
  const landing = s.month + world.travelMonths;
  const onArrival = lookAhead(data, world, s.colonies[world.id], s.month, { months: world.travelMonths, flights: s.flights, upTime: CAREFUL }).end;
  const nextLanding = nextWindow(world, s.month + 1) + world.travelMonths;

  const lastsUntil = (good: string, freePower: boolean) => {
    const c = copyColony(onArrival);
    unload(data, world, c, load, landing);
    if (c.people === 0) return { month: null, people: 0, full: false };
    const store = c.stores[good];
    const full = store.earth + store.local >= (world.stores[good] ?? 0) - 0.5 && good in world.stores;
    return { month: lookAhead(data, world, c, landing, { months: smallColonyCoverMonths, upTime: CAREFUL, freePower }).runsOut[good], people: c.people, full };
  };

  // Life support first, then the power to run it all, then parts for everything.
  const rank = { peopleDie: 0, machinesStop: 1, machinesBreak: 2 };
  const inOrder = [...data.goods].sort((a, b) => rank[a.whenShort.rule] - rank[b.whenShort.rule]);
  for (const good of inOrder) {
    const item = allowed.find(c => c.id === good.packWith);
    if (!item) continue;
    delete load[item.id];
    for (let i = 0; i < 120; i++) {
      const { month, people, full } = lastsUntil(good.id, good.whenShort.rule === 'peopleDie');
      const small = people <= smallColonyPeople && item.type === 'supplies';
      const target = Math.max(nextLanding + 2, landing + (small ? smallColonyCoverMonths : coverMonths) - 1);
      if (month === null || month >= target || (full && item.type === 'supplies')) break;
      // A machine that wears out before the target cannot be fixed by sending more of them today.
      if (item.type === 'machine' && month >= landing + (item.wearsOutAfterMonths ?? Infinity)) break;
      load[item.id] = (load[item.id] ?? 0) + 1;
    }
  }
  return load;
}

/** How long things would last if this load were launched now and every ship landed. */
export function outlookAfter(data: GameData, s: GameState, world: World, load: Load) {
  const flight = { id: 'planned', world: world.id, launched: s.month, lands: s.month + world.travelMonths, ships: [load] };
  return lookAhead(data, world, s.colonies[world.id], s.month, { flights: [...s.flights, flight] });
}
