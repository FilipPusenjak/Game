// Which moments fill the screen: a ship that leaves, a ship that lands, an explorer that reaches a new world.
import { bodyOf, cargoOf, crisisOf, does, groupOf, harmWords, monthName, neverArrives, onOrIn, peopleIn, placeOf, specialOf, townName, worldOf, type Flight, type GameState, type Ship } from '../../sim';
import { data } from '../data';
import { THEIR_PAINT, THEIR_ROCKET } from './Vane';

export interface ShowShip {
  name: string;
  build: Record<string, string>;
  paint: number;
  lost: boolean;
  /** true for a robot ship that leaves from a dock */
  explorer?: boolean;
  /** the cabins of a passenger liner, if it is one */
  liner?: string;
}

export type Show = { key: string; title: string; words: string } & (
  | { kind: 'launch'; from: string; /** a place on the map of the solar system, or null for the stars */ to: string | null; ships: ShowShip[] }
  | { kind: 'landing'; at: string; ships: ShowShip[]; /** buildings that stand there already */ town: string[]; people: number; first: boolean; /** it is the other company that lands */ theirs?: boolean }
  | { kind: 'arrival'; to: string }
  | { kind: 'crisis'; art: string }
  /** the night when the jars begin to glow */
  | { kind: 'glow' }
  /** Earth hangs up, the line goes dead, or every telephone rings */
  | { kind: 'silence'; art: 'begins' | 'dead' | 'calls'; worlds: string[] }
);

const EARTH = data.solarSystem.places.find(p => !p.world && !p.trip)!.id;
/** The picture of a world on the map of the solar system. */
export const pictureOf = (body: string) => data.solarSystem.places.find(p => p.world === body)?.id ?? EARTH;

const drawn = (x: Ship, lost = false): ShowShip => ({ name: x.name, build: x.build, paint: x.paint, lost });
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const aboard = (f: Flight) => f.ships.reduce((n, x) => n + peopleIn(data, x.load), 0);
const boxes = (ships: Ship[]) => ships.reduce((n, x) => n + Object.entries(x.load).reduce((m, [id, k]) => m + (cargoOf(data, id).type === 'machine' ? k : 0), 0), 0);
const sentence = (...parts: string[]) => {
  const text = parts.filter(Boolean).join(' and ');
  return text && `${text}.`;
};

/** What to show for the change from one moment to the next, or null. "running" is true while the clock goes on by itself. */
export function showFor(a: GameState, b: GameState, wish: 'big' | 'first' | 'never', running: boolean): Show | null {
  if (wish === 'never' || running || a === b || a.luck !== b.luck || a.level !== b.level) return null;
  if (b.month === a.month) return leaving(a, b, wish);
  return b.month === a.month + 1 ? arriving(a, b, wish) : null;
}

/** Ships to a world with rare windows are always worth a look. The road to the Moon is open every month, so only the first one is. */
const rare = (world: string) => worldOf(data, world).windows.everyMonths > 1;

/** The three great moments of the long silence. */
function silence(a: GameState, b: GameState): Show | null {
  const now = b.silence;
  if (now && !a.silence) return { kind: 'silence', art: 'begins', worlds: now.worlds, key: `${b.luck}.${b.month}.quiet`, title: 'Earth hangs up', words: `Nobody calls and nobody answers until ${monthName(data, now.ends)}.` };
  if (now?.dead && !a.silence?.dead) return { kind: 'silence', art: 'dead', worlds: now.worlds, key: `${b.luck}.${b.month}.dead`, title: 'The line is dead', words: 'It was only a test. Now nobody knows what it is.' };
  const over = b.silences[b.silences.length - 1];
  if (b.silences.length > a.silences.length && !over.called) return { kind: 'silence', art: 'calls', worlds: over.worlds, key: `${b.luck}.${b.month}.calls`, title: 'The telephone rings', words: 'All of them. On every world. At the same time.' };
  return null;
}

function leaving(a: GameState, b: GameState, wish: 'big' | 'first'): Show | null {
  const quiet = silence(a, b);
  if (quiet) return quiet;
  if (b.voyages.length > a.voyages.length) {
    const v = b.voyages[b.voyages.length - 1];
    return {
      kind: 'launch', key: `${b.luck}.${b.month}.${v.ship}`, from: bodyOf(worldOf(data, v.from)), to: v.to, ships: [{ name: '', build: {}, paint: 0, lost: false, explorer: true }],
      title: `An explorer leaves for ${placeOf(data, v.to)!.name}`,
      words: `${v.people > 0 ? `${count(v.people, 'person', 'people')} on board. ` : ''}It arrives in ${monthName(data, v.arrives)}.`,
    };
  }
  const f = b.flights[b.flights.length - 1];
  if (b.flights.length <= a.flights.length || f.road) return null;
  const world = worldOf(data, f.world);
  const body = bodyOf(world);
  const before = (x: Flight) => !x.road && bodyOf(worldOf(data, x.world)) === body;
  const first = !a.flights.some(before) && !data.worlds.some(w => bodyOf(w) === body && a.colonies[w.id]?.flightsSent > 0);
  // One show for each window, however many towns get a ship.
  if (!first && (wish === 'first' || !rare(f.world) || a.flights.some(x => before(x) && x.launched === b.month))) return null;
  const from = f.ships.find(x => x.from && data.worlds.some(w => w.id === x.from))?.from;
  const same = f.ships.filter(x => (from ? x.from === from : !x.from || !data.worlds.some(w => w.id === x.from)));
  const people = aboard(f);
  return {
    kind: 'launch', key: `${b.luck}.${f.id}`, from: from ? bodyOf(worldOf(data, from)) : 'earth', to: pictureOf(body), ships: (same.length > 0 ? same : f.ships).slice(0, 3).map(x => drawn(x)),
    title: `${f.ships.length === 1 ? `${f.ships[0].name} is` : `${f.ships.length} ships are`} on the way to ${townName(world)}`,
    words: `${sentence(people > 0 ? count(people, 'person', 'people') : '', boxes(f.ships) > 0 ? count(boxes(f.ships), 'crate', 'crates') : '')} Landing in ${monthName(data, f.lands)}.`.trim(),
  };
}

function arriving(a: GameState, b: GameState, wish: 'big' | 'first'): Show | null {
  const quiet = silence(a, b);
  if (quiet) return quiet;
  if (b.crisis?.ends && a.crisis?.ends === null) {
    const kind = crisisOf(data, b.crisis.id);
    const [worst] = harmWords(b.crisis.harm!, !!kind.grounds);
    return { kind: 'crisis', key: `${b.luck}.${b.month}.${kind.id}`, art: kind.art, title: kind.name, words: `You were ${b.crisis.ready}% ready${worst ? `: ${worst}` : ''}.` };
  }
  // The third step of the story is the one that changes everything.
  if (b.card && b.card.id !== a.card?.id && data.worlds.some(w => w.sea?.story[2]?.card === b.card!.id)) return { kind: 'glow', key: `${b.luck}.${b.month}.glow`, title: 'Somebody turned off the light', words: 'The jars did not go dark.' };
  const there = Object.keys(b.reached).find(p => a.reached[p] === undefined);
  if (there) return { kind: 'arrival', key: `${b.luck}.${b.month}.${there}`, to: there, title: placeOf(data, there)!.name, words: b.rival.places.includes(there) && a.rival.places.includes(there) ? `${data.rival.short} was here before you. The view is just as good.` : 'Your explorer is the first to see it.' };
  // The other company lands somewhere before you do.
  const theirs = data.rival.races.find(r => r.lands && b.rival.over[r.id]?.first === 'they' && b.rival.over[r.id].month === b.month);
  if (theirs) {
    return {
      kind: 'landing', key: `${b.luck}.${b.month}.${theirs.id}`, at: bodyOf(worldOf(data, theirs.window!)), ships: [{ name: data.rival.name, build: THEIR_ROCKET, paint: THEIR_PAINT, lost: false }], town: [], people: 5, first: true, theirs: true,
      title: `${data.rival.short} was first`, words: `${theirs.name}. The flag is violet.`,
    };
  }
  const help = a.pads.find(p => p.job?.kind === 'special' && p.job.endsMonth === b.month)?.job;
  if (help?.kind === 'special' && wish === 'big') {
    const kind = specialOf(data, help.special);
    const lost = b.news.some(n => n.month === b.month && n.title === `${help.rocket.name} was lost`);
    return {
      kind: 'launch', key: `${b.luck}.${b.month}.${kind.id}`, from: 'earth', to: data.solarSystem.places.some(p => p.id === kind.to) ? kind.to : null, ships: [{ ...help.rocket, lost }],
      title: kind.name, words: lost ? `${help.rocket.name} never gets there.` : `${help.rocket.name} is on its way.`,
    };
  }
  // The first trip of a new liner.
  const maiden = b.tours.liners.find(l => l.ready === b.month);
  if (maiden) {
    const far = maiden.stops[maiden.stops.length - 1];
    return {
      kind: 'launch', key: `${b.luck}.${b.month}.liner${maiden.id}`, from: 'earth', to: pictureOf(bodyOf(worldOf(data, far))), ships: [{ name: maiden.name, build: {}, paint: 0, lost: false, liner: maiden.cabin }],
      title: `${maiden.name} leaves for the first time`, words: `It stops at ${maiden.stops.map(id => townName(worldOf(data, id))).join(', then at ')}.`,
    };
  }
  const settlers = b.flights.find(f => f.group && f.launched === b.month);
  if (settlers && wish === 'big') {
    const g = groupOf(data, settlers.group!);
    return {
      kind: 'launch', key: `${b.luck}.${settlers.id}`, from: 'earth', to: pictureOf(bodyOf(worldOf(data, settlers.world))), ships: settlers.ships.map(x => drawn(x)),
      title: does(g, 'leaves Earth', 'leave Earth'), words: `${count(aboard(settlers), 'person', 'people')} on board. Landing in ${monthName(data, settlers.lands)}.`,
    };
  }
  const landing = a.flights.filter(f => f.lands === b.month && !f.road).map(f => {
    const world = worldOf(data, f.world);
    const ships = f.ships.map((x, i) => drawn(x, neverArrives(world, b.luck, f, i)));
    const first = data.worlds.every(w => bodyOf(w) !== bodyOf(world) || (a.colonies[w.id]?.parked ?? null) === null);
    return { f, world, ships, lost: ships.filter(x => x.lost), first, mine: !b.mayors[world.id] || !!f.group };
  }).filter(x => x.first || x.lost.length > 0 || (wish === 'big' && x.mine && rare(x.world.id)));
  // The first ship ever, then a ship that is lost, then the rest.
  const it = landing.find(x => x.first) ?? landing.find(x => x.lost.length > 0) ?? landing[0];
  if (!it) return null;
  const { f, world, ships, lost, first } = it;
  const safe = f.ships.filter((_, i) => !ships[i].lost);
  const people = safe.reduce((n, x) => n + peopleIn(data, x.load), 0);
  const died = aboard(f) - people;
  const c = b.colonies[world.id];
  // A lost ship is never left out of the picture.
  const seen = [...ships].sort((x, y) => Number(y.lost) - Number(x.lost)).slice(0, 3);
  return {
    kind: 'landing', key: `${b.luck}.${f.id}.down`, at: bodyOf(world), ships: ships.filter(x => seen.includes(x)), people, first: first && safe.length > 0,
    town: [...new Set(c.machines.filter(m => m.spot !== null).map(m => m.cargo))].slice(0, 8),
    title: f.group ? does(groupOf(data, f.group), 'has landed', 'have landed') : lost.length > 0 ? `${lost.length === 1 ? `${lost[0].name} is` : `${lost.length} ships are`} lost` : first && people > 0 ? `The first people ${onOrIn(world)}` : `${ships.length === 1 ? `${ships[0].name} has` : `${ships.length} ships have`} landed ${onOrIn(world)}`,
    words: lost.length > 0
      ? `${died > 0 ? `${count(died, 'person', 'people')} died.` : 'Nobody was on board.'}${safe.length > 0 ? ` The other ${safe.length === 1 ? 'ship' : `${safe.length} ships`} landed safely.` : ''}`
      : sentence(people > 0 ? count(people, 'person', 'people') : '', boxes(safe) > 0 ? count(boxes(safe), 'crate', 'crates') : ''),
  };
}
