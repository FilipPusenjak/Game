// Skills the computer players share: running the company and loading ships.
// They decide with the same information and the same actions a person has.
import {
  cargoFor, checkLosses, flightPrice, freePads, loadTonnes, mostShips, nextWindow, offersThisMonth, packEssentials, rulesFor, tryTo, usualMonthlyNet, windowOpen, worldOf,
  type GameData, type GameState, type Load, type World,
} from '../sim';

export const MARS = 'mars';
export const MOON = 'moon';

export interface CompanyPlan {
  /** pads to work towards */
  pads: number;
  /** satellite batches to keep in the sky */
  satellites: number;
  /** cash never to dip below when buying things */
  cushion: number;
  research: string[];
  /** loads to send to the Moon, in this order, one flight each */
  moon: Load[];
  /** cash below which it asks investors for more; Infinity means as often as they allow */
  askBelow: number;
  /** true to pick offers at random instead of comparing them */
  careless?: boolean;
}

/** What the next flight is likely to cost, for saving up. */
export function nextFlightCost(rules: GameData, s: GameState, ships: number): number {
  const world = worldOf(rules, MARS);
  return ships * (world.ship.priceMillions + 25);
}

/** One month of running the company. "ships" is how many it means to send at the next window. */
export function runTheCompany(data: GameData, s: GameState, plan: CompanyPlan, ships: number, pick: (n: number) => number): void {
  const world = worldOf(data, MARS);
  const toWindow = nextWindow(world, s.month + 1) - s.month;
  const coming = Math.max(0, usualMonthlyNet(rulesFor(data, s, MARS), s)) * toWindow;
  const saving = Math.max(0, nextFlightCost(data, s, ships) - coming);
  const canSpend = (price: number) => s.cash - price >= plan.cushion + saving;

  if (s.cash < plan.askBelow) tryTo(data, s, { do: 'askInvestors' });

  // Pads pay for themselves in about a year, so they come first.
  if (s.pads.length < plan.pads && toWindow > 1 && canSpend(data.settings.pads.priceMillions)) tryTo(data, s, { do: 'buildPad' });
  if (!s.tech.current) {
    for (const id of plan.research) {
      const tech = data.technology.find(t => t.id === id);
      if (tech && !s.tech.done.includes(id) && canSpend(tech.priceMillions) && tryTo(data, s, { do: 'research', tech: id })) break;
    }
  }
  if (s.satellites.length < plan.satellites && freePads(s).length > 0 && canSpend(data.settings.satellites.priceMillions)) tryTo(data, s, { do: 'launchSatellites' });

  // The Moon, whenever two pads happen to be free.
  const load = plan.moon[s.colonies[MOON].flightsSent];
  if (load && toWindow > 1 && canSpend(flightPrice(data, worldOf(data, MOON), load))) tryTo(data, s, { do: 'launch', world: MOON, load });

  // Fill empty pads, but keep enough free for the ships at the next window.
  const offers = offersThisMonth(data, s);
  for (const pad of freePads(s)) {
    const tiedUp = s.pads.filter(p => p.job && p.job.endsMonth > s.month + toWindow).length;
    const mayBlock = s.pads.length - tiedUp > ships;
    let choices = offers.filter(o => (mayBlock || o.freeForWindow) && o.likelyPay > 0);
    if (choices.length === 0) continue;
    if (plan.careless) choices = [choices[pick(choices.length)]];
    const best = choices.reduce((a, b) => (b.likelyPay > a.likelyPay ? b : a));
    tryTo(data, s, { do: 'sign', pad: pad.id, contract: best.kind.id });
  }
}

/** The most ships it could send this month: pads, crews and money. */
export function shipsPossible(rules: GameData, s: GameState, cushion: number): number {
  const world = worldOf(rules, MARS);
  const byMoney = Math.floor((s.cash - cushion) / (world.ship.priceMillions + 12));
  return Math.max(0, Math.min(freePads(s).length, mostShips(world, s.colonies[MARS]), byMoney));
}

export interface LoadPlan {
  /** how much more the factories should make than people need: 1.2 means a fifth more */
  margin: number;
  /** the most people it wants on Mars */
  people: number;
  /** false to rely on supplies from Earth */
  factories: boolean;
  /** reads the warning about losing a ship, and packs extra supplies because of it */
  heedsWarnings?: boolean;
  /** keeps enough reactors for homes, air and water when dust covers the solar fields */
  stormReady?: boolean;
}

/** Fits as many people as possible with the factories and supplies they need. */
export function planLoad(rules: GameData, s: GameState, ships: number, budget: number, plan: LoadPlan): Load | null {
  if (ships < 1) return null;
  const world = worldOf(rules, MARS);
  const here = s.colonies[MARS].people;
  const fits = (load: Load) => loadTonnes(rules, load) <= ships * world.ship.carriesTonnes && flightPrice(rules, world, load) <= budget;
  const build = (people: number, margin: number): Load => {
    const wanted: Load = { settler: people };
    if (plan.factories) Object.assign(wanted, factoriesFor(rules, s, world, here + people, margin));
    for (const id of Object.keys(wanted)) if (!wanted[id]) delete wanted[id];
    const load = packEssentials(rules, s, world, wanted);
    if (plan.stormReady) load.reactor = Math.max(load.reactor ?? 0, stormReactors(rules, s, world, load, here + people));
    if (!load.reactor) delete load.reactor;
    return load;
  };
  const most = Math.max(0, Math.min(plan.people - here, Math.floor((ships * world.ship.carriesTonnes) / 3)));
  for (const margin of [plan.margin, 1, 0.5, 0]) {
    let low = -1;
    let high = most + 1;
    let best: Load | null = null;
    while (high - low > 1) {
      const middle = Math.floor((low + high) / 2);
      const load = build(middle, margin);
      if (fits(load)) [low, best] = [middle, load];
      else high = middle;
    }
    // Growing is worth more than a comfortable margin, but only once everyone is looked after.
    if (best && (low > 0 || most === 0 || margin === 0)) {
      if (plan.heedsWarnings) best = coverLosses(rules, s, world, best, l => loadTonnes(rules, l) <= ships * world.ship.carriesTonnes && flightPrice(rules, world, l) <= budget);
      return topUp(rules, s, world, best, fits);
    }
  }
  return null;
}

/** How many more reactors keep homes, air and water going in a dust storm. */
function stormReactors(rules: GameData, s: GameState, world: World, load: Load, people: number): number {
  const kind = (id: string) => rules.cargo.find(c => c.id === id)!;
  const { machines } = s.colonies[MARS];
  const count = (id: string) => machines.filter(m => m.cargo === id).length + (load[id] ?? 0);
  const life = kind('reactor').wearsOutAfterMonths ?? Infinity;
  const until = nextWindow(world, s.month + 1) + world.windows.everyMonths;
  const lasting = machines.filter(m => m.cargo === 'reactor' && m.arrived + life > until).length;
  const need = people + count('waterPlant') * kind('waterPlant').powerKw! + count('greenhouse') * kind('greenhouse').powerKw! * 0.5 - count('solarField') * kind('solarField').makes!.power * 0.2;
  return Math.max(0, Math.ceil(need / kind('reactor').makes!.power) - lasting);
}

/** If losing one ship would leave people short, packs more of what they would run out of, and fewer people if it must. */
function coverLosses(rules: GameData, s: GameState, world: World, load: Load, fits: (l: Load) => boolean): Load {
  const help = nextWindow(world, s.month + 1) + world.travelMonths;
  let best = load;
  for (let i = 0; i < 12; i++) {
    const { good } = checkLosses(rules, s, world, best, help);
    if (!good) return best;
    const id = rules.goods.find(g => g.id === good)!.packWith;
    const next = { ...best, [id]: (best[id] ?? 0) + (id === 'packedFood' ? 3 : 1) };
    while (!fits(next) && next.settler > 0) next.settler--;
    if (!fits(next)) return best;
    best = next;
  }
  return best;
}

/** Fills spare room with spare parts and food, which are cheap and always useful. */
function topUp(rules: GameData, s: GameState, world: World, load: Load, fits: (l: Load) => boolean): Load {
  const out = { ...load };
  const store = s.colonies[MARS].stores;
  for (const [id, good] of [['spareParts', 'parts'], ['packedFood', 'food']] as const) {
    const each = rules.cargo.find(c => c.id === id)!.brings![good];
    while ((store[good].earth + store[good].local + ((out[id] ?? 0) + 1) * each) <= world.stores[good] * 0.9) {
      const more = { ...out, [id]: (out[id] ?? 0) + 1 };
      if (!fits(more)) break;
      out[id] = more[id];
    }
  }
  return out;
}

/** The factories this many people need, less the ones already there. */
export function factoriesFor(rules: GameData, s: GameState, world: World, people: number, margin: number): Load {
  const allowed = new Set(cargoFor(rules, s, world).map(c => c.id));
  const kind = (id: string) => rules.cargo.find(c => c.id === id)!;
  const have = (id: string) => s.colonies[MARS].machines.filter(m => m.cargo === id).length;
  const need: Record<string, number> = {};
  const total = (id: string, amount: number, good: string) => {
    need[id] = allowed.has(id) ? Math.max(have(id), Math.ceil(amount / kind(id).makes![good] - 0.05)) : have(id);
  };
  total('greenhouse', people * margin, 'food');
  total('waterPlant', people * margin, 'air');
  const powerNeed = () => ['greenhouse', 'waterPlant', 'workshop'].reduce((kw, id) => kw + need[id] * (kind(id).powerKw ?? 0), people);
  need.workshop = have('workshop');
  total('solarField', powerNeed() * margin, 'power');
  // Every machine uses about 0.1 t of parts a month. Workshops may only cover part of that.
  const machines = need.greenhouse + need.waterPlant + need.workshop + need.solarField + have('reactor');
  const most = rules.goods.find(g => g.id === 'parts')!.localAtMostPercent / 100;
  total('workshop', margin > 0 ? machines * 0.1 * Math.max(1, margin) * most : 0, 'parts');
  total('solarField', powerNeed() * margin, 'power');
  // Nobody to run it means it stands idle.
  const load: Load = {};
  let hands = people;
  for (const id of ['waterPlant', 'greenhouse', 'solarField', 'workshop']) {
    hands -= have(id) * (kind(id).workers ?? 0);
  }
  for (const id of ['waterPlant', 'greenhouse', 'solarField', 'workshop']) {
    const extra = Math.min(need[id] - have(id), Math.max(0, Math.floor(hands / (kind(id).workers ?? 1))));
    load[id] = extra;
    hands -= extra * (kind(id).workers ?? 0);
  }
  return load;
}

export const windowIsOpen = (data: GameData, s: GameState) => windowOpen(worldOf(data, MARS), s.month);
export const windowNumber = (data: GameData, s: GameState) => {
  const { firstMonth, everyMonths } = worldOf(data, MARS).windows;
  return Math.floor((s.month - firstMonth) / everyMonths) + 1;
};
