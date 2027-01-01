// Teams that explore the land around a town. What the land looks like is drawn from the luck
// number when a game starts. What can be found is in exploring.json.
import { cargoOf, midSentence, worldOf } from './data';
import { carry } from './choices';
import { changeConfidence } from './investors';
import { happens, roll } from './luck';
import { beside, drawMap } from './map';
import { tell } from './news';
import { rulesFor } from './rules';
import { learn } from './science';
import type { Colony, Find, GameData, GameState, Land, Machine, Trip, World } from './types';

export const findOf = (data: GameData, id: string): Find => data.exploring.finds.find(f => f.id === id)!;
export const landformOf = (data: GameData, id: string) => data.exploring.landforms.find(f => f.id === id)!;

/** The land around a town as if it were a world of its own, so the same rules can draw it. */
function landAround(data: GameData, world: World): World | null {
  const land = data.exploring.lands.find(l => l.world === world.id);
  return land ? { ...world, id: `around ${world.id}`, map: { wide: land.wide, deep: land.deep, ...(land.ground ? { ground: land.ground } : {}) } } : null;
}
export const landMap = (data: GameData, worldId: string) => landAround(data, worldOf(data, worldId))!.map;
/** The town stands in the middle. */
export const townSpot = ({ wide, deep }: { wide: number; deep: number }) => Math.floor(deep / 2) * wide + Math.floor(wide / 2);

/** How many squares it is from one place to another. */
export function stepsBetween(data: GameData, worldId: string, a: number, b: number): number {
  const { wide } = landMap(data, worldId);
  return Math.abs((a % wide) - (b % wide)) + Math.abs(Math.floor(a / wide) - Math.floor(b / wide));
}
/** How many squares it is from the town. */
export const stepsTo = (data: GameData, worldId: string, spot: number): number => stepsBetween(data, worldId, spot, townSpot(landMap(data, worldId)));

export function drawLand(data: GameData, world: World, luck: string): Land[] {
  const around = landAround(data, world);
  if (!around) return [];
  const home = townSpot(around.map);
  const forms = data.exploring.landforms;
  const land: Land[] = drawMap({ ...data, terrain: forms.map(f => ({ ...f, build: true })) }, around, luck).map((form, i) => ({ form: i === home ? forms[0].id : form, find: null, seen: i === home }));
  for (const find of data.exploring.finds.filter(f => f.world === world.id)) {
    for (let n = 0; n < find.count; n++) {
      const free = land.map((_, i) => i).filter(i => i !== home && !land[i].find && stepsTo(data, world.id, i) >= find.from);
      const right = free.filter(i => find.on.includes(land[i].form));
      const list = right.length ? right : free;
      if (list.length) land[list[Math.floor(roll(luck, 'hide', n, find.id) * list.length)]].find = find.id;
    }
  }
  return land;
}

/** People who are out, and cannot work in town. */
export const peopleOut = (data: GameData, c: Colony) => Math.min(c.people, c.trips.length * data.settings.exploring.teamPeople);
/** Everything here that can take a team out, whether it is at home or not. */
export const vehicles = (data: GameData, c: Colony): Machine[] => c.machines.filter(m => m.spot !== null && !!cargoOf(data, m.cargo).scouts);
export const atHome = (data: GameData, c: Colony): Machine[] => vehicles(data, c).filter(m => !m.repair && !c.trips.some(t => t.machine === m.id));

export const tripMonths = (data: GameData, worldId: string, spot: number): number => {
  const { monthsFixed, monthsEachStep } = data.settings.exploring;
  return Math.round(monthsFixed + monthsEachStep * stepsTo(data, worldId, spot));
};
/** The chance in a hundred that a team gets into trouble. Storms and crew change it. */
export function tripRisk(data: GameData, s: GameState, worldId: string, spot: number): number {
  const { riskFixed, riskEachStep, riskTimes } = rulesFor(data, s, worldId).settings.exploring;
  return Math.round((riskFixed + riskEachStep * stepsTo(data, worldId, spot)) * landformOf(data, s.colonies[worldId].land[spot].form).riskTimes * riskTimes);
}

/** The squares that a team could go to now: beside land you know, and nobody is on the way there. */
export function canReach(data: GameData, s: GameState, worldId: string): number[] {
  const { land, trips } = s.colonies[worldId];
  const around = landAround(data, worldOf(data, worldId));
  if (!around) return [];
  return land.map((_, i) => i).filter(i => !land[i].seen && !trips.some(t => t.spot === i) && beside(around, i).some(k => land[k].seen));
}

export function whyNotExplore(data: GameData, s: GameState, worldId: string, machine: string, spot: number): string | null {
  const c = s.colonies[worldId];
  const { teamPeople, stayHome } = rulesFor(data, s, worldId).settings.exploring;
  if (s.hold) return 'Nobody leaves town during the final test.';
  if (s.silence) return 'Nobody goes exploring while Earth is silent. Everybody is needed at home.';
  if (!c.land[spot]) return 'There is no such place.';
  if (c.land[spot].seen) return 'You know this place already.';
  const m = vehicles(data, c).find(x => x.id === machine);
  if (!m) return 'There is nothing to drive.';
  if (m.repair) return `The ${midSentence(data, cargoOf(data, m.cargo).name)} needs repairs first.`;
  if (c.trips.some(t => t.machine === machine)) return 'That team is still out.';
  if (!canReach(data, s, worldId).includes(spot)) return c.trips.some(t => t.spot === spot) ? 'A team is already on the way there.' : 'It is too far. Explore the land before it first.';
  if (teamPeople > 0 && c.people - peopleOut(rulesFor(data, s, worldId), c) - teamPeople < stayHome) return `At least ${stayHome} people must stay in town.`;
  return null;
}

export function explore(data: GameData, s: GameState, worldId: string, machine: string, spot: number): void {
  const c = s.colonies[worldId];
  const trouble = happens(tripRisk(data, s, worldId, spot), s.luck, 'trip', s.month, `${worldId}/${spot}`);
  c.trips = [...c.trips, { machine, spot, left: s.month, back: s.month + tripMonths(data, worldId, spot), trouble }];
}

/** Where a team goes if nobody tells it: the safest place, and then the nearest. */
export const easiest = (data: GameData, s: GameState, worldId: string): number | undefined =>
  canReach(data, s, worldId).sort((a, b) => tripRisk(data, s, worldId, a) - tripRisk(data, s, worldId, b) || stepsTo(data, worldId, a) - stepsTo(data, worldId, b) || a - b)[0];

const halfway = (t: Trip) => t.left + Math.ceil((t.back - t.left) / 2);

/** At the start of a month: teams get stuck, come home and tell what they saw, and maybe leave again. */
export function exploreMonth(data: GameData, s: GameState): void {
  for (const world of data.worlds) {
    const c = s.colonies[world.id];
    if (c.people === 0) c.trips = [];
    for (const t of c.trips) {
      if (t.trouble && s.month >= halfway(t)) {
        if (!s.card) s.card = { id: data.exploring.stuckCard, who: null, world: world.id, trip: t.machine };
      } else if (s.month >= t.back) comeHome(data, s, world, t);
    }
    while (c.roaming && !s.hold && !s.silence) {
      const [m] = atHome(data, c);
      const spot = easiest(data, s, world.id);
      if (!m || spot === undefined || whyNotExplore(data, s, world.id, m.id, spot)) break;
      explore(data, s, world.id, m.id, spot);
    }
  }
}

function comeHome(data: GameData, s: GameState, world: World, t: Trip): void {
  const c = s.colonies[world.id];
  const { find: id, form } = c.land[t.spot];
  const find = id ? findOf(data, id) : null;
  if (find?.card && s.card) return; // one thing at a time: they are home next month
  c.trips = c.trips.filter(x => x !== t);
  c.land = c.land.map((x, i) => (i === t.spot ? { ...x, seen: true } : x));
  const learnt = learn(s, data.science.placeExplored + (find?.brings?.science ?? 0));
  if (find?.card) s.card = { id: find.card, who: null, world: world.id };
  else if (find?.brings) {
    tell(s, 'good', `Found: ${midSentence(data, find.name)}`, `${find.brings.says} ${learnt}`, false);
    carry(data, s, { ...find.brings, science: 0 }, find.id, null, world.id);
  } else tell(s, 'plain', 'A team is back', s.quiet ? '' : `${landformOf(data, form).name}, and nothing else. Now it is on your map. ${learnt}`, false);
  if (c.land.every(x => x.seen)) {
    tell(s, 'good', `You know all the land around ${world.name}`, 'There are no white spots left on the map.', false);
    changeConfidence(s, data.settings.exploring.allSeenConfidence, `Explored all the land around ${world.name}`);
  }
}

/** After a card about a team in trouble: they go on as planned, or come home without what they drove. */
export function endTrouble(data: GameData, s: GameState, worldId: string, machine: string, how: 'home' | 'gone'): void {
  const c = s.colonies[worldId];
  if (how === 'home') {
    c.trips = c.trips.map(t => (t.machine === machine ? { ...t, trouble: false, back: Math.max(t.back, s.month + 1) } : t));
    return;
  }
  c.trips = c.trips.filter(t => t.machine !== machine);
  c.machines = c.machines.filter(m => m.id !== machine);
}
