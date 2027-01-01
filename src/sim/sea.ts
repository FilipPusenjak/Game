// The dark sea under the ice. Submarines light it up square by square. The water is a little warmer near a spring, so
// whoever watches the temperature finds the springs sooner. Jars of water from the springs are studied in a wet lab.
// They give answers, which nothing else in the game does, and bit by bit they tell a story. All numbers are under
// "sea" in worlds.json.
import { carry } from './choices';
import { isCrewed, type Plan } from './colony';
import { cargoOf, midSentence, worldOf } from './data';
import { depthAt } from './ice';
import { happens, roll, wholeNumber } from './luck';
import { asBuilt, standing } from './map';
import { tell } from './news';
import { rulesFor } from './rules';
import { learn } from './science';
import type { Colony, Dive, GameData, GameState, Machine, Sea, SeaKind, SeaSpot, World } from './types';

const tenth = (x: number) => Math.round(x * 10) / 10;

export const waterOf = (world: World, id: string): SeaKind => world.sea!.water.find(k => k.id === id)!;
const across = (wide: number, a: number, b: number) => Math.abs((a % wide) - (b % wide)) + Math.abs(Math.floor(a / wide) - Math.floor(b / wide));

/** The squares of water that share a side with this one. */
export function seaBeside(world: World, spot: number): number[] {
  const { wide } = world.map;
  const x = spot % wide;
  return [spot - wide, x < wide - 1 ? spot + 1 : -1, spot + wide, x > 0 ? spot - 1 : -1].filter(i => i >= 0 && i < wide * world.sea!.deep);
}

/** A sea that nobody has seen. The same luck number always gives the same one. */
export function freshSea(world: World, luck: string): Sea | null {
  const rules = world.sea;
  if (!rules) return null;
  const { wide } = world.map;
  const all = Array.from({ length: wide * rules.deep }, (_, i) => i);
  // One spring in every part of the sea, never at the top, and never too near to each other.
  const springs: number[] = [];
  for (let n = 0; springs.length < rules.springs && n < 400; n++) {
    const row = springs.length === 0 ? rules.deep - 1 : wholeNumber(1, rules.deep - 1, luck, 'springRow', n, world.id);
    const at = row * wide + wholeNumber(0, wide - 1, luck, 'springAt', n, world.id);
    const apart = Math.max(2, rules.apart - Math.floor(n / 80));
    if (springs.every(x => across(wide, x, at) >= apart)) springs.push(at);
  }
  const kinds = all.map(() => rules.water[0].id);
  for (const kind of rules.water.slice(1)) {
    for (let n = 0; n < kind.count; n++) {
      const free = all.filter(i => kinds[i] === rules.water[0].id && !springs.includes(i) && Math.floor(i / wide) >= kind.from && Math.floor(i / wide) <= kind.to);
      if (free.length > 0) kinds[free[Math.floor(roll(luck, 'water', n, `${world.id}/${kind.id}`) * free.length)]] = kind.id;
    }
  }
  const first = wholeNumber(0, rules.names.length - 1, luck, 'springName', 0, world.id);
  const spots: SeaSpot[] = all.map(i => ({ kind: kinds[i], seen: null, far: Math.min(...springs.map(x => across(wide, x, i))), ...(springs.includes(i) ? { name: rules.names[(first + springs.indexOf(i)) % rules.names.length] } : {}) }));
  return { spots, dives: [], roaming: false, studied: 0, step: 0 };
}

export const springsFound = (c: Colony): number => (c.sea ? c.sea.spots.filter(x => x.far === 0 && x.seen !== null).length : 0);

/** How much warmer it is here than in the rest of the sea, in degrees. */
export const warmth = (world: World, spot: SeaSpot): number => world.sea!.degrees[Math.min(spot.far, world.sea!.degrees.length - 1)];
/** Whether somebody knows how warm it is there. */
export const isMeasured = (world: World, c: Colony, spot: number): boolean => c.sea!.spots[spot].seen !== null || (world.sea!.sonar > 0 && seaBeside(world, spot).some(i => c.sea!.spots[i].seen !== null));

// ---------- submarines ----------

/** Everything that sends submarines out, and how many are at home now. */
export function docksAt(data: GameData, c: Colony, month: number): { machine: Machine; home: number }[] {
  return standing(c).filter(m => cargoOf(data, m.cargo).dives && !m.repair && m.outUntil <= month && m.wish !== 'rest' && isCrewed(cargoOf(data, m.cargo), c, m)).map(machine => ({ machine, home: Math.max(0, cargoOf(data, machine.cargo).dives! - (c.sea?.dives.filter(d => d.from === machine.id).length ?? 0)) }));
}

/** Steps from a dock to a place in the sea. */
export const stepsDown = (world: World, dock: Machine, spot: number): number => Math.abs((spot % world.map.wide) - (dock.spot! % world.map.wide)) + Math.floor(spot / world.map.wide) + 1;
export const diveMonths = (world: World, steps: number): number => Math.max(1, Math.round(world.sea!.monthsFixed + world.sea!.monthsEachStep * steps));
/** How often a dive goes wrong, in a hundred. */
export function diveRisk(world: World, c: Colony, spot: number): number {
  const { risk, riskTimes, fetchRiskTimes, water } = world.sea!;
  const x = c.sea!.spots[spot];
  // Nobody can say how dangerous a dark place is before somebody has been there.
  const times = x.seen !== null ? fetchRiskTimes : 1;
  return Math.round(risk[Math.floor(spot / world.map.wide)] * riskTimes * times * (x.seen !== null ? waterOf(world, x.kind).riskTimes : water[0].riskTimes));
}

/** Where a submarine from this dock could go: to dark places beside those that are known, and to springs. */
export function diveSpots(world: World, c: Colony, dock: Machine): number[] {
  const sea = c.sea!;
  const { wide } = world.map;
  return sea.spots.map((_, i) => i).filter(i => {
    const x = sea.spots[i];
    if (sea.dives.some(d => d.spot === i) || stepsDown(world, dock, i) > world.sea!.range) return false;
    if (x.seen !== null) return x.far === 0 && world.sea!.closed === 0;
    return (i < wide && i === dock.spot! % wide) || seaBeside(world, i).some(k => sea.spots[k].seen !== null);
  });
}

/** Jars that a dive to this spring would bring home. */
export function jarsFrom(world: World, x: SeaSpot, month: number): number {
  const { first, rested, tired, restMonths } = world.sea!.jars;
  return x.seen === null ? first : x.taken !== undefined && month - x.taken < restMonths ? tired : rested;
}

const noSea = (data: GameData, s: GameState, id: string): string | null => {
  const c = s.colonies[id];
  if (!data.worlds.find(w => w.id === id)?.sea || !c?.sea) return 'There is no sea.';
  return c.people === 0 ? 'Nobody is there.' : null;
};
export function whyNotDive(files: GameData, s: GameState, a: { world: string; from: string; spot: number }): string | null {
  const no = noSea(files, s, a.world);
  if (no) return no;
  const data = rulesFor(files, s, a.world);
  const world = worldOf(data, a.world);
  const c = s.colonies[a.world];
  const dock = standing(c).find(m => m.id === a.from && cargoOf(data, m.cargo).dives);
  if (!dock) return 'There is no submarine.';
  const ready = docksAt(data, c, s.month).find(d => d.machine === dock);
  if (!ready) return dock.repair ? 'The dock needs repairs first.' : 'Nobody is at the dock.';
  if (ready.home < 1) return 'The submarine is still out.';
  const x = c.sea!.spots[a.spot];
  if (!x) return 'There is no water there.';
  if (diveSpots(world, c, dock).includes(a.spot)) return null;
  if (c.sea!.dives.some(d => d.spot === a.spot)) return 'A submarine is on the way there already.';
  if (stepsDown(world, dock, a.spot) > world.sea!.range) return `Its batteries last for ${world.sea!.range} steps, and this is ${stepsDown(world, dock, a.spot)} away.`;
  if (x.seen !== null) return x.far === 0 ? 'Nobody disturbs the springs any more.' : 'You know this place already.';
  return 'It is too far into the dark. Go to a place beside one that you know.';
}
export function dive(files: GameData, s: GameState, a: { world: string; from: string; spot: number }): void {
  const world = worldOf(rulesFor(files, s, a.world), a.world);
  const c = s.colonies[a.world];
  const dock = standing(c).find(m => m.id === a.from)!;
  const trouble = happens(diveRisk(world, c, a.spot), s.luck, 'dive', s.month, `${a.world}/${a.spot}`);
  c.sea = { ...c.sea!, dives: [...c.sea!.dives, { from: a.from, spot: a.spot, left: s.month, back: s.month + diveMonths(world, stepsDown(world, dock, a.spot)), trouble }] };
}
export const whyNotDivers = noSea;
export function setDivers(s: GameState, a: { world: string; on: boolean }): void {
  const c = s.colonies[a.world];
  c.sea = { ...c.sea!, roaming: a.on };
}

/** With a mayor or captains who choose by themselves nobody has to ask the player where to dive. */
export const divesAlone = (s: GameState, worldId: string): boolean => !!s.colonies[worldId].sea?.roaming || !!s.mayors[worldId];

/** Where a good captain would go: to a rested spring if the lab has little to do, or else to where it gets warmer. */
export function bestDive(data: GameData, s: GameState, world: World, c: Colony, dock: Machine): number | null {
  const list = diveSpots(world, c, dock);
  const sea = c.sea!;
  const jars = c.materials[world.sea!.of];
  const coming = sea.dives.filter(d => sea.spots[d.spot].seen !== null).length * world.sea!.jars.rested;
  const need = Math.max(3, 4 * standing(c).reduce((n, m) => n + (cargoOf(data, m.cargo).studies ?? 0), 0));
  const worth = (i: number) => {
    const x = sea.spots[i];
    const away = diveMonths(world, stepsDown(world, dock, i));
    if (x.seen !== null) return jars + coming >= need || jarsFrom(world, x, s.month + away) < world.sea!.jars.rested ? -99 : 20 - away;
    // The warmest water that is known beside it says how near a spring is, unless that spring has been found.
    const known = (k: number) => seaBeside(world, k).some(n => sea.spots[n].far === 0 && sea.spots[n].seen !== null);
    const hint = isMeasured(world, c, i) ? warmth(world, x) * 3 : Math.max(0, ...seaBeside(world, i).filter(k => sea.spots[k].seen !== null && !known(k)).map(k => warmth(world, sea.spots[k])));
    return 6 + hint - away / 2 - diveRisk(world, c, i) / 10;
  };
  const best = list.length > 0 ? list.reduce((a, b) => (worth(b) > worth(a) ? b : a), list[0]) : null;
  return best !== null && worth(best) > -50 ? best : null;
}

// ---------- the wet labs ----------

/** Jars that the labs could study in a month, and the answers that one jar gives. */
export function labsStudy(data: GameData, world: World, c: Colony, plan: Plan): { jars: number; each: number } {
  return { jars: tenth(plan.running.reduce((n, m) => n + (asBuilt(data, m).studies ?? 0), 0)), each: world.sea?.answersEach ?? 0 };
}

/** Jars become answers. */
export function seaWork(data: GameData, s: GameState, world: World, c: Colony, plan: Plan): void {
  if (!world.sea || !c.sea) return;
  const { jars, each } = labsStudy(data, world, c, plan);
  const n = Math.min(jars, c.materials[world.sea.of]);
  // Whoever listens learns something too, as long as a lab writes it down.
  const heard = plan.running.some(m => cargoOf(data, m.cargo).studies) ? world.sea.listens : 0;
  if (n <= 0 && heard <= 0) return;
  c.materials[world.sea.of] = tenth(c.materials[world.sea.of] - n);
  c.sea = { ...c.sea, studied: tenth(c.sea.studied + n) };
  s.science = { ...s.science, answers: tenth(s.science.answers + n * each + heard) };
}

/** Answers that came in an average month lately: what the labs can study, if the springs give enough. */
export function answersEachMonth(files: GameData, s: GameState, worldId: string, plan: Plan): number {
  const rules = rulesFor(files, s, worldId);
  const world = worldOf(rules, worldId);
  const c = s.colonies[worldId];
  if (!world.sea || !c.sea) return 0;
  const heard = plan.running.some(m => cargoOf(rules, m.cargo).studies) ? world.sea.listens : 0;
  const { jars, each } = labsStudy(rules, world, c, plan);
  return tenth((world.sea.closed > 0 ? 0 : Math.min(jars, (springsFound(c) * world.sea.jars.rested) / world.sea.jars.restMonths) * each) + heard);
}

// ---------- month by month ----------

/** On the first day of a month: submarines come home, captains leave again, and the story goes on. */
export function seaMonth(files: GameData, s: GameState): void {
  for (const { id, sea: has } of files.worlds) {
    const c = s.colonies[id];
    if (!has || !c.sea) continue;
    if (c.people === 0) {
      if (c.sea.dives.length > 0) c.sea = { ...c.sea, dives: [] };
      continue;
    }
    const data = rulesFor(files, s, id);
    const world = worldOf(data, id);
    for (const d of c.sea.dives) if (s.month >= d.back) comeHome(data, s, world, c, d);
    if (divesAlone(s, id)) {
      for (const { machine, home } of docksAt(data, c, s.month)) {
        for (let n = 0; n < home; n++) {
          const spot = bestDive(data, s, world, c, machine);
          if (spot === null || whyNotDive(files, s, { world: id, from: machine.id, spot })) break;
          dive(files, s, { world: id, from: machine.id, spot });
        }
      }
    }
    tellStory(data, s, world, c);
  }
}

function comeHome(data: GameData, s: GameState, world: World, c: Colony, d: Dive): void {
  const sea = c.sea!;
  const x = sea.spots[d.spot];
  const kind = waterOf(world, x.kind);
  if (!d.trouble && x.seen === null && kind.card && s.card) return; // one thing at a time: it is home next month
  const dives = sea.dives.filter(y => y !== d);
  c.sea = { ...sea, dives };
  const dock = c.machines.find(m => m.id === d.from);
  if (!dock) return;
  if (d.trouble) {
    const { tonnes, monthsOutLow, monthsOutHigh } = data.settings.breakdowns.serious;
    const months = wholeNumber(monthsOutLow, monthsOutHigh, s.luck, 'diveRepair', s.month, d.from);
    dock.repair = { tonnes, months };
    tell(s, 'bad', 'A submarine came home with a dent', `Something down there is harder than it is. It needs ${tonnes} t of spare parts and ${months} months, and it saw nothing.`, false);
    return;
  }
  const jars = x.far === 0 ? jarsFrom(world, x, s.month) : 0;
  const most = data.materials.find(m => m.id === world.sea!.of)!.most;
  if (jars > 0) c.materials[world.sea!.of] = Math.min(most, c.materials[world.sea!.of] + jars);
  const spots = sea.spots.slice();
  spots[d.spot] = { ...x, seen: x.seen ?? s.month, ...(jars > 0 ? { taken: s.month } : {}) };
  c.sea = { ...c.sea, spots };
  if (x.seen !== null) return;
  const learnt = learn(s, kind.science + (x.far === 0 ? world.sea!.water[0].science * 4 : 0));
  if (x.far === 0) {
    const n = springsFound(c);
    tell(s, 'good', `A warm spring: ${x.name}`, `Hot water comes out of a crack in the rock, in the middle of the dark. That is ${n} of ${world.sea!.springs}. The submarine has brought ${jars} ${jars === 1 ? 'jar' : 'jars'} home. ${learnt}`, n === 1 && !s.mayors[world.id]);
  } else if (kind.card) s.card = { id: kind.card, who: null, world: world.id };
  else if (kind.brings) {
    tell(s, 'good', `In the dark: ${midSentence(data, kind.name)}`, `${kind.brings.says} ${learnt}`, false);
    carry(data, s, { ...kind.brings, science: 0 }, kind.id, null, world.id);
  } else tell(s, 'plain', 'A submarine is back', s.quiet ? '' : `${warmWords(world, x)} ${learnt}`, false);
}

/** What the thermometer says. */
export const warmWords = (world: World, x: SeaSpot): string => {
  const d = warmth(world, x);
  return d === 0 ? 'The water is as cold as everywhere.' : `The water is ${d} ${d === 1 ? 'degree' : 'degrees'} warmer there.`;
};

/** One more step, as soon as enough springs are known and enough jars have been studied. */
function tellStory(data: GameData, s: GameState, world: World, c: Colony): void {
  const next = world.sea!.story[c.sea!.step];
  if (!next || s.card || c.sea!.studied < next.studied || springsFound(c) < next.springs) return;
  c.sea = { ...c.sea!, step: c.sea!.step + 1 };
  s.card = { id: next.card, who: null, world: world.id };
  learn(s, next.science);
}

/** What the next step of the story still needs, or null if it has been told. */
export function storyNeeds(world: World, c: Colony): { springs: number; studied: number; step: number; of: number } | null {
  const next = world.sea?.story[c.sea?.step ?? 0];
  return next ? { springs: Math.max(0, next.springs - springsFound(c)), studied: Math.max(0, tenth(next.studied - c.sea!.studied)), step: c.sea!.step, of: world.sea!.story.length } : null;
}

/** Whether a turbine can have a spring of its own. Every spring drives one. */
export const springsLeft = (data: GameData, c: Colony): number => springsFound(c) - standing(c).filter(m => cargoOf(data, m.cargo).springFed).length;
/** Docks stand on the lowest level, right above the water. */
export const seaLevel = (world: World): number => world.map.deep - 1;
export const isAtSea = (world: World, spot: number): boolean => depthAt(world, spot) === seaLevel(world);
