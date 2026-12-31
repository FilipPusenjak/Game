// Voyages: explorers leave from a dock for worlds where nobody has been. Which worlds there are, how far
// away they are and what an explorer finds there is in solarSystem.json.
import { monthName } from './calendar';
import { planMonth } from './colony';
import { cargoOf, onOrIn, worldOf } from './data';
import { peopleOut } from './exploring';
import { changeConfidence } from './investors';
import { happens } from './luck';
import { settle } from './map';
import { cents, spend } from './money';
import { tell } from './news';
import { takeMaterials } from './ports';
import { rulesFor } from './rules';
import { learn } from './science';
import type { GameData, GameState, Machine, Place, Voyage, VoyageWay } from './types';

export const placeOf = (data: GameData, id: string): Place | undefined => data.solarSystem.places.find(p => p.id === id);
export const wayOf = (data: GameData, id: string): VoyageWay | undefined => data.solarSystem.ways.find(w => w.id === id);

/** Still on the way there. A ship that was there already and is flying home needs no dock. */
export const outbound = (s: GameState): Voyage[] => s.voyages.filter(v => v.arrives > s.month);

/** The docks of a world: how many voyages they can look after at once, and how many of those are free. */
export function docksOn(files: GameData, s: GameState, worldId: string): { all: number; free: number } {
  const c = s.colonies[worldId];
  if (!c || c.people === 0) return { all: 0, free: 0 };
  const data = rulesFor(files, s, worldId);
  const working = planMonth(data, c, s.month).running.reduce((n, m) => n + (cargoOf(data, m.cargo).docks ?? 0), 0);
  const all = working === 0 ? 0 : working + data.settings.voyages.extraDocks;
  return { all, free: Math.max(0, all - outbound(s).filter(v => v.from === worldId).length) };
}

/** Ships that stand ready on a world. */
export const explorersOn = (data: GameData, s: GameState, worldId: string): Machine[] =>
  (s.colonies[worldId]?.machines ?? []).filter(m => cargoOf(data, m.cargo).explores && m.spot !== null && m.outUntil <= s.month);

export interface VoyagePlan {
  months: number;
  uses: Record<string, number>;
  millions: number;
  /** the chance in a hundred that the ship is lost */
  risk: number;
  people: number;
  science: number;
  /** the month when it is home again, or null if it stays there */
  back: number | null;
}

/** What a voyage from this world would take, as things are now. */
export function voyagePlan(files: GameData, s: GameState, worldId: string, to: string, way: string): VoyagePlan | null {
  const trip = placeOf(files, to)?.trip;
  const how = wayOf(files, way);
  if (!trip || !how) return null;
  const { fuelTimes, monthsTimes, riskTimes } = rulesFor(files, s, worldId).settings.voyages;
  const months = Math.max(1, Math.round(trip.months * monthsTimes));
  return {
    months,
    uses: Object.fromEntries(Object.entries(trip.uses).map(([id, n]) => [id, Math.round(n * fuelTimes * how.fuelTimes)])),
    millions: trip.millions,
    risk: Math.round(trip.risk * riskTimes * how.riskTimes),
    people: how.people,
    science: Math.round(trip.science * how.scienceTimes),
    back: how.comesBack ? s.month + 2 * months : null,
  };
}

export function whyNotVoyage(files: GameData, s: GameState, a: { world: string; to: string; way: string }): string | null {
  const place = placeOf(files, a.to);
  const c = s.colonies[a.world];
  const plan = voyagePlan(files, s, a.world, a.to, a.way);
  if (!c || !place || !plan) return 'Nobody can fly there.';
  if (s.reached[a.to] !== undefined) return 'Your explorers have been there.';
  if (outbound(s).some(v => v.to === a.to)) return 'An explorer is on its way there.';
  const world = worldOf(files, a.world);
  const docks = docksOn(files, s, a.world);
  if (docks.all === 0) return `Explorers leave from a dock ${onOrIn(world)}, and no dock is working.`;
  if (docks.free === 0) return `${docks.all === 1 ? 'Your dock looks' : `Your ${docks.all} docks look`} after ${docks.all === 1 ? 'another explorer' : 'other explorers'} until ${monthName(files, Math.min(...outbound(s).map(v => v.arrives)))}.`;
  if (explorersOn(files, s, a.world).length === 0) return `No explorer ship stands ready ${onOrIn(world)}.`;
  for (const [id, n] of Object.entries(plan.uses)) {
    const have = Math.floor(c.materials[id]);
    if (have < n) return `It needs ${n} t of ${files.materials.find(m => m.id === id)!.name.toLowerCase()}. You have ${have} t.`;
  }
  if (plan.people > 0) {
    const { stay } = files.settings.voyages;
    const free = c.people - peopleOut(rulesFor(files, s, a.world), c) - stay;
    if (free < plan.people) return `${plan.people} people would go, and ${stay} must stay at the port. ${c.people} live there now.`;
  }
  return s.cash < plan.millions ? `It costs $${plan.millions}M. You have $${Math.floor(Math.max(0, s.cash))}M.` : null;
}

export function sendVoyage(files: GameData, s: GameState, a: { world: string; to: string; way: string }): void {
  const plan = voyagePlan(files, s, a.world, a.to, a.way)!;
  const c = s.colonies[a.world];
  const [ship] = explorersOn(files, s, a.world);
  c.machines = c.machines.filter(m => m !== ship);
  settle(files, worldOf(files, a.world), c);
  takeMaterials(c, plan.uses);
  c.people -= plan.people;
  spend(s, 'Explorers', cents(plan.millions), 'investment');
  const arrives = s.month + plan.months;
  s.voyages = [...s.voyages, { id: ship.id, ship: ship.cargo, to: a.to, way: a.way, from: a.world, people: plan.people, left: s.month, arrives, back: plan.back, risk: plan.risk, science: plan.science, spot: ship.spot! }];
  tell(s, 'good', `An explorer is on its way to ${placeOf(files, a.to)!.name}`, `${plan.people > 0 ? `${plan.people} people are on board. ` : ''}It should arrive in ${monthName(files, arrives)}.`, false);
}

/** At the start of a month: explorers arrive, get lost, send pictures or come home. */
export function voyagesMonth(data: GameData, s: GameState): void {
  for (const v of s.voyages) {
    const place = placeOf(data, v.to)!;
    const trip = place.trip!;
    if (s.month === v.left + Math.floor((v.arrives - v.left) / 2) && s.month < v.arrives) tell(s, 'plain', `A postcard on the way to ${place.name}`, trip.postcard, false);
    if (v.arrives === s.month) arrive(data, s, v);
    else if (v.back === s.month) comeHome(data, s, v);
  }
}

function arrive(data: GameData, s: GameState, v: Voyage): void {
  const place = placeOf(data, v.to)!;
  const { bad } = data.investors;
  if (happens(v.risk, s.luck, 'voyageLost', s.month, v.id)) {
    s.voyages = s.voyages.filter(x => x !== v);
    s.tally.rocketsLost += 1;
    s.colonies[v.from].deaths += v.people;
    changeConfidence(s, -bad.shipLost, `An explorer was lost near ${place.name}`);
    tell(s, 'bad', `No word from ${place.name}`, `The explorer should have arrived, and nobody can hear it any more. ${v.people > 0 ? `${v.people} people were on board. ` : ''}Another ship can try again.`, true);
    return;
  }
  s.reached = { ...s.reached, [v.to]: s.month };
  if (v.back === null) s.voyages = s.voyages.filter(x => x !== v);
  changeConfidence(s, place.trip!.confidence, `Your explorer reached ${place.name}`);
  tell(s, 'good', `Your explorer has reached ${place.name}`, `${place.trip!.arrives} ${learn(s, v.science)}`.trim(), false);
  // What to do there is a decision, and it is the next thing the player sees.
  s.coming = [{ month: s.month, card: place.trip!.card, who: null, says: '', world: v.from }, ...s.coming];
}

/** The ship stands where it stood before, if nothing else was built there. */
function comeHome(data: GameData, s: GameState, v: Voyage): void {
  s.voyages = s.voyages.filter(x => x !== v);
  const c = s.colonies[v.from];
  c.people += v.people;
  const free = !c.machines.some(m => m.spot === v.spot);
  c.machines.push({ id: v.id, cargo: v.ship, arrived: s.month, spot: free ? v.spot : null, perks: '', outUntil: 0, hitBy: null, repair: null });
  settle(data, worldOf(data, v.from), c);
  tell(s, 'good', `${v.people} explorers are home again`, `They came back from ${placeOf(data, v.to)!.name}, with beards, stories and a box of stones. Their ship can fly again.`, false);
}
