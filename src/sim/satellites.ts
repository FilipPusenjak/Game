// The company's own satellites, drawn from parts like the rockets are.
import { changeConfidence } from './investors';
import { happens } from './luck';
import { cents, spend } from './money';
import { tell } from './news';
import { met } from './conditions';
import { freePads } from './pads';
import { countFlight, designOf, rocketStats } from './rockets';
import type { GameData, GameState, Pad, Satellite, SatellitePart } from './types';

export interface SatelliteStats {
  /** what the rocket must lift to get it there */
  tonnes: number;
  price: number;
  /** what it would earn each month if it were the only one of its kind */
  earns: number;
  lasts: number;
  job: SatellitePart;
}

export function satellitePart(data: GameData, id: string): SatellitePart {
  const part = data.satelliteParts.find(p => p.id === id);
  if (!part) throw new Error(`There is no satellite part called "${id}".`);
  return part;
}
export const satellitePartsFor = (data: GameData, s: GameState, slot: string) => data.satelliteParts.filter(p => p.slot === slot && met(s, p.needs));

export function satelliteStats(data: GameData, build: Record<string, string>): SatelliteStats {
  const { slots } = data.settings.satellites;
  const list = slots.map(slot => satellitePart(data, build[slot]));
  let [tonnes, price, earns, lasts, weight] = [0, 0, 0, 0, 1];
  for (const p of list) {
    tonnes += p.tonnes ?? 0;
    price += p.priceMillions;
    earns += p.earnsMillions ?? 0;
    lasts += p.lastMonths ?? 0;
    weight *= p.weightTimes ?? 1;
  }
  for (const p of list) earns *= p.earnsTimes ?? 1;
  return { tonnes: Math.ceil(tonnes * weight), price, earns: cents(earns), lasts, job: list[0] };
}

export const working = (s: GameState): Satellite[] => s.satellites.filter(b => b.worksFrom <= s.month && b.endsMonth > s.month);
const jobOf = (data: GameData, b: Satellite) => b.build[data.settings.satellites.slots[0]];
export const watchedBy = (data: GameData, s: GameState, job: string) => working(s).some(b => jobOf(data, b) === job);

/** What each satellite earns a month. The best of a kind earns in full, and the next ones less and less. */
export function satelliteEarnings(data: GameData, list: Satellite[]): Map<number, number> {
  const out = new Map<number, number>();
  const share: Record<string, number> = {};
  const all = list.map(b => ({ b, stats: satelliteStats(data, b.build) })).sort((x, y) => y.stats.earns - x.stats.earns || x.b.id - y.b.id);
  for (const { b, stats } of all) {
    const job = stats.job.id;
    out.set(b.id, cents(stats.earns * (share[job] ?? 1)));
    share[job] = (share[job] ?? 1) * (stats.job.nextOneTimes ?? 1);
  }
  return out;
}
export function satelliteIncome(data: GameData, s: GameState): number {
  let total = 0;
  for (const n of satelliteEarnings(data, working(s)).values()) total += n;
  return cents(total);
}

const waiting = (s: GameState) => s.pads.filter(p => p.job?.kind === 'satellite').length;

export function whyNotSatellite(data: GameData, s: GameState, build: Record<string, string>, designId: number): string | null {
  const { slots, most } = data.settings.satellites;
  for (const slot of slots) if (!satellitePartsFor(data, s, slot).some(p => p.id === build[slot])) return 'One of its parts is not available.';
  if (s.satellites.length + waiting(s) >= most) return `You can look after ${most} satellites. Wait for one to wear out.`;
  if (freePads(s).length === 0) return 'Every launch pad is busy.';
  const design = designOf(s, designId);
  if (!design) return 'That rocket does not exist.';
  const { tonnes, price } = satelliteStats(data, build);
  const rocket = rocketStats(data, s, design.build);
  if (rocket.carries < tonnes) return `${design.name} carries ${rocket.carries} t. This satellite needs ${tonnes} t.`;
  const total = price + rocket.price;
  if (s.cash < total) return `You need $${total}M and have $${Math.floor(Math.max(0, s.cash))}M.`;
  return null;
}

export function buildSatellite(data: GameData, s: GameState, build: Record<string, string>, designId: number): void {
  const { slots, buildMonths } = data.settings.satellites;
  const { name, paint, build: parts } = designOf(s, designId)!;
  const rocket = rocketStats(data, s, parts);
  spend(s, 'New satellites', satelliteStats(data, build).price + rocket.price, 'investment');
  freePads(s)[0].job = { kind: 'satellite', satellite: Object.fromEntries(slots.map(x => [x, build[x]])), rocket: { name, paint, build: parts }, risk: rocket.risk, signed: s.month, endsMonth: s.month + buildMonths };
}

export function finishSatellite(data: GameData, s: GameState, pad: Pad): void {
  const { job } = pad;
  if (job?.kind !== 'satellite') return;
  const { lasts, job: what } = satelliteStats(data, job.satellite);
  countFlight(data, s, job.rocket.build);
  if (happens(job.risk, s.luck, 'satelliteFails', s.month, `pad${pad.id}`)) {
    s.tally.rocketsLost += 1;
    changeConfidence(s, -data.investors.bad.launchFailure, 'A launch failure');
    tell(s, 'bad', `${job.rocket.name} was lost`, `Your satellite (${what.name.toLowerCase()}) burned with it.`, true);
    return;
  }
  s.satellitesEver += 1;
  s.satellites.push({ id: s.satellitesEver, build: job.satellite, worksFrom: s.month, endsMonth: s.month + lasts });
  tell(s, 'good', `Your satellite is up`, `${what.name}. It works from this month. Pad ${pad.id} is free.`, !s.office);
}

/** Old satellites fall silent, and investors enjoy some of them every January. */
export function wearSatellites(data: GameData, s: GameState, january: boolean): void {
  for (const b of s.satellites) if (b.endsMonth <= s.month) tell(s, 'plain', 'A satellite is worn out', `${satelliteStats(data, b.build).job.name}: it has stopped working.`, false);
  s.satellites = s.satellites.filter(b => b.endsMonth > s.month);
  if (!january) return;
  const seen = new Set<string>();
  for (const b of working(s)) {
    const { job } = satelliteStats(data, b.build);
    if (!job.confidenceEachJanuary || seen.has(job.id)) continue;
    seen.add(job.id);
    changeConfidence(s, job.confidenceEachJanuary, `Satellite: ${job.name.toLowerCase()}`);
  }
}
