// What a rocket can do, worked out from the parts the player chose.
import { met } from './conditions';
import { tell } from './news';
import { learn } from './science';
import { rulesFor } from './rules';
import type { Design, GameData, GameState, RocketPart } from './types';

export interface RocketStats {
  carries: number;
  price: number;
  seats: number;
  /** flights in a hundred lost near Earth */
  risk: number;
  /** flights in a hundred lost on the way to another world, landing included */
  landRisk: number;
  /** the share of that risk that comes from parts that are new */
  newness: number;
  can: string[];
}

export function partOf(data: GameData, id: string): RocketPart {
  const part = data.rocketParts.find(p => p.id === id);
  if (!part) throw new Error(`There is no rocket part called "${id}".`);
  return part;
}

/** The parts the player may use in one place on the rocket. */
export const partsFor = (data: GameData, s: GameState, slot: string) => data.rocketParts.filter(p => p.slot === slot && met(s, p.needs));

const half = (x: number) => Math.round(x * 2) / 2;

/** Give it the plain data files. What the crew and the technology change is added here. */
export function rocketStats(files: GameData, s: GameState, parts: Record<string, string>): RocketStats {
  const data = rulesFor(files, s);
  const { riskTimes, priceTimes, extraTonnes } = data.settings.rocket;
  const list = data.settings.rocket.slots.map(slot => partOf(data, parts[slot]));
  const extra = data.settings.rocket.newPartRisk;
  let lifted = 0;
  let weight = 0;
  let lift = 1;
  let price = 0;
  let times = 1;
  let risk = 0;
  let land = 0;
  let newness = 0;
  let seats = 0;
  for (const p of list) {
    if (p.tonnes > 0) lifted += p.tonnes;
    else weight -= p.tonnes;
    lift *= p.lift ?? 1;
    price += p.priceMillions;
    times *= p.priceTimes ?? 1;
    risk += p.risk;
    land += p.landRisk ?? 0;
    seats += p.seats ?? 0;
    newness += extra[s.flown[p.id] ?? 0] ?? 0;
  }
  return {
    carries: Math.max(0, Math.round(lifted * lift - weight + extraTonnes)),
    price: Math.round(price * times * priceTimes),
    seats,
    risk: half((risk + newness) * riskTimes),
    landRisk: half((risk + land + newness) * riskTimes),
    newness: half(newness * riskTimes),
    can: [...new Set(list.flatMap(p => p.can))],
  };
}

export const designOf = (s: GameState, id: number): Design | undefined => s.designs.find(d => d.id === id);

export function whyNotDesign(data: GameData, s: GameState, a: { id: number; name: string; build: Record<string, string> }): string | null {
  const known = designOf(s, a.id);
  if (!known && s.designs.length >= data.settings.rocket.mostDesigns) return `You can keep ${data.settings.rocket.mostDesigns} designs. Change one of them instead.`;
  if (!a.name.trim()) return 'Give it a name first.';
  for (const slot of data.settings.rocket.slots) if (!partsFor(data, s, slot).some(p => p.id === a.build[slot])) return 'One of its parts is not available.';
  return null;
}

/** Every part of a rocket that has flown is a little better understood, and the first time teaches the most. */
export function countFlight(data: GameData, s: GameState, parts: Record<string, string>): void {
  const fresh = Object.values(parts).map(id => partOf(data, id)).filter(p => !s.flown[p.id] && p.priceMillions > 0);
  if (fresh.length > 0) tell(s, 'good', `First flight: ${fresh.map(p => p.name.toLowerCase()).join(' and ')}`, `Your engineers learned a lot. ${learn(s, fresh.length * data.science.newPart)}`, false);
  s.flown = { ...s.flown };
  for (const id of Object.values(parts)) s.flown[id] = (s.flown[id] ?? 0) + 1;
}
