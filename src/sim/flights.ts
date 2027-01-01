// Loading, launching and landing ships. Every ship is a rocket the player designed, with its own load.
import { monthName, nextWindow, windowOpen } from './calendar';
import { addToStore, landInStore } from './colony';
import { met, stillNeeds } from './conditions';
import { board, land, lose, whyNotBoard } from './crew';
import { changeConfidence } from './investors';
import { greatShip } from './projects';
import { rulesFor } from './rules';
import { happens } from './luck';
import { howMany } from './outposts';
import { crates, bedsIn } from './map';
import { shipsEmptied } from './market';
import { billFor, refuelWords, shipStats, takeMaterials, whyNotBuild } from './ports';
import { countFlight, designOf, rocketStats } from './rockets';
import { onOrIn, bodyName, cargoOf, goesTo, goodOf, isOpen, midSentence, townName, worldOf } from './data';
import { peopleToSpare, takePeople } from './freight';
import { cents, spend } from './money';
import { freePads, grounded, noPad } from './pads';
import { tell } from './news';
import { does, groupOf } from './newcomers';
import type { Cargo, Colony, Flight, GameData, GameState, Load, ShipPlan, World } from './types';

const sumOf = (load: Load, what: (id: string) => number) => Object.entries(load).reduce((t, [id, n]) => t + what(id) * n, 0);
export const loadTonnes = (data: GameData, load: Load) => cents(sumOf(load, id => cargoOf(data, id).tonnes));
export const loadPrice = (data: GameData, load: Load) => cents(sumOf(load, id => cargoOf(data, id).priceMillions));
export const peopleIn = (data: GameData, load: Load) => sumOf(load, id => (cargoOf(data, id).type === 'people' ? 1 : 0));
export const bedsPacked = (data: GameData, load: Load) => sumOf(load, id => cargoOf(data, id).beds ?? 0);

export const planPrice = (data: GameData, s: GameState, ships: ShipPlan[]): number => {
  const { rockets, cargo, freight } = billFor(data, s, ships);
  return cents(rockets + cargo + freight);
};

/** Everything that may be sent to a world now, in the order of the data file. */
export function cargoFor(data: GameData, s: GameState, world: World): Cargo[] {
  return data.cargo.filter(c => goesTo(c, world) && met(s, c.needs) && (!c.scouts || s.colonies[world.id].land.length > 0));
}

/** Beds for everyone: those standing, those still in crates or on the way, and those in this launch. */
export function bedsFor(data: GameData, s: GameState, world: World, ships: { load: Load }[]): { beds: number; people: number } {
  const c = s.colonies[world.id];
  const coming = s.flights.filter(f => f.world === world.id).flatMap(f => f.ships);
  let beds = bedsIn(data, c) + crates(c).reduce((n, m) => n + (cargoOf(data, m.cargo).beds ?? 0), 0);
  let people = c.people;
  for (const { load } of [...coming, ...ships]) {
    beds += bedsPacked(data, load);
    people += peopleIn(data, load);
  }
  return { beds, people };
}

/** What stops one ship from flying as it is loaded, or null. */
export function whyNotShip(data: GameData, s: GameState, world: World, plan: ShipPlan): string | null {
  const design = greatShip(data, s, plan.from)?.ship ?? designOf(s, plan.design);
  if (!design) return 'That rocket design no longer exists.';
  const stats = shipStats(data, s, world, plan);
  const { words } = data.settings.rocket;
  const missing = world.ship.mustHave.filter(x => !stats.can.includes(x));
  if (missing.length) return `${design.name} needs ${missing.map(x => words[x] ?? x).join(' and ')} to land ${onOrIn(world)}.`;
  const items = Object.entries(plan.load).filter(([, n]) => n !== 0);
  if (items.length === 0) return `${design.name} is empty.`;
  const allowed = cargoFor(data, s, world);
  for (const [id, n] of items) {
    const item = cargoOf(data, id);
    if (n < 0 || !Number.isInteger(n)) return `You cannot send ${n} of ${midSentence(data, item.plural)}.`;
    if (!allowed.includes(item)) {
      const need = stillNeeds(data, s, item.needs);
      return need ? `${item.plural} need ${need} first.` : `${item.plural} cannot go to ${townName(world)}.`;
    }
    if (item.big && !stats.can.includes('big')) return `${item.name}: too big for ${design.name}. It needs ${words.big}.`;
  }
  const people = peopleIn(data, plan.load);
  if (people > stats.seats) return `${design.name} has ${stats.seats} seats, and ${people} people are on board.`;
  const tonnes = loadTonnes(data, plan.load);
  if (tonnes > stats.carries) return `${design.name} carries ${stats.carries} t, and this is ${tonnes} t.`;
  return null;
}

/** Whether ships of the company have left for this town this month. Lorries and settlers with a ship of their own do not count. */
export const sentThisMonth = (s: GameState, worldId: string): boolean => s.flights.some(f => f.world === worldId && !f.road && !f.group && !f.freighter && f.launched === s.month);

export function whyNotLaunch(files: GameData, s: GameState, worldId: string, ships: ShipPlan[]): string | null {
  const data = rulesFor(files, s, worldId);
  const world = worldOf(data, worldId);
  if (!isOpen(world)) return `${world.name} needs ${stillNeeds(data, s, world.opens!) ?? 'time'} first.`;
  if (!windowOpen(world, s.month)) return `The ${bodyName(data, world)} window is closed. It opens in ${monthName(data, nextWindow(world, s.month))}.`;
  if (s.hold?.world === worldId) return `You are holding every ship back until ${monthName(data, s.hold.ends)}.`;
  if (world.windows.everyMonths > 1 && sentThisMonth(s, worldId)) return 'This month’s ships have already left.';
  if (ships.length === 0) return 'Add a ship first.';
  for (const ship of ships) {
    const problem = whyNotShip(data, s, world, ship);
    if (problem) return problem;
  }
  for (const c of data.cargo) if (c.atMost !== undefined && ships.some(x => x.load[c.id]) && howMany(s, world, c.id, ships.map(x => x.load)) > c.atMost) return `${c.name}: ${c.atMost === 1 ? 'one is enough' : `you can have ${c.atMost}`}.`;
  const named = ships.flatMap(x => x.crew ?? []);
  if (new Set(named).size !== named.length) return 'Nobody can fly on two ships.';
  if (world.peopleFrom) {
    const home = worldOf(data, world.peopleFrom).name;
    if (named.length > 0) return `People for ${world.name} come from ${home}, so nobody can fly there from Earth.`;
    const going = ships.reduce((n, x) => n + peopleIn(data, x.load), 0);
    const spare = going > 0 ? peopleToSpare(files, s, world.peopleFrom) : 0;
    if (going > spare) return `People for ${world.name} come from ${home}, and ${spare === 0 ? 'nobody' : `only ${spare}`} can leave now. ${data.settings.towns.stay} must stay in every town.`;
  }
  for (const ship of ships) {
    const problem = whyNotBoard(data, s, ship.crew ?? [], peopleIn(data, ship.load));
    if (problem) return problem;
  }
  const cannotBuild = whyNotBuild(files, s, world, ships);
  if (cannotBuild) return cannotBuild;
  const dry = refuelWords(data, s, world, ships.length);
  if (dry) return dry;
  const pads = freePads(s).length;
  const fromEarth = ships.filter(x => !x.from).length;
  if (fromEarth > pads) return pads === 0 ? `${noPad(data, s)}${grounded(s) ? ' Ships from other worlds still can.' : ''}` : `You have ${pads} free launch ${pads === 1 ? 'pad' : 'pads'}, and this is ${fromEarth} ships.`;
  const { beds, people } = bedsFor(data, s, world, ships);
  if (people > beds) return `${people} people would share ${beds} beds. Send more homes, or fewer people.`;
  const price = planPrice(data, s, ships);
  if (s.cash < price) return `This costs $${Math.round(price)}M. You have $${Math.floor(Math.max(0, s.cash))}M.`;
  return null;
}

export function launch(files: GameData, s: GameState, worldId: string, ships: ShipPlan[]): void {
  const data = rulesFor(files, s, worldId);
  const world = worldOf(data, worldId);
  const c = s.colonies[worldId];
  const pads = freePads(s);
  const bill = billFor(data, s, ships);
  spend(s, `Rockets to ${bodyName(data, world)}`, cents(bill.rockets + bill.freight), world.spendingIs);
  spend(s, `Cargo for ${bodyName(data, world)}`, cents(bill.cargo), world.spendingIs);
  for (const [from, uses] of Object.entries(bill.uses)) takeMaterials(s.colonies[from], uses);
  if (world.refuels) takeMaterials(s.colonies[world.refuels.world], { [world.refuels.of]: world.refuels.tonnes * ships.length });
  c.flightsSent += 1;
  // People who live on another world leave it now, and meet the ships on their way.
  if (world.peopleFrom) takePeople(files, s, world.peopleFrom, ships.reduce((n, x) => n + peopleIn(data, x.load), 0));
  const leaving = ships.map(({ design, load, crew = [], from }) => {
    const own = greatShip(files, s, from)?.ship;
    const { name, paint, build } = own ?? designOf(s, design)!;
    if (!from) pads.shift()!.job = { kind: 'launch', what: `${name} to ${townName(world)}`, rocket: { name, paint, build }, signed: s.month, endsMonth: s.month + 1 };
    return { name, paint, build, ...(from ? { from } : {}), crew: crew.slice(), load: { ...load }, risk: own ? 0 : rocketStats(data, s, build).landRisk };
  });
  for (const ship of leaving) {
    if (!greatShip(files, s, ship.from)) countFlight(data, s, ship.build);
    board(s, ship.crew);
  }
  s.flights.push({ id: `${worldId}/flight${c.flightsSent}`, world: worldId, launched: s.month, lands: s.month + world.travelMonths, ships: leaving });
  tell(s, 'good', `${ships.length === 1 ? `${leaving[0].name} has` : `${ships.length} ships have`} left for ${townName(world)}`, `Landing in ${monthName(data, s.month + world.travelMonths)}.`, false);
}

/** Puts one ship's cargo on the ground. Buildings stay in their crates. Returns what did not fit in the stores. */
export function unload(data: GameData, world: World, c: Colony, load: Load, month: number): Record<string, number> {
  const wasted: Record<string, number> = {};
  const store = (good: string, amount: number) => {
    const extra = landInStore(c.stores[good], world.stores[good] ?? 0, amount);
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
      for (let i = 0; i < n; i++) addCrate(world, c, id, month);
    }
  }
  return wasted;
}

export function addCrate(world: World, c: Colony, cargo: string, month: number): void {
  c.arrivals[cargo] = (c.arrivals[cargo] ?? 0) + 1;
  c.machines.push({ id: `${world.id}/${cargo}/${c.arrivals[cargo]}`, cargo, arrived: month, spot: null, perks: '', outUntil: 0, hitBy: null, repair: null });
}

export const shipName = (flight: Flight, i: number) => `${flight.id}/ship${i + 1}`;

/** The first ship ever sent to a world always lands, if the data says so. */
export const alwaysLands = (world: World, flightId: string, i: number) => world.ship.firstShipAlwaysLands && (i === 0 || !!world.ship.withAllOthers) && flightId === `${world.id}/flight1`;

/** Whether a ship does not arrive. Nobody may ask before the month in which it lands. */
export const neverArrives = (world: World, luck: string, flight: Flight, i: number) => !alwaysLands(world, flight.id, i) && happens(flight.ships[i].risk, luck, 'shipLost', flight.lands, shipName(flight, i));

export function landFlights(files: GameData, s: GameState): void {
  for (const flight of s.flights.filter(f => f.lands === s.month)) {
    const data = rulesFor(files, s, flight.world);
    const world = worldOf(data, flight.world);
    const c = s.colonies[world.id];
    const before = c.people;
    const cratesBefore = crates(c).length;
    const wasted: Record<string, number> = {};
    const lost: string[] = [];
    let killed = 0;
    flight.ships.forEach((ship, i) => {
      if (neverArrives(world, s.luck, flight, i)) {
        lost.push(ship.name);
        killed += peopleIn(data, ship.load);
        lose(data, s, ship.crew ?? [], `${ship.name} was lost on the way to ${townName(world)}.`);
        return;
      }
      if (!flight.road && !flight.freighter) c.parked = { build: ship.build, paint: ship.paint, landed: s.month };
      land(data, s, ship.crew ?? [], world.id);
      for (const [good, n] of Object.entries(unload(data, world, c, ship.load, s.month))) wasted[good] = (wasted[good] ?? 0) + n;
    });
    c.deaths += killed;
    const landed = flight.ships.length - lost.length;
    if (!flight.road && !flight.freighter) shipsEmptied(data, s, world, landed);
    if (lost.length > 0) {
      s.tally.rocketsLost += lost.length;
      changeConfidence(s, -lost.length * data.investors.bad.shipLost, `${lost.length === 1 ? 'A ship' : `${lost.length} ships`} lost at ${townName(world)}`);
      const who = killed === 0 ? 'Nobody was on board.' : `${killed} ${killed === 1 ? 'person' : 'people'} died.`;
      tell(s, 'bad', `${lost.length === 1 ? `${lost[0]} was` : `${lost.length} ships were`} lost landing ${onOrIn(world)}`, `${who} ${landed === 0 ? 'Nothing arrived.' : `The other ${landed === 1 ? 'ship' : `${landed} ships`} landed safely.`}`, true);
    }
    if (landed > 0) {
      const arrived = c.people - before;
      const boxes = crates(c).length - cratesBefore;
      const first = before === 0 && arrived > 0 && c.deaths === killed;
      const unpack = boxes > 0 && !s.mayors[world.id] ? ` Unpack ${boxes === 1 ? 'the crate' : `the ${boxes} crates`} and choose where to build.` : '';
      tell(
        s,
        'good',
        flight.road ? (first ? `${townName(world)} has its first ${arrived} people` : `Lorries have arrived ${onOrIn(world)}`) : first ? `Touchdown. ${arrived} people are living ${onOrIn(world)}` : flight.group ? `${does(groupOf(files, flight.group), 'has', 'have')} landed ${onOrIn(world)}` : `${landed === 1 ? 'A ship has' : `${landed} ships have`} landed ${onOrIn(world)}`,
        first ? `${world.peopleFrom ? `They came from ${worldOf(data, world.peopleFrom).name}, and it looks after them.` : 'For now everything they need came from Earth.'}${unpack}` : `${arrived > 0 ? `${arrived} people arrived. ` : ''}${!world.peopleLiveHere ? '' : c.people > 0 ? `${c.people} people live there now.` : 'Nobody lives there yet.'}${unpack}`.trim(),
        first || unpack !== '',
      );
    }
    for (const [good, n] of Object.entries(wasted)) {
      if (n >= 1) tell(s, 'bad', `Not enough room for ${goodOf(data, good).name.toLowerCase()}`, `The store ${onOrIn(world)} is full. ${Math.round(n)} ${goodOf(data, good).unit} went to waste.`, false);
    }
  }
  s.flights = s.flights.filter(f => f.lands > s.month);
}

/** The earliest month that a ship not yet launched could land. */
export function nextPossibleLanding(world: World, s: GameState): number {
  const gone = sentThisMonth(s, world.id);
  return nextWindow(world, Math.max(grounded(s) ?? 0, gone ? s.month + 1 : s.month)) + world.travelMonths;
}
