// Loading, launching and landing ships. Works the same way for every world.
import { monthName, nextWindow, windowOpen } from './calendar';
import { addToStore } from './colony';
import { freePads } from './company';
import { met, stillNeeds } from './conditions';
import { changeConfidence } from './investors';
import { rulesFor } from './rules';
import { happens } from './luck';
import { cargoOf, goodOf, midSentence, worldOf } from './data';
import { cents, moveMoney } from './money';
import { tell } from './news';
import type { Cargo, Colony, Flight, GameData, GameState, Load, World } from './types';

export const loadTonnes = (data: GameData, load: Load) => Object.entries(load).reduce((t, [id, n]) => t + cargoOf(data, id).tonnes * n, 0);
export const loadPrice = (data: GameData, load: Load) => cents(Object.entries(load).reduce((t, [id, n]) => t + cargoOf(data, id).priceMillions * n, 0));
export const peopleIn = (data: GameData, load: Load) => Object.entries(load).reduce((t, [id, n]) => t + (cargoOf(data, id).type === 'people' ? n : 0), 0);
export const shipsNeeded = (data: GameData, world: World, load: Load) => Math.max(1, Math.ceil(loadTonnes(data, load) / world.ship.carriesTonnes));
export const flightPrice = (data: GameData, world: World, load: Load) => cents(shipsNeeded(data, world, load) * world.ship.priceMillions + loadPrice(data, load));

/** The most ships that may go in one flight, whatever the pads and money allow. */
export function mostShips(world: World, c: Colony): number {
  const { mostShipsFirstFlight, moreShipsEachFlight } = world.ship;
  if (mostShipsFirstFlight === undefined || moreShipsEachFlight === undefined) return Infinity;
  return Math.max(mostShipsFirstFlight, c.biggestFlight + (c.biggestFlight > 0 ? moreShipsEachFlight : 0));
}

/** Everything that may be sent to a world now, in the order of the data file. */
export function cargoFor(data: GameData, s: GameState, world: World): Cargo[] {
  return data.cargo.filter(c => (c.onlyTo.length === 0 || c.onlyTo.includes(world.id)) && met(s, c.needs));
}

export function whyNotLaunch(files: GameData, s: GameState, worldId: string, load: Load): string | null {
  const data = rulesFor(files, s, worldId);
  const world = worldOf(data, worldId);
  const c = s.colonies[worldId];
  if (!windowOpen(world, s.month)) return `The ${world.name} window is closed. It opens in ${monthName(data, nextWindow(world, s.month))}.`;
  if (s.hold?.world === worldId) return `You are holding every ship back until ${monthName(data, s.hold.ends)}.`;
  if (s.flights.some(f => f.world === worldId && f.launched === s.month)) return 'This month’s ships have already left.';
  const items = Object.entries(load).filter(([, n]) => n !== 0);
  if (items.length === 0) return 'The ships are empty.';
  const allowed = cargoFor(data, s, world);
  for (const [id, n] of items) {
    const item = cargoOf(data, id);
    if (n < 0 || !Number.isInteger(n)) return `You cannot send ${n} of ${midSentence(data, item.plural)}.`;
    if (!allowed.includes(item)) {
      const missing = stillNeeds(data, s, item.needs);
      return missing ? `${item.plural} need ${missing} first.` : `${item.plural} cannot go to ${world.name}.`;
    }
  }
  for (const [id, n] of items) {
    const { atMost, name, plural } = cargoOf(data, id);
    if (atMost === undefined) continue;
    const already = c.machines.filter(m => m.cargo === id).length + s.flights.reduce((t, f) => t + (f.world === worldId ? f.ships.reduce((x, l) => x + (l[id] ?? 0), 0) : 0), 0);
    if (already + n > atMost) return atMost === 1 ? `You can only have one ${name}.` : `You can have at most ${atMost} ${midSentence(data, plural)}.`;
  }
  const ships = shipsNeeded(data, world, load);
  const most = mostShips(world, c);
  if (ships > most) return `This needs ${ships} ships. Your crews can handle ${most} this time.`;
  const pads = freePads(s).length;
  if (ships > pads) return `This needs ${ships} free launch pad${ships === 1 ? '' : 's'}. You have ${pads}.`;
  const price = flightPrice(data, world, load);
  if (s.cash < price) return `This costs $${price}M. You have $${Math.floor(Math.max(0, s.cash))}M.`;
  return null;
}

/** Shares the cargo out: heaviest things first, always onto the lightest ship. */
export function dealToShips(data: GameData, load: Load, ships: number): Load[] {
  const holds = Array.from({ length: ships }, () => ({ tonnes: 0, load: {} as Load }));
  const rank = (c: Cargo) => (c.type === 'machine' ? 0 : c.type === 'people' ? 1 : 2);
  const items = Object.entries(load)
    .filter(([, n]) => n > 0)
    .map(([id, n]) => ({ item: cargoOf(data, id), n }))
    .sort((a, b) => rank(a.item) - rank(b.item) || b.item.tonnes - a.item.tonnes || (a.item.id < b.item.id ? -1 : 1));
  for (const { item, n } of items) {
    for (let i = 0; i < n; i++) {
      let lightest = holds[0];
      for (const h of holds) if (h.tonnes < lightest.tonnes) lightest = h;
      lightest.tonnes += item.tonnes;
      lightest.load[item.id] = (lightest.load[item.id] ?? 0) + 1;
    }
  }
  return holds.map(h => h.load);
}

export function launch(files: GameData, s: GameState, worldId: string, load: Load): void {
  const data = rulesFor(files, s, worldId);
  const world = worldOf(data, worldId);
  const ships = shipsNeeded(data, world, load);
  moveMoney(s, `Ships to ${world.name}`, -cents(ships * world.ship.priceMillions), world.spendingIs);
  moveMoney(s, `Cargo for ${world.name}`, -loadPrice(data, load), world.spendingIs);
  freePads(s).slice(0, ships).forEach(pad => {
    pad.job = { kind: 'launch', what: `Ship to ${world.name}`, endsMonth: s.month + 1 };
  });
  const c = s.colonies[worldId];
  c.flightsSent += 1;
  c.biggestFlight = Math.max(c.biggestFlight, ships);
  s.flights.push({ id: `${worldId}/flight${c.flightsSent}`, world: worldId, launched: s.month, lands: s.month + world.travelMonths, ships: dealToShips(data, load, ships) });
  tell(s, 'good', `${ships === 1 ? 'A ship has' : `${ships} ships have`} left for ${world.name}`, `Landing in ${monthName(data, s.month + world.travelMonths)}.`, false);
}

/** Puts one ship's cargo on the ground. Returns what did not fit in the stores. */
export function unload(data: GameData, world: World, c: Colony, load: Load, month: number): Record<string, number> {
  const wasted: Record<string, number> = {};
  const store = (good: string, amount: number) => {
    const extra = addToStore(c.stores[good], world.stores[good] ?? 0, 'earth', amount);
    if (extra > 0) wasted[good] = (wasted[good] ?? 0) + extra;
  };
  for (const [id, n] of Object.entries(load)) {
    const item = cargoOf(data, id);
    if (item.type === 'people') {
      c.people += n;
      // What people bring with them is a bonus, so nobody minds if it does not all fit.
      for (const [good, amount] of Object.entries(world.eachPersonBrings)) addToStore(c.stores[good], world.stores[good] ?? 0, 'earth', amount * n);
    } else if (item.type === 'supplies') {
      for (const [good, amount] of Object.entries(item.brings ?? {})) store(good, amount * n);
    } else {
      for (let i = 0; i < n; i++) {
        c.arrivals[id] = (c.arrivals[id] ?? 0) + 1;
        c.machines.push({ id: `${world.id}/${id}/${c.arrivals[id]}`, cargo: id, arrived: month, repair: null });
      }
    }
  }
  return wasted;
}

export const shipName = (flight: Flight, i: number) => `${flight.id}/ship${i + 1}`;

/** The first ship ever sent to a world with settlers always lands, if the data says so. */
export const alwaysLands = (world: World, flight: Flight, i: number) => world.ship.firstShipAlwaysLands && i === 0 && flight.id === firstFlight(world.id);
const firstFlight = (worldId: string) => `${worldId}/flight1`;

export function landFlights(files: GameData, s: GameState): void {
  for (const flight of s.flights.filter(f => f.lands === s.month)) {
    const data = rulesFor(files, s, flight.world);
    const world = worldOf(data, flight.world);
    const c = s.colonies[world.id];
    const before = c.people;
    const wasted: Record<string, number> = {};
    let lost = 0;
    let killed = 0;
    flight.ships.forEach((ship, i) => {
      if (!alwaysLands(world, flight, i) && happens(world.ship.lostPercent, s.luck, 'shipLost', s.month, shipName(flight, i))) {
        lost += 1;
        killed += peopleIn(data, ship);
        return;
      }
      for (const [good, n] of Object.entries(unload(data, world, c, ship, s.month))) wasted[good] = (wasted[good] ?? 0) + n;
    });
    c.deaths += killed;
    const landed = flight.ships.length - lost;
    if (lost > 0) {
      changeConfidence(s, -lost * data.investors.bad.shipLost, `${lost === 1 ? 'A ship' : `${lost} ships`} lost at ${world.name}`);
      const who = killed === 0 ? 'Nobody was on board.' : `${killed} ${killed === 1 ? 'person' : 'people'} died.`;
      tell(s, 'bad', `${lost === 1 ? 'A ship was' : `${lost} ships were`} lost landing on ${world.name}`, `${who} ${landed === 0 ? 'Nothing arrived.' : `The other ${landed === 1 ? 'ship' : `${landed} ships`} landed safely.`}`, true);
    }
    if (landed > 0) {
      const arrived = c.people - before;
      const first = before === 0 && arrived > 0 && c.deaths === killed;
      tell(
        s,
        'good',
        first ? `Touchdown. ${arrived} people are living on ${world.name}` : `${landed === 1 ? 'A ship has' : `${landed} ships have`} landed on ${world.name}`,
        first
          ? 'For now everything they need came from Earth. Watch how long each supply lasts.'
          : !world.peopleLiveHere
            ? `It brought ${cargoList(data, flight.ships)}.`
            : `${arrived > 0 ? `${arrived} people arrived. ` : ''}${c.people} people live there now.`,
        true,
      );
    }
    for (const [good, n] of Object.entries(wasted)) {
      if (n >= 1) tell(s, 'bad', `Not enough room for ${goodOf(data, good).name.toLowerCase()}`, `The store on ${world.name} is full. ${Math.round(n)} ${goodOf(data, good).unit} went to waste.`, false);
    }
  }
  s.flights = s.flights.filter(f => f.lands > s.month);
}

const cargoList = (data: GameData, ships: Load[]) =>
  data.cargo
    .map(c => ({ c, n: ships.reduce((t, l) => t + (l[c.id] ?? 0), 0) }))
    .filter(x => x.n > 0)
    .map(({ c, n }) => `${n} ${midSentence(data, n === 1 ? c.name : c.plural)}`)
    .join(', ');

/** The earliest month that a ship not yet launched could land. */
export function nextPossibleLanding(world: World, s: GameState): number {
  const gone = s.flights.some(f => f.world === world.id && f.launched === s.month);
  return nextWindow(world, gone ? s.month + 1 : s.month) + world.travelMonths;
}
