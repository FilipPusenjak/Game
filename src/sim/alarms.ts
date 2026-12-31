// Emergencies. Something goes wrong in a town and time stands still. Hour by hour the
// player sends teams, and after every hour the trouble grows and spreads. What kinds
// there are, and how they behave, is in emergencies.json.
import { crewDeaths } from './crew';
import { bodyOf, cargoOf, midSentence, onOrIn, worldOf } from './data';
import { met } from './conditions';
import { changeConfidence } from './investors';
import { happens, roll, wholeNumber } from './luck';
import { beside, settle, standing } from './map';
import { tell } from './news';
import { rulesFor } from './rules';
import type { Alarm, Emergency, GameData, GameState, Machine, Order } from './types';

export const STRONGEST = 3;
export const emergencyOf = (data: GameData, id: string): Emergency => data.emergencies.find(e => e.id === id)!;
const colonyIn = (s: GameState) => s.colonies[s.alarm!.world];
const buildingAt = (s: GameState, spot: number): Machine | undefined => colonyIn(s).machines.find(m => m.spot === spot);
/** The squares with trouble, always in the same order. */
export const troubled = (a: Alarm): number[] => Object.keys(a.at).map(Number).sort((x, y) => x - y);

/** How many teams a town can send out every hour. */
export function teamsIn(data: GameData, s: GameState, worldId: string): number {
  const c = s.colonies[worldId];
  const { teams, onePerPeople, mostTeams } = rulesFor(data, s, worldId).settings.emergencies;
  const stations = standing(c).reduce((n, m) => n + (m.repair || c.idleNow.includes(m.id) ? 0 : cargoOf(data, m.cargo).teams ?? 0), 0);
  return Math.min(mostTeams, Math.floor(teams + 0.01) + Math.floor(c.people / onePerPeople) + stations);
}

/** Now and then, but never while a town is on its own, so that the odds shown stay true. */
export function startAlarm(data: GameData, s: GameState): void {
  if (s.hold || s.alarm || s.month < s.nextAlarm) return;
  if (s.card) return; // one thing at a time: it comes next month
  const { gapLow, gapHigh, fewestPeople } = data.settings.emergencies;
  const could = data.worlds.filter(w => s.colonies[w.id].people >= fewestPeople && standing(s.colonies[w.id]).length > 2);
  const list = data.emergencies.flatMap(e => could.filter(w => e.often > 0 && e.worlds.includes(bodyOf(w)) && met(s, e.needs) && placesFor(data, s, e, w.id).length > 0).map(w => ({ e, world: w.id })));
  if (list.length === 0) return;
  s.nextAlarm = s.month + wholeNumber(gapLow, gapHigh, s.luck, 'alarmGap', s.month, 'gap');
  let left = roll(s.luck, 'alarm', s.month, 'pick') * list.reduce((n, x) => n + x.e.often, 0);
  const { e, world } = list.find(x => (left -= x.e.often) < 0) ?? list[list.length - 1];
  begin(data, s, e, world);
}

/** The buildings where this kind of emergency could begin. */
export const placesFor = (data: GameData, s: GameState, e: Emergency, worldId: string) =>
  standing(s.colonies[worldId]).filter(m => !m.repair && !cargoOf(data, m.cargo).safe && (!e.starts.makes || (cargoOf(data, m.cargo).makes?.[e.starts.makes] ?? 0) > 0));

export function begin(data: GameData, s: GameState, e: Emergency, worldId: string): void {
  const c = s.colonies[worldId];
  const places = placesFor(data, s, e, worldId).sort((a, b) => a.spot! - b.spot!);
  const teams = teamsIn(data, s, worldId);
  const a: Alarm = { id: e.id, world: worldId, hour: 1, at: {}, done: [], teams, teamsEachHour: teams, saved: 0, died: 0, lost: [], damaged: 0, drained: 0, says: [] };
  const { low, high, onePerPeople, strengthLow, strengthHigh } = e.starts;
  const count = wholeNumber(low, high, s.luck, 'alarmSize', s.month, e.id) + Math.floor(c.people / onePerPeople);
  for (let i = 0; i < count && places.length > 0; i++) {
    const [m] = places.splice(Math.floor(roll(s.luck, 'alarmAt', s.month, `${i}`) * places.length), 1);
    const strength = wholeNumber(strengthLow, strengthHigh, s.luck, 'alarmStrength', s.month, m.id);
    a.at[m.spot!] = { strength, worst: strength, trapped: 0 };
  }
  s.alarm = a;
  for (const spot of troubled(a)) a.at[spot].trapped = trap(s, wholeNumber(e.trapped.low, e.trapped.high, s.luck, 'trapped', s.month, `${spot}`));
  const world = worldOf(data, worldId);
  tell(s, 'bad', `${e.name} ${onOrIn(world)}`, s.quiet ? '' : e.text, !mayorLeads(data, s));
}

/** Whether the mayor of the town deals with the emergency that is going on, without calling the player. */
export function mayorLeads(data: GameData, s: GameState): boolean {
  const m = s.alarm && s.mayors[s.alarm.world];
  return !!m && (!m.calls || Object.values(s.alarm!.at).reduce((n, x) => n + x.strength + x.trapped, 0) <= data.mayors.smallAlarm);
}

/** At most a third of the town can be in danger at the same time. */
function trap(s: GameState, n: number): number {
  const inside = Object.values(s.alarm!.at).reduce((sum, x) => sum + x.trapped, 0);
  return Math.max(0, Math.min(n, Math.floor(colonyIn(s).people / 3) - inside));
}

/** The chance in a hundred that a team loses somebody. */
export function dangerOf(data: GameData, s: GameState, spot: number, order: Order): number {
  const a = s.alarm!;
  if (order === 'seal') return 0;
  const { riskTimes, rescueRiskTimes } = rulesFor(data, s, a.world).settings.emergencies;
  return Math.round(emergencyOf(data, a.id).risk[a.at[spot].strength - 1] * riskTimes * (order === 'rescue' ? rescueRiskTimes : 1));
}

/** For every building the trouble could reach this hour: the chance in a hundred. */
export function threatened(data: GameData, a: Alarm, taken: Set<number>): Map<number, number> {
  const { spreadPercent } = emergencyOf(data, a.id);
  const safe = new Map<number, number>();
  if (spreadPercent > 0) {
    for (const spot of troubled(a)) {
      for (const next of beside(worldOf(data, a.world), spot)) {
        if (!taken.has(next) || a.at[next] || a.done.includes(next)) continue;
        safe.set(next, (safe.get(next) ?? 1) * (1 - Math.min(100, spreadPercent * a.at[spot].strength) / 100));
      }
    }
  }
  return new Map([...safe].sort((x, y) => x[0] - y[0]).map(([spot, x]) => [spot, Math.round(100 * (1 - x))]));
}
/** The squares that trouble can jump to. */
export const builtOn = (data: GameData, s: GameState, worldId: string) => new Set(standing(s.colonies[worldId]).filter(m => !cargoOf(data, m.cargo).safe).map(m => m.spot!));

export function whyNotOrder(data: GameData, s: GameState, spot: number, order: Order): string | null {
  const a = s.alarm;
  if (!a) return 'There is no emergency.';
  if (!a.at[spot]) return 'There is no trouble there.';
  const e = emergencyOf(data, a.id);
  if (!e.orders[order] || (order === 'seal' && !e.sealNote)) return 'That does not help here.';
  if (a.teams < 1) return 'Every team is busy this hour.';
  if (order === 'rescue' && a.at[spot].trapped === 0) return 'Nobody is inside.';
  return null;
}

export function giveOrder(data: GameData, s: GameState, spot: number, order: Order): void {
  const a = s.alarm!;
  const e = emergencyOf(data, a.id);
  const x = a.at[spot];
  const danger = dangerOf(data, s, spot, order);
  a.teams -= 1;
  const name = nameAt(data, s, spot);
  if (happens(danger, s.luck, 'teamDies', s.month, `${a.hour}/${spot}/${order}/${a.teams}`)) {
    die(data, s, 1, `${e.name} ${onOrIn(worldOf(data, a.world))}.`);
    say(s, `A team lost somebody at the ${name}.`);
  }
  if (order === 'fight') x.strength -= 1;
  if (order === 'rescue') {
    say(s, `${x.trapped} ${x.trapped === 1 ? 'person is' : 'people are'} out of the ${name}.`);
    a.saved += x.trapped;
    x.trapped = 0;
  }
  if (order === 'seal') {
    if (x.trapped > 0) {
      say(s, `${x.trapped} ${x.trapped === 1 ? 'person was' : 'people were'} still inside the ${name}.`);
      die(data, s, x.trapped, `${e.name} ${onOrIn(worldOf(data, a.world))}.`);
      x.trapped = 0;
    }
    x.strength = 0;
    x.worst = STRONGEST;
  }
  if (x.strength === 0) leave(data, s, spot);
  if (troubled(a).length === 0) finish(data, s);
}

const say = (s: GameState, words: string) => {
  if (!s.quiet) s.alarm!.says.push(words);
};
const nameAt = (data: GameData, s: GameState, spot: number) => {
  const m = buildingAt(s, spot);
  return m ? midSentence(data, cargoOf(data, m.cargo).name) : 'building';
};

function die(data: GameData, s: GameState, n: number, how: string): void {
  const a = s.alarm!;
  const c = colonyIn(s);
  const dead = Math.min(n, c.people - 1);
  if (dead <= 0) return;
  c.people -= dead;
  c.deaths += dead;
  a.died += dead;
  crewDeaths(data, s, a.world, dead, c.people, how);
}

/** The trouble has left a building, and leaves it as damaged as it was at its worst. */
function leave(data: GameData, s: GameState, spot: number): void {
  const a = s.alarm!;
  const { worst, trapped } = a.at[spot];
  const e = emergencyOf(data, a.id);
  a.saved += trapped;
  delete a.at[spot];
  a.done.push(spot);
  const m = buildingAt(s, spot);
  const size = worst >= STRONGEST ? data.settings.breakdowns.serious : worst > 1 || !e.growsPercent ? data.settings.breakdowns.small : null;
  if (!m || !size || m.repair) return;
  m.repair = { tonnes: size.tonnes, months: wholeNumber(size.monthsOutLow, size.monthsOutHigh, s.luck, 'alarmRepair', s.month, m.id) };
  a.damaged += 1;
}

/** An hour passes: people run out of time, the trouble grows, and it jumps to what stands beside it. */
export function nextHour(data: GameData, s: GameState): void {
  const a = s.alarm!;
  const e = emergencyOf(data, a.id);
  const c = colonyIn(s);
  const world = worldOf(data, a.world);
  a.says = [];
  const reach = threatened(data, a, builtOn(data, s, a.world));
  for (const spot of troubled(a)) {
    const x = a.at[spot];
    const name = nameAt(data, s, spot);
    if (e.drains) {
      const store = c.stores[e.drains.good];
      const gone = Math.min(store.earth + store.local, e.drains.each * x.strength);
      const local = Math.min(store.local, gone);
      store.local -= local;
      store.earth -= gone - local;
      a.drained += gone;
    }
    if (happens(e.growsPercent, s.luck, 'grows', s.month, `${a.hour}/${spot}`)) x.strength += 1;
    if (x.strength > STRONGEST && e.wrecks) {
      if (x.trapped > 0) die(data, s, x.trapped, `${e.name} ${onOrIn(world)}.`);
      say(s, `The ${name} is gone${x.trapped > 0 ? `, with ${x.trapped} ${x.trapped === 1 ? 'person' : 'people'} inside` : ''}.`);
      a.lost.push(name);
      delete a.at[spot];
      a.done.push(spot);
      c.machines = c.machines.filter(m => m.spot !== spot);
      settle(data, world, c);
      continue;
    }
    x.strength = Math.min(STRONGEST, x.strength);
    x.worst = Math.max(x.worst, x.strength);
    if (x.strength === STRONGEST && x.trapped > 0) {
      x.trapped -= 1;
      die(data, s, 1, `${e.name} ${onOrIn(world)}.`);
      say(s, `Somebody died in the ${name}.`);
    }
  }
  for (const [spot, percent] of reach) {
    if (!buildingAt(s, spot) || !happens(percent, s.luck, 'jumps', s.month, `${a.hour}/${spot}`)) continue;
    a.at[spot] = { strength: 1, worst: 1, trapped: 0 };
    if (happens(e.trapped.percentWhenItSpreads, s.luck, 'trappedToo', s.month, `${a.hour}/${spot}`)) a.at[spot].trapped = trap(s, 1);
    say(s, `It has reached the ${nameAt(data, s, spot)}.`);
  }
  a.hour += 1;
  a.teams = a.teamsEachHour;
  if (a.hour > data.settings.emergencies.mostHours) for (const spot of troubled(a)) leave(data, s, spot);
  if (troubled(a).length === 0) finish(data, s);
}

function finish(data: GameData, s: GameState): void {
  const a = s.alarm!;
  const e = emergencyOf(data, a.id);
  const { saved, died, lost, damaged, drained } = a;
  s.alarm = null;
  const people = died > 0 ? `${died} ${died === 1 ? 'person' : 'people'} died${saved > 0 ? `, ${saved} ${saved === 1 ? 'was' : 'were'} saved` : ''}.` : saved > 0 ? `Everybody is alive, and ${saved} ${saved === 1 ? 'person was' : 'people were'} brought out.` : 'Everybody is alive.';
  const things = [lost.length > 0 && `Gone for ever: ${lost.join(', ')}.`, damaged > 0 && `${damaged} ${damaged === 1 ? 'building needs' : 'buildings need'} repairs.`, drained >= 1 && `${Math.round(drained)} t of ${data.goods.find(g => g.id === e.drains!.good)!.name.toLowerCase()} is lost.`].filter(Boolean).join(' ');
  tell(s, died > 0 || lost.length > 0 ? 'bad' : 'good', e.over, `${people} ${things}`.trim(), false);
  if (died === 0 && saved > 0) changeConfidence(s, data.settings.emergencies.allSafeConfidence, 'Everybody was saved in an emergency');
}

/**
 * The best thing the next team can do, for whoever knows the job: get people out while there is time,
 * then stop what can be stopped at once, and think of the neighbours.
 */
export function bestOrder(data: GameData, s: GameState): { spot: number; order: Order } {
  const a = s.alarm!;
  const e = emergencyOf(data, a.id);
  const taken = builtOn(data, s, a.world);
  let best: { spot: number; order: Order; worth: number } | null = null;
  const offer = (spot: number, order: Order, worth: number) => {
    if (!best || worth > best.worth) best = { spot, order, worth };
  };
  const danger = (at: Alarm['at']) => [...threatened(data, { ...a, at }, taken).values()].reduce((n, x) => n + x, 0) / 100;
  const now = danger(a.at);
  for (const spot of troubled(a)) {
    const x = a.at[spot];
    const { [spot]: _, ...others } = a.at;
    const saves = now - danger(others);
    const hoursLeft = e.wrecks ? STRONGEST - x.strength : 9;
    if (x.trapped > 0) offer(spot, 'rescue', x.trapped * (x.strength === 3 ? 12 : x.strength === 2 ? 5 : 1));
    if (x.trapped === 0 && e.sealNote) offer(spot, 'seal', x.strength === 3 ? 4 + saves * 5 : -1);
    offer(spot, 'fight', x.strength === 1 ? 5 + saves * 6 : x.strength <= a.teams ? 4.5 + saves * 5 - x.strength : hoursLeft === 0 ? 1 : 2 + saves * 2);
  }
  return best!;
}

/** What the people there do when nobody leads them: they run to the biggest trouble, and think of the rest later. */
export function onTheirOwn(data: GameData, s: GameState): void {
  while (s.alarm) {
    const a = s.alarm;
    const spots = troubled(a).sort((x, y) => a.at[y].strength - a.at[x].strength || x - y);
    const [worst] = spots;
    const { strength, trapped } = a.at[worst];
    if (a.teams < 1) nextHour(data, s);
    else giveOrder(data, s, worst, strength < STRONGEST ? 'fight' : trapped > 0 ? 'rescue' : emergencyOf(data, a.id).sealNote ? 'seal' : 'fight');
  }
}
