// Looks ahead: how long would each good last if no more ships came?
// It repeats an ordinary month with average luck. Nothing here changes the real game.
import { addToStore, mendBroken, partsGood, planMonth, useStores } from './colony';
import { crisisHere } from './crisis';
import { copyColony } from './game';
import { bodyOf, eventOf } from './data';
import { unload } from './flights';
import { placeAll } from './map';
import { calmRules, rulesFor } from './rules';
import type { Colony, Flight, GameData, GameState, World } from './types';

export const FAR = 120;

export interface Outlook {
  /** the first month each good falls short, or null if it lasts beyond ten years */
  runsOut: Record<string, number | null>;
  /** what the stores had no room for when ships landed */
  wasted: Record<string, number>;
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
  /** the rules once today's storm, disease or crisis is over, and the month that happens */
  after?: { month: number; rules: GameData };
  /** stop as soon as this good runs out, to save time */
  until?: string;
}

export function lookAhead(now: GameData, world: World, from: Colony, month: number, options: LookOptions = {}): Outlook {
  const { months = FAR, flights = [], upTime = 1, freePower = false, until, after } = options;
  let data = now;
  const c = copyColony(from);
  if (c.machines.some(m => m.spot === null)) placeAll(now, world, c);
  const runsOut: Record<string, number | null> = {};
  const wasted: Record<string, number> = {};
  for (const g of data.goods) runsOut[g.id] = null;
  const parts = partsGood(data);
  for (let m = month; m < month + months; m++) {
    if (after && m >= after.month) data = after.rules;
    for (const f of flights) if (f.world === world.id && f.lands === m) {
      for (const { load } of f.ships) for (const [good, n] of Object.entries(unload(data, world, c, load, m))) wasted[good] = (wasted[good] ?? 0) + n;
      placeAll(data, world, c);
    }
    if (c.people === 0) continue;
    // What other towns gave last month, they will probably give again.
    for (const good in c.shared) if (c.shared[good] > 0) addToStore(c.stores[good], world.stores[good] ?? 0, 'local', c.shared[good]);
    for (const good in c.shipped) if (c.shipped[good] > 0) addToStore(c.stores[good], world.stores[good] ?? 0, 'earth', c.shipped[good]);
    const plan = planMonth(data, c, m, upTime, freePower);
    for (const good of data.goods) {
      const flow = plan.flows[good.id];
      // Whatever a supply line brings never runs out.
      if (world.supplyLine?.priceMillions[good.id] !== undefined && (data.settings.pads.open || world.supplyLine.partner?.priceMillions[good.id] !== undefined)) continue;
      if (flow.missing > 0 && runsOut[good.id] === null) runsOut[good.id] = m;
      if (good.whenShort.rule !== 'machinesStop') useStores(world, c, good, flow);
    }
    if (until && runsOut[until] !== null) break;
    for (const m of c.machines) {
      if (!m.repair || m.repair.tonnes > 0) continue;
      m.repair.months -= 1;
      if (m.repair.months <= 0) m.repair = null;
    }
    if (parts) mendBroken(data, parts, c);
  }
  return { runsOut, wasted, end: c };
}

/** Looks ahead from the game as it is, knowing when today's troubles should end. */
export function forecast(files: GameData, s: GameState, world: World, options: LookOptions = {}, from: Colony = s.colonies[world.id], month = s.month): Outlook {
  const here = s.events.filter(e => eventOf(files, e.id).world === bodyOf(world));
  const crisis = crisisHere(s)?.ends ?? 0;
  const after = here.length || crisis ? { month: Math.max(crisis, ...here.map(e => e.ends)), rules: calmRules(files, s, world.id) } : undefined;
  return lookAhead(rulesFor(files, s, world.id), world, from, month, { ...options, after });
}
