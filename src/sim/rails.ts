// A town on rails. It always drives just in front of the sunrise: by day the ground burns, and by night it freezes.
// Every month the sun comes one section closer, and every section of rails takes metal. The land beside the train
// rolls by, and at each junction the player chooses what comes next. All numbers are under "rolls" in worlds.json.
import { planMonth } from './colony';
import { cargoOf, midSentence, worldOf } from './data';
import { changeConfidence } from './investors';
import { roll, wholeNumber } from './luck';
import { asBuilt, landRows, overLand, settle, standing } from './map';
import { tell } from './news';
import { rulesFor } from './rules';
import type { Colony, Effect, GameData, GameState, Leg, RailRules, Rolling, Way, World } from './types';

const tenth = (x: number) => Math.round(x * 10) / 10;

// ---------- the land beside the train ----------

const wayOf = (rules: RailRules, id: string): Way => rules.ways.find(w => w.id === id)!;

/** One more column of land. Ground of one kind likes to go on for a while. */
function column(world: World, luck: string, way: Way, section: number, before: string[]): string[] {
  const kinds = Object.entries(way.land);
  const all = kinds.reduce((n, [, often]) => n + often, 0);
  return landRows(world).map((y, k) => {
    const name = `${world.id}/${y}`;
    if (before[k] in way.land && roll(luck, 'landStays', section, name) * 100 < world.rolls!.staysPercent) return before[k];
    let left = roll(luck, 'land', section, name) * all;
    return (kinds.find(([, often]) => (left -= often) < 0) ?? kinds[0])[0];
  });
}

/** The map of a train in the month when it is built, and everything about its way. */
export function freshRails(world: World, luck: string): { map: string[]; rails: Rolling; materials: Record<string, number> } | null {
  const { rolls } = world;
  if (!rolls) return null;
  const { wide, shape } = world.map;
  const way = rolls.ways[0];
  const columns: string[][] = [];
  for (let x = 0; x < wide + rolls.ahead; x++) columns.push(column(world, luck, way, x, columns[x - 1] ?? []));
  const rows = landRows(world);
  const map = shape!.flatMap((row, y) => [...row].map((sign, x) => rolls.floors[sign] ?? columns[x][rows.indexOf(y)]));
  const names = wholeNumber(0, rolls.names.length - 1, luck, 'firstName', 0, world.id);
  return {
    map,
    rails: { lead: rolls.start, goal: rolls.start, auto: false, way: { id: way.id, name: rolls.names[names], left: rolls.legHigh }, next: [], pick: null, coming: columns.slice(wide), laid: 0, total: 0, names: names + 1, stood: null },
    materials: { [rolls.of]: rolls.startTonnes },
  };
}

/** Looks further ahead, as far as the next junction lets it. */
function lookFurther(world: World, luck: string, c: Colony, r: Rolling): Rolling {
  const { wide } = world.map;
  const coming = r.coming.slice();
  const rows = landRows(world);
  while (coming.length < world.rolls!.ahead) {
    const leg = coming.length < r.way.left ? r.way : r.pick !== null ? r.next[r.pick] : null;
    if (!leg) break;
    const before = coming[coming.length - 1] ?? rows.map(y => c.map[y * wide + wide - 1]);
    coming.push(column(world, luck, wayOf(world.rolls!, leg.id), r.total + wide + coming.length, before));
  }
  return { ...r, coming };
}

/** The train moves on by one section, and the land moves back by one square. */
function moveOn(world: World, c: Colony, r: Rolling): Rolling {
  const { wide } = world.map;
  const [first, ...coming] = r.coming;
  const map = c.map.slice();
  landRows(world).forEach((y, k) => {
    for (let x = 0; x < wide - 1; x++) map[y * wide + x] = map[y * wide + x + 1];
    map[y * wide + wide - 1] = first[k];
  });
  c.map = map;
  // The ground under every drill is new.
  c.dug = {};
  return { ...r, coming, total: r.total + 1, way: { ...r.way, left: r.way.left - 1 } };
}

// ---------- what the way and the sun change ----------

const moving = (base: GameData, s: GameState, worldId: string) => {
  const c = s.colonies[worldId];
  return c?.rails && c.people > 0 ? { r: c.rails, rolls: worldOf(base, worldId).rolls! } : null;
};
export function railEffects(base: GameData, s: GameState, worldId: string): Effect[] {
  const x = moving(base, s, worldId);
  return x ? [...x.rolls.leads[x.r.lead].effects, ...wayOf(x.rolls, x.r.way.id).effects] : [];
}
export function railKey(base: GameData, s: GameState, worldId: string): string {
  const x = moving(base, s, worldId);
  return x ? `${x.r.lead}${x.r.way.id}` : '';
}

/** The same game with the train somewhere else, to see what it would be like. */
export function asIfOn(s: GameState, worldId: string, change: { lead?: number; way?: string }): GameState {
  const c = s.colonies[worldId];
  const r = c.rails!;
  const rails = { ...r, lead: change.lead ?? r.lead, way: { ...r.way, id: change.way ?? r.way.id } };
  return { ...s, colonies: { ...s.colonies, [worldId]: { ...c, rails } } };
}

/** What one section of rails takes now. */
export const sectionCosts = (files: GameData, s: GameState, worldId: string): number => tenth(worldOf(rulesFor(files, s, worldId), worldId).rolls!.tonnes);
/** For how many months there are rails, if nothing more is dug. */
export const railsFor = (files: GameData, s: GameState, worldId: string): number =>
  Math.floor(s.colonies[worldId].materials[worldOf(files, worldId).rolls!.of] / sectionCosts(files, s, worldId) + 1e-6);

export interface Ride {
  /** metal that the drills dig in an average month, and what the rails take */
  digs: number;
  rails: number;
  /** what the train makes of each good */
  makes: Record<string, number>;
  /** rare metal in a month */
  ore: number;
  breaks: number;
}

/** An average month on a kind of way, with the buildings that stand there now and have people and power. */
export function rideOn(files: GameData, s: GameState, worldId: string, way: string): Ride {
  const rules = rulesFor(files, asIfOn(s, worldId, { way }), worldId);
  const world = worldOf(rules, worldId);
  const rolls = world.rolls!;
  const { land } = wayOf(rolls, way);
  const all = Object.values(land).reduce((a, b) => a + b, 0);
  const c = s.colonies[worldId];
  const waiting = new Set(planMonth(rules, c, s.month).idle.filter(x => x.why === 'noWorkers' || x.why === 'noPower').map(x => x.machine.id));
  const out: Ride = { digs: 0, rails: tenth(rolls.tonnes), makes: {}, ore: 0, breaks: rules.settings.breakdowns.percentEachMonth };
  for (const [kind, often] of Object.entries(land)) {
    const there: Colony = { ...c, map: overLand(world, c.map, kind), machines: standing(c).filter(m => !m.repair && m.wish !== 'rest' && !waiting.has(m.id)).map(m => ({ ...m })) };
    settle(rules, world, there);
    for (const m of there.machines) {
      const b = asBuilt(rules, m);
      out.digs += ((b.digs?.[rolls.of] ?? 0) * often) / all;
      if (b.digsVein && world.vein) out.ore += (world.vein.tonnes * b.digsVein.times * often) / all;
      for (const [good, n] of Object.entries(b.makes ?? {})) out.makes[good] = (out.makes[good] ?? 0) + (n * often) / all;
    }
  }
  out.digs = tenth(out.digs);
  out.ore = tenth(out.ore);
  return out;
}

/** What lies beside the rails most of the time on the way where the train was built. */
export const commonLand = (world: World): string => Object.entries(world.rolls!.ways[0].land).sort((a, b) => b[1] - a[1])[0][0];

/** A train that stays where it is, on the way where it was built: what mayors plan with. */
export function usualRide(s: GameState, world: World): GameState {
  return world.rolls && s.colonies[world.id].rails ? asIfOn(s, world.id, { lead: world.rolls.start, way: world.rolls.ways[0].id }) : s;
}

/** For how many months the metal lasts if the land stays as it is. Null if the drills dig enough. */
export function railsLast(files: GameData, s: GameState, worldId: string): number | null {
  const c = s.colonies[worldId];
  const ride = rideOn(files, s, worldId, c.rails!.way.id);
  return ride.digs >= ride.rails ? null : Math.max(0, Math.floor(c.materials[worldOf(files, worldId).rolls!.of] / (ride.rails - ride.digs)));
}

/** What the land beside the train teaches in a month, and where that comes from. */
export function railScience(data: GameData, s: GameState): { words: string; points: number }[] {
  return data.worlds.flatMap(w => {
    const c = s.colonies[w.id];
    const way = w.rolls && c.rails && c.people > 0 ? wayOf(w.rolls, c.rails.way.id) : null;
    return way?.science ? [{ words: `${way.name} on ${w.name}`, points: way.science }] : [];
  });
}

// ---------- what the player decides ----------

/** With a mayor or a foreman nobody has to ask the player which way to go. */
export const picksAlone = (s: GameState, worldId: string): boolean => !!s.colonies[worldId].rails?.auto || !!s.mayors[worldId];

const noTrain = (data: GameData, s: GameState, id: string): string | null => {
  const world = data.worlds.find(w => w.id === id);
  const c = s.colonies[id];
  if (!world?.rolls || !c?.rails) return 'That town has no wheels.';
  return c.people === 0 ? 'Nobody is there to drive it yet.' : null;
};
export function whyNotDrive(data: GameData, s: GameState, a: { world: string; goal: number }): string | null {
  const no = noTrain(data, s, a.world);
  if (no) return no;
  return a.goal > 0 && worldOf(data, a.world).rolls!.leads[a.goal] ? null : 'Nobody wants to drive there.';
}
export function whyNotWay(data: GameData, s: GameState, a: { world: string; pick: number }): string | null {
  return noTrain(data, s, a.world) ?? (s.colonies[a.world].rails!.next[a.pick] ? null : 'There is no such way at the next junction.');
}
export function setDrive(s: GameState, a: { world: string; goal: number; auto: boolean }): void {
  const c = s.colonies[a.world];
  c.rails = { ...c.rails!, goal: a.goal, auto: a.auto };
}
export function setWay(data: GameData, s: GameState, a: { world: string; pick: number }): void {
  const c = s.colonies[a.world];
  const world = worldOf(data, a.world);
  const r = c.rails!;
  // What was seen behind the junction belonged to the other way.
  c.rails = lookFurther(world, s.luck, c, { ...r, pick: a.pick, coming: r.coming.slice(0, r.way.left) });
}

/** What a good foreman would choose: rails first, then air, then whatever brings the most. */
export function foremansWay(files: GameData, s: GameState, worldId: string, list: Leg[]): number {
  const c = s.colonies[worldId];
  const { rolls } = worldOf(files, worldId);
  const vital = files.goods.filter(g => g.whenShort.rule === 'peopleDie' && worldOf(files, worldId).supplyLine?.priceMillions[g.id] === undefined);
  const worth = list.map(leg => {
    const ride = rideOn(files, s, worldId, leg.id);
    const rails = (c.materials[rolls!.of] + (ride.digs - ride.rails) * leg.left) / ride.rails;
    let sum = -20 * Math.max(0, 4 - rails);
    for (const g of vital) {
      const need = c.people * g.eachPersonNeeds;
      const months = (c.stores[g.id].local + c.stores[g.id].earth + ((ride.makes[g.id] ?? 0) - need) * leg.left) / need;
      sum -= 30 * Math.max(0, 4 - months);
    }
    for (const [good, n] of Object.entries(ride.makes)) if (!vital.some(g => g.id === good)) sum += n / 20;
    return sum + ride.ore * 4 - ride.breaks * 2;
  });
  return worth.indexOf(Math.max(...worth));
}

// ---------- month by month ----------

/** Three ways that go on behind the next junction. One of them never takes more rails than the drills can make. */
function junction(world: World, luck: string, r: Rolling): Rolling {
  const { ways, legLow, legHigh, names } = world.rolls!;
  const left = ways.filter(w => w.id !== r.way.id);
  const next: Leg[] = [];
  for (let i = 0; i < 3; i++) {
    const list = i === 2 && !next.some(x => wayOf(world.rolls!, x.id).mild) ? left.filter(w => w.mild) : left;
    let n = roll(luck, 'way', r.names + i, world.id) * list.reduce((sum, w) => sum + w.often, 0);
    const way = list.find(w => (n -= w.often) < 0) ?? list[0];
    left.splice(left.indexOf(way), 1);
    next.push({ id: way.id, name: names[(r.names + i) % names.length], left: wholeNumber(legLow, legHigh, luck, 'leg', r.names + i, world.id) });
  }
  return { ...r, next, names: r.names + 3, pick: null };
}

/** In the morning the train lays rails and drives on, or stands still and waits for the sun. */
export function railsMonth(data: GameData, s: GameState): void {
  for (const { id, rolls } of data.worlds) {
    const c = s.colonies[id];
    if (!rolls || !c.rails) continue;
    const world = worldOf(data, id);
    if (c.people === 0) {
      // An empty train goes back to where it was built.
      if (c.rails.total > 0) {
        const { map, rails, materials } = freshRails(world, s.luck)!;
        Object.assign(c, { map, rails, materials: { ...c.materials, ...materials }, machines: [], dug: {} });
      }
      continue;
    }
    drive(data, s, world, rolls, c);
  }
}

function drive(data: GameData, s: GameState, world: World, rolls: RailRules, c: Colony): void {
  const before = c.rails!;
  const price = sectionCosts(data, s, world.id);
  const wants = before.goal > before.lead ? 2 : before.goal < before.lead ? 0 : 1;
  if (before.lead === 0 && c.materials[rolls.of] < price) cutUp(data, s, world, rolls, c, price);
  const laid = Math.min(wants, Math.floor(c.materials[rolls.of] / price + 1e-6));
  c.materials[rolls.of] = tenth(c.materials[rolls.of] - laid * price);
  const lead = Math.max(0, Math.min(rolls.leads.length - 1, before.lead + laid - 1));
  let r: Rolling = { ...before, laid, lead };
  for (let i = 0; i < laid; i++) {
    r = moveOn(world, c, r);
    if (r.way.left <= 0) {
      const pick = r.pick ?? foremansWay(data, s, world.id, r.next);
      r = { ...r, way: r.next[pick], next: [], pick: null };
      if (picksAlone(s, world.id)) tell(s, 'plain', `${world.name}: on to ${r.way.name}`, `The train has taken the way through the ${midSentence(data, wayOf(rolls, r.way.id).name)}.`, false);
    }
    r = lookFurther(world, s.luck, c, r);
    if (r.next.length === 0 && r.way.left <= rolls.ahead) {
      r = junction(world, s.luck, r);
      const alone = picksAlone(s, world.id);
      if (alone) r = { ...r, pick: foremansWay(data, s, world.id, r.next) };
      r = lookFurther(world, s.luck, c, r);
      if (!alone) tell(s, 'plain', `${world.name}: a junction ahead`, `In ${r.way.left} ${r.way.left === 1 ? 'month' : 'months'} the rails split. Past ${r.next.map(x => x.name).join(', or past ')}?`, true);
    }
  }
  const stands = laid === 0 && wants > 0;
  r = { ...r, stood: stands ? (before.stood ?? s.month) : null };
  c.rails = r;
  settle(data, world, c);
  const metal = midSentence(data, data.materials.find(m => m.id === rolls.of)!.name);
  if (stands && before.stood === null) tell(s, 'bad', `The train on ${world.name} stands still`, `There is not enough ${metal} for another section of rails. The sun comes closer every month.`, true);
  else if (lead === 0 && before.lead > 0) tell(s, 'bad', `The sun has caught the train on ${world.name}`, 'The last wagons burn by day. Things break all the time, and nobody can sleep.', true);
}

/** No rails, and the sun is there: the crew takes a building apart and drives on over it. */
function cutUp(data: GameData, s: GameState, world: World, rolls: RailRules, c: Colony, price: number): void {
  // What makes nothing goes first, then whatever there are two of. The last drill is the only hope.
  const rank = (id: string) => {
    const kind = cargoOf(data, id);
    const drill = !!kind.digs?.[rolls.of];
    if (!drill && Object.keys(kind.makes ?? {}).length === 0) return 0;
    const more = c.machines.filter(m => m.cargo === id).length > 1;
    return more ? (drill ? 2 : 1) : drill ? 4 : 3;
  };
  const list = c.machines.filter(m => !cargoOf(data, m.cargo).beds).sort((a, b) => rank(a.cargo) - rank(b.cargo) || cargoOf(data, b.cargo).tonnes - cargoOf(data, a.cargo).tonnes || (a.id < b.id ? -1 : 1));
  if (list.length === 0) {
    c.materials[rolls.of] = tenth(2 * price);
    return;
  }
  const { name, tonnes } = cargoOf(data, list[0].cargo);
  c.machines = c.machines.filter(m => m !== list[0]);
  // The wagon goes too, and that is enough to get away from the sun.
  c.materials[rolls.of] = tenth(c.materials[rolls.of] + Math.max(tonnes, 2 * price));
  settle(data, world, c);
  changeConfidence(s, -data.investors.bad.smallCrewDied / 3, `The train on ${world.name} ran out of rails`);
  tell(s, 'bad', `Made into rails: a ${midSentence(data, name)}`, `There was no metal left on ${world.name}, and the sun was there. The crew took a ${midSentence(data, name)} apart and drove on over it.`, true);
}
