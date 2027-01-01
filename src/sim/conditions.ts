// Checks the "needs" lists in the data files, and says them in plain English.
import { monthName } from './calendar';
import { bodyOf, cargoOf, isOpen, midSentence, onWorld, techOf, worldOf } from './data';
import type { Condition, GameData, GameState, World } from './types';

/** People living on the worlds that must learn to live alone. They are the ones who make the company famous. */
export const settlers = (data: GameData, s: GameState) => data.worlds.reduce((n, w) => (worldOf(data, bodyOf(w)).independence ? n + s.colonies[w.id].people : n), 0);

/** Whether somebody buys what this town needs, so that the player does not have to. */
export const buysForTown = (s: GameState, worldId: string): boolean => (s.mayors[worldId]?.budget ?? 0) > 0;

/** The names of all towns on a world, the first one included. */
export const placesOn = (s: GameState, worldId: string): string[] => [worldId, ...s.towns.filter(t => t.of === worldId).map(t => t.id)];
export const peopleOn = (s: GameState, worldId: string): number => placesOn(s, worldId).reduce((n, id) => n + (s.colonies[id]?.people ?? 0), 0);

/** Whether ships to this world matter now: it must learn to live alone, or somebody lives there or is on the way. */
export const matters = (s: GameState, world: World): boolean => isOpen(world) && (!!world.independence || peopleOn(s, world.id) > 0 || s.flights.some(f => f.world === world.id));

/** Whether trade routes lead from one place to a world, over any number of stops. */
export function joinedTo(s: GameState, from: string, world: string): boolean {
  const there = placesOn(s, world);
  const seen = [from];
  for (let i = 0; i < seen.length; i++) {
    if (there.includes(seen[i])) return true;
    for (const r of s.trade.routes) if (r.level > 0 && r.ends.includes(seen[i])) seen.push(...r.ends.filter(x => !seen.includes(x)));
  }
  return false;
}

/** Whether a route joins two towns on the same world. */
export const joinsTowns = (s: GameState, ends: string[]): boolean => {
  const [a, b] = ends.map(id => s.towns.find(t => t.id === id)?.of ?? id);
  return a === b;
};

function isMet(s: GameState, n: Condition): boolean {
  if ('tech' in n) return s.tech.done.includes(n.tech);
  if ('mood' in n) return (s.colonies[n.on]?.people ?? 0) > 0 && s.colonies[n.on].mood >= n.mood;
  if ('people' in n) return peopleOn(s, n.on) >= n.people;
  if ('towns' in n) return placesOn(s, n.on).filter(id => (s.colonies[id]?.people ?? 0) > 0).length >= n.towns;
  if ('passed' in n) return s.passed.some(p => p.world === n.passed);
  if ('reached' in n) return Object.keys(s.reached).length >= n.reached;
  if ('seen' in n) return s.reached[n.seen] !== undefined;
  if ('life' in n) return Object.values(s.colonies).some(c => (c.sea?.step ?? 0) >= n.life);
  if ('springs' in n) return Object.values(s.colonies).some(c => (c.sea?.spots.filter(x => x.far === 0 && x.seen !== null).length ?? 0) >= n.springs);
  if ('rivalOn' in n) return s.rival.places.includes(n.rivalOn);
  if ('rivalHired' in n) return s.rival.hired.length >= n.rivalHired;
  if ('rivalFirst' in n) return Object.values(s.rival.over).filter(x => x.first === 'they').length >= n.rivalFirst;
  if ('material' in n) return placesOn(s, n.on).some(id => (s.colonies[id]?.materials[n.material] ?? 0) >= n.tonnes);
  if ('routes' in n) return s.trade.routes.filter(r => r.level > 0 && (!n.between || (n.between === 'towns') === joinsTowns(s, r.ends))).length >= n.routes;
  if ('tours' in n) return s.tours.liners.filter(l => l.ready <= s.month).length >= n.tours;
  if ('welcomed' in n) return Object.values(s.newcomers.homes).filter(h => h.happy !== null).length >= n.welcomed;
  if ('rocketsSold' in n) return s.sales.sold >= n.rocketsSold;
  if ('ideasSold' in n) return Object.keys(s.sales.ideas).length >= n.ideasSold;
  if ('racing' in n) return Object.keys(s.rival.ready).length - Object.keys(s.rival.over).length >= n.racing;
  if ('crew' in n) return s.crew.some(p => p.job === n.crew && (p.skills[n.crew] ?? 0) > 0);
  if ('after' in n) return s.month >= n.after;
  if ('jobs' in n) return s.tally.jobs >= n.jobs;
  if ('satellites' in n) return s.satellitesEver >= n.satellites;
  if ('contract' in n) return (s.contractsDone[n.contract] ?? 0) > 0;
  if ('helpers' in n) {
    const c = s.colonies[s.card?.world ?? ''];
    const kind = c?.machines.find(m => m.id === s.card?.trip)?.cargo;
    return !!kind && c.machines.filter(m => m.cargo === kind && m.spot !== null && !m.repair && !c.trips.some(t => t.machine === m.id)).length >= n.helpers;
  }
  const where = n.on === undefined ? null : placesOn(s, n.on);
  return Object.entries(s.colonies).some(([id, c]) => (where === null || where.includes(id)) && c.machines.some(m => m.cargo === n.running));
}

/** All of them must be true. */
export const met = (s: GameState, needs: Condition[]): boolean => needs.every(n => isMet(s, n));

/** What is still missing, such as "25 people on Mars". Null when nothing is. */
export function stillNeeds(data: GameData, s: GameState, needs: Condition[]): string | null {
  const missing = needs.filter(n => !isMet(s, n)).map(n => {
    if ('tech' in n) return `${techOf(data, n.tech).name} research`;
    if ('people' in n) return `${n.people} ${n.people === 1 ? 'person' : 'people'} ${onWorld(worldOf(data, n.on))}`;
    if ('towns' in n) return `${n.towns} towns ${onWorld(worldOf(data, n.on))}`;
    if ('passed' in n) return `${worldOf(data, n.passed).name} to pass the final test`;
    if ('reached' in n) return `explorers on ${n.reached} new ${n.reached === 1 ? 'world' : 'worlds'}`;
    if ('seen' in n) return `an explorer at ${data.solarSystem.places.find(p => p.id === n.seen)?.name ?? n.seen}`;
    if ('life' in n) return 'more jars of water from the sea under the ice';
    if ('springs' in n) return n.springs === 1 ? 'a warm spring in the sea under the ice' : `${n.springs} warm springs in the sea under the ice`;
    if ('rivalOn' in n || 'rivalHired' in n || 'rivalFirst' in n || 'racing' in n) return `something to happen at ${data.rival.name}`;
    if ('material' in n) return `${n.tonnes} t of ${midSentence(data, data.materials.find(m => m.id === n.material)!.name)} ${onWorld(worldOf(data, n.on))}`;
    if ('routes' in n) return n.routes === 1 ? `a trade route${n.between ? ` between two ${n.between}` : ''}` : `${n.routes} trade routes${n.between ? ` between ${n.between}` : ''}`;
    if ('tours' in n) return n.tours === 1 ? 'a passenger liner' : `${n.tours} passenger liners`;
    if ('welcomed' in n) return n.welcomed === 1 ? 'settlers who feel at home' : `${n.welcomed} groups of settlers who feel at home`;
    if ('rocketsSold' in n) return n.rocketsSold === 1 ? 'a rocket that somebody bought' : `${n.rocketsSold} rockets that others bought`;
    if ('ideasSold' in n) return n.ideasSold === 1 ? 'an idea that you sold or gave away' : `${n.ideasSold} ideas that you sold or gave away`;
    if ('mood' in n) return `happier people ${onWorld(worldOf(data, n.on))}`;
    if ('crew' in n) return `a good ${midSentence(data, data.crew.jobs.find(j => j.id === n.crew)?.name ?? n.crew)}`;
    if ('helpers' in n) return 'another one that is at home and not broken';
    if ('jobs' in n) return `${n.jobs} ${n.jobs === 1 ? 'job' : 'jobs'} for customers`;
    if ('satellites' in n) return `${n.satellites} ${n.satellites === 1 ? 'satellite' : 'satellites'} of your own`;
    if ('contract' in n) return `the contract "${data.contracts.list.find(c => c.id === n.contract)?.name ?? n.contract}"`;
    if ('after' in n) return `to wait until ${monthName(data, n.after)}`;
    return `a working ${midSentence(data, cargoOf(data, n.running).name)}${n.on ? ` ${onWorld(worldOf(data, n.on))}` : ''}`;
  });
  return missing.length ? missing.join(' and ') : null;
}
