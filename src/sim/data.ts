// Gathers the data files into one object that the rules can read.
import cargo from '../data/cargo.json';
import choices from '../data/choices.json';
import contracts from '../data/contracts.json';
import crew from '../data/crew.json';
import crises from '../data/crises.json';
import emergencies from '../data/emergencies.json';
import events from '../data/events.json';
import exploring from '../data/exploring.json';
import goods from '../data/goods.json';
import market from '../data/market.json';
import materials from '../data/materials.json';
import missions from '../data/missions.json';
import projects from '../data/projects.json';
import rival from '../data/rival.json';
import rocketParts from '../data/rocketParts.json';
import satelliteParts from '../data/satelliteParts.json';
import terrain from '../data/terrain.json';
import trade from '../data/trade.json';
import tours from '../data/tours.json';
import newcomers from '../data/newcomers.json';
import holidays from '../data/holidays.json';
import beams from '../data/beams.json';
import tankers from '../data/tankers.json';
import sales from '../data/sales.json';
import silence from '../data/silence.json';
import investors from '../data/investors.json';
import levels from '../data/levels.json';
import science from '../data/science.json';
import settings from '../data/settings.json';
import solarSystem from '../data/solarSystem.json';
import specials from '../data/specials.json';
import technology from '../data/technology.json';
import townJobs from '../data/townJobs.json';
import mayors from '../data/mayors.json';
import townRules from '../data/townRules.json';
import worlds from '../data/worlds.json';
import type { Cargo, GameData, Good, Mission, Tech, Trouble, World } from './types';

/** The level with no changes of its own is the one that the data files describe. */
const level = levels.find(l => l.effects.length === 0)!.id;

export const gameData = { level, levels, settings, choices, crew, missions, contracts, specials, rival, crises, market, trade, tours, newcomers, sales, holidays, beams, tankers, silence, satelliteParts, worlds, goods, materials, cargo, projects, technology, science, investors, events, terrain, rocketParts, townRules, townJobs, mayors, emergencies, exploring, solarSystem } as unknown as GameData;

const byId = new WeakMap<object, Map<string, unknown>>();

function find<T extends { id: string }>(list: T[], id: string, what: string): T {
  if (list.length < 12) {
    for (const x of list) if (x.id === id) return x; // quicker than a lookup for short lists
  }
  let known = byId.get(list) as Map<string, T> | undefined;
  if (!known) byId.set(list, (known = new Map(list.map(x => [x.id, x]))));
  const item = known.get(id);
  if (!item) throw new Error(`There is no ${what} called "${id}".`);
  return item;
}
export const worldOf = (data: GameData, id: string): World => find(data.worlds, id, 'world');
/** Some worlds wait until something has happened. "withTowns" opens them when it has. */
export const isOpen = (world: World): boolean => !world.opens || !!world.open;
/** The world that a town stands on. For a world itself, that is its own name. */
export const bodyOf = (world: World): string => world.of ?? world.id;
export const bodyName = (data: GameData, world: World): string => worldOf(data, bodyOf(world)).name;
/** What a place is called when it matters which town it is. */
export const townName = (world: World): string => world.town ?? world.name;
/** "on Mars", or "above Venus", where nobody can stand on the ground. */
export const onWorld = (world: World): string => `${world.floats ? 'above' : 'on'} ${world.name}`;
/** The same, or "in Port Ares" if there are several towns. */
export const onOrIn = (world: World): string => (world.of || world.town ? `in ${townName(world)}` : onWorld(world));
/** Whether something can be sent to or built on this world. */
export const goesTo = (cargo: Cargo, world: World): boolean => cargo.onlyTo.length === 0 || cargo.onlyTo.includes(bodyOf(world));

export const cargoOf = (data: GameData, id: string): Cargo => find(data.cargo, id, 'cargo');
export const goodOf = (data: GameData, id: string): Good => find(data.goods, id, 'good');
export const techOf = (data: GameData, id: string): Tech => find(data.technology, id, 'technology');
export const missionOf = (data: GameData, id: string): Mission => find(data.missions, id, 'job');
export const eventOf = (data: GameData, id: string): Trouble => find(data.events, id, 'event');

/** A name for the middle of a sentence: "Reactor" becomes "reactor", but "Moon base" keeps its capital. */
export function midSentence(data: GameData, name: string): string {
  const first = name.split(' ')[0];
  return data.worlds.some(w => w.name.split(' ').includes(first)) ? name : name[0].toLowerCase() + name.slice(1);
}
