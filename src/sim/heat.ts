// A town on frozen ground. Every building gets its own warmth, that of everything beside it, and that of the ground.
// Where it is too cold a building freezes and stands still. Where it is too warm the ground melts, and the building
// sinks a little every month until it is gone. Cooling fins and cold tanks take warmth away. All numbers are under
// "heat" in worlds.json, and "warms" in cargo.json.
import { cargoOf, midSentence, onOrIn, worldOf } from './data';
import { changeConfidence } from './investors';
import { beside, settle, standing } from './map';
import { tell } from './news';
import { rulesFor } from './rules';
import type { Cargo, Colony, GameData, GameState, HeatRules, Machine, Warm, World } from './types';

/** A town where nobody has lit a stove yet. */
export const freshHeat = (world: World): { heat?: Warm } => (world.heat ? { heat: { at: world.id, month: 1, points: {}, sunk: {} } } : {});

/** Whether it gives warmth, or takes it, to what stands beside it. Something broken is as cold as a stone. */
const works = (m: Machine, month: number) => !m.repair && m.outUntil <= month && m.wish !== 'rest';

/** The warmth of a building of this kind on a square: its own, that of its neighbours, and that of the ground. */
export function pointsAt(data: GameData, world: World, c: Colony, item: Cargo, spot: number, own = true, without?: string): number {
  const { grounds } = world.heat!;
  const near = new Set(beside(world, spot));
  let sum = (own ? item.warms ?? 0 : 0) + (grounds[c.map[spot]] ?? 0);
  for (const m of c.machines) if (m.spot !== null && m.id !== without && near.has(m.spot) && works(m, c.heat?.month ?? 0)) sum += cargoOf(data, m.cargo).warms ?? 0;
  return sum;
}

/** Works out the warmth of every building again. Called whenever something moves, breaks or is mended. */
export function warmUp(data: GameData, world: World, c: Colony): void {
  if (!world.heat || !c.heat) return;
  const points: Record<string, number> = {};
  for (const m of standing(c)) points[m.id] = pointsAt(data, world, c, cargoOf(data, m.cargo), m.spot!, works(m, c.heat.month));
  c.heat = { ...c.heat, points };
}

/** How much warmth the ground on a square can take. */
export const bearsAt = (rules: HeatRules, ground: string): number => rules.hot + (rules.bears[ground] ?? 0);

/** What so many points mean for a building there. The weather is not in them yet. */
export function feelsAt(rules: HeatRules, item: Cargo, ground: string, points: number): 'frozen' | 'melts' | 'fine' {
  const now = points + rules.outside;
  return now > bearsAt(rules, ground) ? 'melts' : now < rules.cold && !item.hardy ? 'frozen' : 'fine';
}

/** The rules of the town that these points belong to, with its ideas and its weather. */
export const heatOf = (rules: GameData, c: Colony): HeatRules | undefined => (c.heat ? rules.worlds.find(w => w.id === c.heat!.at)?.heat : undefined);
export const isFrozen = (rules: HeatRules, c: Colony, item: Cargo, m: Machine): boolean => feelsAt(rules, item, c.map[m.spot!], c.heat!.points[m.id] ?? rules.cold) === 'frozen';

export interface Chill {
  machine: Machine;
  points: number;
  feels: 'frozen' | 'melts' | 'fine';
  /** months that it has been sinking */
  sunk: number;
}
/** Every building that stands, with its warmth of today. */
export function warmthNow(files: GameData, s: GameState, worldId: string): Chill[] {
  const rules = rulesFor(files, s, worldId);
  const c = s.colonies[worldId];
  const heat = heatOf(rules, c);
  if (!heat) return [];
  return standing(c).map(machine => {
    const points = c.heat!.points[machine.id] ?? 0;
    return { machine, points: points + heat.outside, feels: feelsAt(heat, cargoOf(rules, machine.cargo), c.map[machine.spot!], points), sunk: c.heat!.sunk[machine.id] ?? 0 };
  });
}

/** What a building would do to the warmth of a square and of everything beside it. For the card about a square. */
export function warmthIf(rules: GameData, world: World, c: Colony, cargo: string, spot: number, machine?: string): { points: number; feels: Chill['feels']; frozen: string[]; melting: string[]; thawed: string[]; cooled: string[] } {
  const heat = world.heat!;
  const item = cargoOf(rules, cargo);
  const others: Colony = { ...c, machines: c.machines.filter(m => m.id !== machine) };
  const points = pointsAt(rules, world, others, item, spot);
  const out = { points: points + heat.outside, feels: feelsAt(heat, item, c.map[spot], points), frozen: [] as string[], melting: [] as string[], thawed: [] as string[], cooled: [] as string[] };
  for (const m of standing(others)) {
    if (!beside(world, spot).includes(m.spot!)) continue;
    const kind = cargoOf(rules, m.cargo);
    const before = pointsAt(rules, world, others, kind, m.spot!);
    const [was, is] = [before, before + (item.warms ?? 0)].map(n => feelsAt(heat, kind, c.map[m.spot!], n));
    if (is === was) continue;
    (is === 'frozen' ? out.frozen : is === 'melts' ? out.melting : was === 'frozen' ? out.thawed : out.cooled).push(m.cargo);
  }
  return out;
}

/** How good it is for a building to stand there, if these other buildings stood around it: "stands" says what is built where. */
export function comfortWith(data: GameData, world: World, c: Colony, stands: Map<number, string>, item: Cargo, spot: number): number {
  const { heat } = world;
  if (!heat) return 0;
  const near = beside(world, spot).reduce((n, i) => n + (stands.has(i) ? cargoOf(data, stands.get(i)!).warms ?? 0 : 0), 0);
  return comfort(heat, item, c.map[spot], near + (item.warms ?? 0) + (heat.grounds[c.map[spot]] ?? 0));
}

/** What warmth is worth to the helpers that look for a good square: nothing may freeze or sink, and a little room for bad weather is welcome. */
export function comfort(rules: HeatRules, item: Cargo, ground: string, points: number): number {
  const most = bearsAt(rules, ground);
  const cold = item.hardy ? 0 : rules.cold - points;
  const over = points - most;
  // The further away from good, the worse, so that two stoves are better than one where it is very cold.
  return (cold > 0 ? -2 - cold : cold === 0 ? -0.3 : 0) + (over > 0 ? -2.5 - over : over === 0 ? -0.3 : 0);
}

// ---------- month by month ----------

/** On the first day of a month whatever stands too warm sinks a little further, and whatever has cooled down is lifted up again. */
export function heatMonth(files: GameData, s: GameState): void {
  for (const { id, heat: has } of files.worlds) {
    const c = s.colonies[id];
    if (!has || !c.heat) continue;
    c.heat = { ...c.heat, month: s.month };
    const data = rulesFor(files, s, id);
    const world = worldOf(data, id);
    const rules = world.heat!;
    warmUp(data, world, c);
    if (c.people === 0) continue;
    const sunk: Record<string, number> = {};
    const gone: Machine[] = [];
    const first: Machine[] = [];
    for (const m of standing(c)) {
      const before = c.heat.sunk[m.id] ?? 0;
      const melts = feelsAt(rules, cargoOf(data, m.cargo), c.map[m.spot!], c.heat.points[m.id]) === 'melts';
      const now = melts ? before + 1 : Math.max(0, before - 1);
      if (now >= rules.sinksIn) gone.push(m);
      else if (now > 0) sunk[m.id] = now;
      if (melts && before === 0) first.push(m);
    }
    c.heat = { ...c.heat, sunk };
    if (first.length > 0) {
      const names = [...new Set(first.map(m => midSentence(data, cargoOf(data, m.cargo).name)))].join(', ');
      tell(s, 'bad', `The ground melts ${onOrIn(world)}`, `It is too warm here: ${names}. Whatever stands there sinks a little every month, and after ${rules.sinksIn} months it is gone. Move it, or put something cold beside it.`, !s.mayors[id]);
    }
    for (const m of gone) lose(data, s, world, c, m);
  }
}

function lose(data: GameData, s: GameState, world: World, c: Colony, m: Machine): void {
  c.machines = c.machines.filter(x => x !== m);
  settle(data, world, c);
  const name = midSentence(data, cargoOf(data, m.cargo).name);
  changeConfidence(s, -data.investors.bad.smallCrewDied / 3, `A ${name} sank into the ground ${onOrIn(world)}`);
  tell(s, 'bad', `Gone: a ${name}`, `It was so warm there that the ground turned into water. Everybody got out in time, and somebody even saved the kettle. Then the roof went under.`, true);
}

/** What people think of it: nobody sleeps well in a frozen home. */
export function heatReasons(data: GameData, world: World, c: Colony): { words: string; points: number }[] {
  const { heat } = world;
  if (!heat || !c.heat) return [];
  let [homes, cold] = [0, 0];
  for (const m of standing(c)) {
    const kind = cargoOf(data, m.cargo);
    if (!kind.beds) continue;
    homes += kind.beds;
    if (isFrozen(heat, c, kind, m)) cold += kind.beds;
  }
  const sinking = Object.keys(c.heat.sunk).length;
  return [...(cold > 0 ? [{ words: 'Frozen homes', points: (-heat.mood * cold) / homes }] : []), ...(sinking > 0 ? [{ words: 'Floors that are not level any more', points: -3 }] : [])];
}
