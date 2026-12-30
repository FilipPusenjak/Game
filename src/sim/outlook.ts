// Looks ahead: how long would each good last if no more ships came?
// It repeats an ordinary month with average luck. Nothing here changes the real game.
import { fromEarthMachines, planMonth, useStores } from './colony';
import { copyColony } from './game';
import { unload } from './flights';
import type { Colony, Flight, GameData, World } from './types';

export const FAR = 120;

export interface Outlook {
  /** the first month each good falls short, or null if it lasts beyond ten years */
  runsOut: Record<string, number | null>;
  /** the colony at the end of the look ahead */
  end: Colony;
}

export interface LookOptions {
  months?: number;
  /** ships already on their way, all assumed to land */
  flights?: Flight[];
  /** share of the time machines work */
  upTime?: number;
  freePower?: boolean;
}

export function lookAhead(data: GameData, world: World, from: Colony, month: number, options: LookOptions = {}): Outlook {
  const { months = FAR, flights = [], upTime = 1, freePower = false } = options;
  const c = copyColony(from);
  const runsOut: Record<string, number | null> = {};
  for (const g of data.goods) runsOut[g.id] = null;
  for (let m = month; m < month + months; m++) {
    for (const f of flights) if (f.world === world.id && f.lands === m) for (const ship of f.ships) unload(data, world, c, ship, m);
    if (c.people === 0) continue;
    const plan = planMonth(data, c, m, upTime, freePower);
    for (const good of data.goods) {
      const flow = plan.flows[good.id];
      if (flow.missing > 0 && runsOut[good.id] === null) runsOut[good.id] = m;
      if (good.whenShort.rule !== 'machinesStop') useStores(world, c, good, flow, fromEarthMachines(data, plan, good, flow, upTime));
    }
  }
  return { runsOut, end: c };
}
