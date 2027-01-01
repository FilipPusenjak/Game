// Three ways of playing on after the Mars test, used to check that the long game stays tense and fair.
import {
  allFreighters, bestSpot, cargoOf, chainNow, fillPrice, settled, silenceNeeds, trySilence, comingTo, crates, finishMonth, freePads, groupOf, holidayPlan, homesFor, isOpen, landformOf, liftAt, linerPrice, met, metals, modelPlan, monthWith, oldTowns, partPrice, placesOn, renovationPrice, routeGives, routePrice, salesEachMonth, standing, tourPlaces, tourPlan, tourRules, tradeOpen, tradePlaces, tradeRules, tryTo, usualMonthlyNet, usualPrice, wantsIn, weightOf, whyNot, windowOpen, withTowns, worldOf, yardForRoute, yardsOn,
  type GameData, type GameState, type Load, type ShipPlan,
} from '../sim';
import { answerAlarm } from './alarm';
import { decide } from './choices';
import { hireSomebody } from './crew';
import { sendRovers } from './explore';
import { MARS } from './fleet';
import { MOON, promise } from './moon';
import { playGame, strategies } from './strategies';
import { runTheCompany, type CompanyPlan } from './toolkit';

export interface LatePlayer {
  id: string;
  name: string;
  about: string;
  /** the kind of mayor for every town, and what they may spend at each window */
  mayor: string;
  budget: number;
  /** towns on Mars to work towards */
  towns: number;
  /** cash it wants before it begins something big */
  rich: number;
  /** how ready it gets for a crisis, and whether it thinks before it answers */
  prepares: boolean;
  /** how old a town may get before it is renovated */
  renovatesAt: number;
  careless: boolean;
  /** how far it lets a price fall before it stops selling, or null if the sales office sells by its own rule */
  sellsTo: number | null;
  /** it opens a trade route if that pays for itself within so many years */
  trades: number;
  /** tours, settlers and the shop: looks at them again every few months, or only once */
  hosts: 'well' | 'once';
  /** it gets ready for the long silence, and begins it when the rehearsals go well */
  silence: boolean;
  /** after this many years it only presses "Go on"; null means never */
  stopsAfter: number | null;
}

export const latePlayers: LatePlayer[] = [
  { id: 'keen', name: 'Keen', about: 'Mayors everywhere, new towns, Ceres and explorers, and ready for every crisis.', mayor: 'builderMayor', budget: 200, towns: 3, rich: 260, prepares: true, renovatesAt: 40, careless: false, sellsTo: 0.45, trades: 9, hosts: 'well', silence: true, stopsAfter: null },
  { id: 'easygoing', name: 'Easygoing', about: 'Mayors and a second town, then Ceres. Gets ready for a crisis only now and then, and often picks at random.', mayor: 'kindMayor', budget: 200, towns: 2, rich: 260, prepares: false, renovatesAt: 70, careless: true, sellsTo: null, trades: 5, hosts: 'once', silence: false, stopsAfter: null },
  { id: 'lazy', name: 'Lazy', about: 'Plays like the keen one for six years, then only presses "Go on".', mayor: 'builderMayor', budget: 200, towns: 3, rich: 260, prepares: true, renovatesAt: 40, careless: false, sellsTo: 0.45, trades: 9, hosts: 'well', silence: true, stopsAfter: 6 },
];

/** What goes to Ceres, window after window. What does not fit or costs too much stays behind, the last first. */
const TO_CERES: Load[] = [
  { settler: 14, habitat: 2, reactor: 2, waterPlant: 2, iceWorks: 2, gravityWheel: 1, dock: 1 },
  { settler: 14, habitat: 1, reactor: 2, dock: 1, iceWorks: 1, explorer: 1, clubHouse: 1, tugStation: 1 },
  { settler: 10, habitat: 1, reactor: 1, dock: 1, explorer: 1, waterPlant: 1, moonMine: 1, tankerDock: 1, lighthouse: 1 },
  { reactor: 3, explorer: 1, gardenDome: 1, iceWorks: 1, tugStation: 1 },
  { reactor: 3, explorer: 1, settler: 8, habitat: 1 },
];
/** What goes to Venus. Balloons first, because everything else is heavy. */
const TO_VENUS: Load[] = [
  { settler: 10, habitat: 1, balloon: 2, cloudStill: 1, solarField: 2, cloudHotel: 1 },
  { balloon: 3, settler: 10, habitat: 1, cloudStill: 1, solarField: 2, cloudHotel: 1, sunDeck: 1 },
  { balloon: 3, settler: 10, habitat: 1, cloudStill: 1, solarField: 2, cloudHotel: 1, clubHouse: 1, sunDeck: 1 },
  { balloon: 3, settler: 8, habitat: 1, solarField: 2, cloudHotel: 1, clinic: 1 },
];
const VENUS = 'venusSky';
/** What goes to Mercury: first what the train needs to drive, then mirrors and cannons in pairs. */
const TO_MERCURY: Load[] = [
  { settler: 10, railDrill: 2, iceCatcher: 1, habitat: 1, mirrorWagon: 2, sunCannon: 1, clubHouse: 1 },
  { settler: 10, railDrill: 1, habitat: 1, iceCatcher: 1, mirrorWagon: 2, sunCannon: 2 },
  { settler: 8, habitat: 1, mirrorWagon: 2, sunCannon: 2, iceBar: 1, silverDrill: 1, railCrane: 1 },
  { settler: 8, habitat: 1, mirrorWagon: 2, sunCannon: 2, silverDrill: 1 },
];
const MERCURY = 'dawnTrain';
/** What goes to Europa: rooms and labs first, then docks and wet labs once the sea is near. */
const TO_EUROPA: Load[] = [
  { settler: 12, habitat: 1, meltDrill: 2, iceMelter: 1, reactor: 1, waterWall: 1, deepLab: 1 },
  { settler: 10, habitat: 1, iceMelter: 1, reactor: 1, subDock: 1, wetLab: 1, clubHouse: 1 },
  { settler: 8, habitat: 1, reactor: 1, wetLab: 1, deepLab: 1, iceMelter: 1, springTurbine: 1 },
  { settler: 8, habitat: 1, subDock: 1, deepLab: 1, glassBell: 1, springTurbine: 1 },
];
const EUROPA = 'europa';
/** What goes to Titan: everything for the first tanker at once, then more of each. */
const TO_TITAN: Load[] = [
  { settler: 12, habitat: 1, reactor: 1, iceMelter: 1, boatHouse: 1, refinery: 1, fillingStation: 1 },
  { settler: 10, habitat: 1, reactor: 1, iceMelter: 1, lakePump: 2, steamHouse: 1, boatHouse: 1 },
  { settler: 8, habitat: 1, reactor: 1, refinery: 1, boatHouse: 1, fillingStation: 1, iceMelter: 1 },
];
const TITAN = 'kraken';
const CERES = 'ceres';
const PEOPLE = 'settler';
/** cash that these players keep for a bad year */
const CUSHION = 120;
const FAR = ['venus', 'mercury', 'jupiterMoons', 'titan'];
const TOWN_JOBS = ['miningTown', 'touristTown', 'foodTown', 'factoryTown'];
/** cash that has to be left after a part of the company was bought back */
const AFTER_BUYING = 200;

/** Sends a load with one ship for people and one for things, from the Moon if it can build them. Gives true if something left. */
function sendTo(data: GameData, s: GameState, world: string, wanted: Load, keep: number): boolean {
  const load = { ...wanted };
  const yard = yardsOn(data, s, MOON).length > 0 ? [MOON, undefined] : [undefined];
  for (;;) {
    const entries = Object.entries(load);
    const people = Object.fromEntries(entries.filter(([id]) => id === PEOPLE));
    const things = Object.fromEntries(entries.filter(([id]) => id !== PEOPLE));
    const loads = [people, things].filter(x => Object.keys(x).length > 0);
    if (loads.length === 0) return false;
    const pick = (i: number, ships: ShipPlan[]): boolean => {
      if (i === loads.length) {
        const before = s.cash;
        if (whyNot(data, s, { do: 'launch', world, ships })) return false;
        const copy = structuredClone(s);
        tryTo(data, copy, { do: 'launch', world, ships });
        return before - (before - copy.cash) >= keep && tryTo(data, s, { do: 'launch', world, ships });
      }
      for (const from of yard) for (const d of s.designs) if (pick(i + 1, [...ships, { design: d.id, load: loads[i], ...(from ? { from } : {}) }])) return true;
      return false;
    };
    if (pick(0, [])) return true;
    const last = entries.filter(([id]) => id !== PEOPLE).pop() ?? entries.pop();
    if (!last) return false;
    delete load[last[0]];
  }
}

export interface LateResult {
  /** how it ended, or "goes on" */
  end: 'bankrupt' | 'everybodyDied' | 'goesOn';
  years: number;
  people: number;
  most: number;
  deaths: number;
  townsLost: number;
  reached: number;
  /** the least cash at any time, and cash at the end */
  least: number;
  cash: number;
  /** months with less than nothing in the bank */
  red: number;
  /** how often it began the long silence, and whether it passed */
  silences: number;
  silent: boolean;
}

const everybody = (s: GameState) => Object.values(s.colonies).reduce((n, c) => n + c.people, 0);

/** Bankrupt, everybody dead, a whole town lost, or nearly a third of the people gone. */
export const inTrouble = (r: LateResult) => r.end !== 'goesOn' || r.townsLost > 0 || r.people < r.most * 0.7;

/** The careful player's game on the day when Mars passes its test, or null if that never happens with this luck. */
export function passTheTest(data: GameData, luck: string): GameState | null {
  let last: GameState | null = null;
  playGame(data, strategies.find(b => b.id === 'careful')!, luck, 20, undefined, s => { last = s; });
  return last && (last as GameState).passed.length > 0 ? last : null;
}

/** How they answer the questions that come after the first hour. Without these, whole rows of ideas stay shut for ever. */
const ANSWERS = ['brightPanels', 'steadyBuyers', 'robotPilots', 'travelBooks', 'openPort', 'shortBreaks', 'secondHandRails', 'longBatteries', 'bigBoats'];

/** Plays on from a game that has passed the test. It changes the game it is given. */
export function playOn(files: GameData, s: GameState, bot: LatePlayer, luck: string, years: number, watch?: (s: GameState) => void): LateResult {
  let dice = 7;
  for (const c of luck) dice = (dice * 31 + c.charCodeAt(0)) >>> 0;
  const pick = (n: number) => {
    dice = (Math.imul(dice, 1103515245) + 12345) >>> 0;
    return Math.floor((dice / 4294967296) * n);
  };
  const began = s.month;
  const diedBefore = Object.values(s.colonies).reduce((n, c) => n + c.deaths, 0);
  const lived = new Set<string>();
  const lost = new Set<string>();
  let [most, least, red, step, flown, rolling] = [everybody(s), s.cash, 0, 0, 0, 0];
  const landed: Record<string, number> = { [EUROPA]: 0, [TITAN]: 0 };
  const first = strategies.find(b => b.id === (bot.careless ? 'everyday' : 'careful'))!.company;
  const company: CompanyPlan = { ...first, research: [...first.research, ...ANSWERS], pads: 4, office: true, cushion: CUSHION };

  while (!s.outcome && s.month < began + years * 12) {
    const data = withTowns(files, s);
    const asleep = bot.stopsAfter !== null && s.month >= began + bot.stopsAfter * 12;
    if (asleep) onlyGoOn(data, s);
    else {
      if (s.alarm) answerAlarm(data, s, bot.careless);
      decide(data, s, bot.careless, pick);
      look(data, s);
      sendRovers(data, s, bot.careless);
      promise(data, s, bot.careless, pick);
      hireSomebody(data, s, bot.careless);
      runTheCompany(files, s, bot.prepares ? company : { ...company, careless: false }, Math.min(2, placesOn(s, MARS).length), pick, bot.prepares);
    }
    finishMonth(files, s);
    for (const [id, c] of Object.entries(s.colonies)) {
      if (c.people > 0) lived.add(id);
      else if (lived.has(id)) lost.add(id);
    }
    most = Math.max(most, everybody(s));
    least = Math.min(least, s.cash);
    if (s.cash < 0) red++;
    watch?.(s);
  }
  return {
    end: !s.outcome ? 'goesOn' : s.outcome.kind === 'bankrupt' ? 'bankrupt' : 'everybodyDied',
    years: Math.round((s.month - began) / 1.2) / 10, people: everybody(s), most, deaths: Object.values(s.colonies).reduce((n, c) => n + c.deaths, 0) - diedBefore,
    townsLost: lost.size, reached: Object.keys(s.reached).length, least: Math.round(least), cash: Math.round(s.cash), red, silences: s.silences.length + (s.silence ? 1 : 0), silent: s.silences.some(x => x.won),
  };

  /** Metal that lies on Earth: by hand down to a certain price, or by the rule of the sales office. */
  function sellMetals(s: GameState): void {
    for (const { id } of metals(files)) {
      if (bot.sellsTo === null) {
        if (!s.market.rules[id]) tryTo(files, s, { do: 'sellRule', ore: id, rule: 'good' });
        continue;
      }
      for (let n = 0; n < 200 && s.market.stock[id] > 0 && (s.market.level[id] > bot.sellsTo || s.cash < CUSHION / 2); n++) if (!tryTo(files, s, { do: 'sell', ore: id, tonnes: Math.min(1, s.market.stock[id]) })) break;
    }
  }

  /** The trade route, or the bigger size of one, that pays for itself first. */
  function trade(s: GameState): void {
    if (!tradeOpen(files, s) || s.cash < bot.rich) return;
    const rules = tradeRules(files, s);
    const places = tradePlaces(rules, s).map(w => w.id);
    const yard = yardForRoute(files, s);
    let best: { from: string; to: string; yard?: string; years: number } | null = null;
    for (const [i, from] of places.entries()) for (const to of places.slice(i + 1)) {
      for (const one of [...(yard && !yard.short ? [{ from, to, yard: yard.world }] : []), { from, to }]) {
        if (whyNot(files, s, { do: 'route', ...one })) continue;
        const price = routePrice(rules, s, from, to, 'yard' in one ? one.yard : undefined);
        const { millions } = routeGives(files, s, from, to);
        const years = millions > 0 ? price / millions / 12 : Infinity;
        if (s.cash - price > CUSHION && (years <= bot.trades || (years <= 30 && s.cash > 6 * price)) && (!best || years < best.years)) best = { ...one, years };
        break;
      }
    }
    if (best) tryTo(files, s, { do: 'route', from: best.from, to: best.to, ...(best.yard ? { yard: best.yard } : {}) });
  }

  /** Guests, settlers, rockets and ideas for sale. */
  function host(s: GameState, earns: boolean): void {
    const data = withTowns(files, s);
    const well = bot.hosts === 'well';
    const { asking } = s.newcomers;
    if (asking && s.cash > bot.rich / 2 && (earns || s.cash > 2 * bot.rich)) {
      const g = groupOf(data, asking.id);
      // Good players send one group at a time to a town, and only as many as there is room for.
      const room = (id: string) => s.colonies[id].people + comingTo(data, s, id) + g.people <= s.colonies[id].map.length * 2.4 && !s.newcomers.coming.some(x => x.town === id) && !Object.values(s.newcomers.homes).some(h => h.town === id && h.happy === null);
      const towns = homesFor(data, s).filter(w => !well || room(w.id)).map(w => ({ id: w.id, ok: wantsIn(data, s, g, w.id).filter(x => x.ok).length }));
      towns.sort((a, b) => b.ok - a.ok);
      const to = towns[0];
      // Everybody reads on the card whether the company can pay for them for long.
      if (to && (monthWith(data, s, g, to.id).lasts || s.cash > 3 * bot.rich)) tryTo(files, s, { do: 'welcome', town: to.id });
    }
    if (s.sales.buyer) tryTo(files, s, { do: 'buyer', answer: well && s.investors.confidence < 60 ? 'give' : 'sell' });
    if (well ? s.month % 6 !== 0 : s.month % 12 !== 0) return;
    const ids = tourPlaces(data, s).map(w => w.id);
    const ways = ids.reduce<string[][]>((all, id) => [...all, ...all.map(x => [...x, id])], [[]]).filter(x => x.length > 0 && x.length <= data.tours.mostStops);
    const bestTour = (then: GameState) => ways.flatMap(stops => data.tours.cabins.map(c => ({ stops, cabin: c.id, net: tourPlan(data, then, stops, c.id).net }))).sort((a, b) => b.net - a.net)[0];
    for (const l of s.tours.liners) {
      const now = tourPlan(data, s, l.stops, l.cabin).net;
      const best = bestTour(s);
      if (best && best.net > now + (well ? 1 : 3)) tryTo(files, s, { do: 'tour', liner: l.id, stops: best.stops, cabin: best.cabin });
    }
    const rules = tourRules(files, s);
    const yard = yardForRoute(files, s);
    const from = yard && !yard.short ? { yard: yard.world } : {};
    const price = linerPrice(rules, s, yard && !yard.short ? yard.world : undefined);
    const best = ids.length > 0 ? bestTour(s) : undefined;
    if (best && earns && s.cash - price > CUSHION && best.net > 0 && price / best.net / 12 < (s.tours.liners.length === 0 ? 7 : 5)) tryTo(files, s, { do: 'liner', name: data.tours.names[s.tours.nextId % data.tours.names.length], stops: best.stops, cabin: best.cabin, ...from });
    const models = s.designs.flatMap(d => data.sales.models.prices.map(p => ({ design: d.id, price: p.id, plan: modelPlan(files, s, { build: d.build, price: p.id }) }))).sort((a, b) => b.plan.orders * b.plan.profit - a.plan.orders * a.plan.profit);
    if (models[0] && s.cash > CUSHION && models[0].plan.orders * models[0].plan.profit > salesEachMonth(files, s) + (well ? 1.2 : 2.5)) tryTo(files, s, { do: 'model', design: models[0].design, price: models[0].price });
  }

  /** The town above Venus: as high as it can hang, and enough beds for the player's own people first. */
  function resort(data: GameData, s: GameState, earns: boolean): void {
    const venus = worldOf(data, VENUS);
    if (!isOpen(venus)) return;
    const c = s.colonies[VENUS];
    for (const m of crates(c)) {
      const spot = bestSpot(data, venus, c, m.cargo);
      if (spot !== null) tryTo(files, s, { do: 'place', world: VENUS, machine: m.id, spot });
    }
    if (windowOpen(venus, s.month) && TO_VENUS[flown] && s.cash > bot.rich && earns && freePads(s).length + yardsOn(data, s, MOON).length > 0 && sendTo(files, s, VENUS, TO_VENUS[flown], bot.rich / 3)) flown++;
    if (c.people === 0 || (bot.careless && s.month % 12 !== 0)) return;
    const weight = weightOf(data, venus, c);
    const top = bot.careless ? 2 : 3;
    let level = 0;
    while (level < top && weight < 0.85 * liftAt(files, s, VENUS, level + 1)) level++;
    if (c.floats!.goal !== level || !c.floats!.captain) tryTo(files, s, { do: 'height', world: VENUS, level, captain: true });
    const { beds, wanted } = holidayPlan(files, s);
    const own = beds === 0 ? 50 : Math.min(100, Math.ceil(wanted / beds * 10) * 10);
    if (!bot.careless && own !== s.holidays.own) tryTo(files, s, { do: 'holidays', own });
  }

  /** The train on Mercury: the foreman chooses the ways, and a mayor does the rest. */
  function station(data: GameData, s: GameState, earns: boolean): void {
    const mercury = worldOf(data, MERCURY);
    if (!isOpen(mercury)) return;
    const c = s.colonies[MERCURY];
    for (const m of crates(c)) {
      const spot = bestSpot(data, mercury, c, m.cargo);
      if (spot !== null) tryTo(files, s, { do: 'place', world: MERCURY, machine: m.id, spot });
    }
    const load = TO_MERCURY[rolling] && Object.fromEntries(Object.entries(TO_MERCURY[rolling]).filter(([id]) => cargoOf(data, id).needs.every(n => met(s, [n]))));
    if (windowOpen(mercury, s.month) && load && s.cash > bot.rich && earns && freePads(s).length + yardsOn(data, s, MOON).length > 0 && sendTo(files, s, MERCURY, load, bot.rich / 3)) rolling++;
    const goal = mercury.rolls!.start;
    if (c.people > 0 && (c.rails!.goal !== goal || !c.rails!.auto)) tryTo(files, s, { do: 'train', world: MERCURY, goal, auto: true });
  }

  /** The town under the ice of Europa, and the one beside the lake of Titan. A mayor digs, dives, sails and does the rest. */
  function outpost(data: GameData, s: GameState, earns: boolean, id: string, loads: Load[]): void {
    const world = worldOf(data, id);
    if (!isOpen(world)) return;
    const c = s.colonies[id];
    for (const m of crates(c)) {
      const spot = bestSpot(data, world, c, m.cargo);
      if (spot !== null) tryTo(files, s, { do: 'place', world: id, machine: m.id, spot });
    }
    const wanted = loads[landed[id]];
    const load = wanted && Object.fromEntries(Object.entries(wanted).filter(([what]) => cargoOf(data, what).needs.every(n => met(s, [n]))));
    if (windowOpen(world, s.month) && load && s.cash > bot.rich && earns && freePads(s).length + yardsOn(data, s, MOON).length > 0 && sendTo(files, s, id, load, bot.rich / 3)) landed[id]++;
  }

  /** The long silence: mayors build for everybody, then come freighters, and it begins once the rehearsals go well. */
  function getReady(data: GameData, s: GameState, earns: boolean): void {
    if (s.silences.some(x => x.won) || !silenceNeeds(data, s).every(n => n.ok)) return;
    if (!s.fleet.ready) tryTo(files, s, { do: 'getReady', on: true });
    const { millions } = files.silence.fleet;
    const enough = 2 * settled(data, s).length;
    if (earns && allFreighters(data, s) < enough && s.cash - millions > 2 * bot.rich) tryTo(files, s, { do: 'freighter' });
    // Once a year it looks at the same odds that the screen shows.
    if (s.month % 12 !== 0 || allFreighters(data, s) < enough || whyNot(files, s, { do: 'silence', on: true })) return;
    if (chainNow(data, s).some(r => r.need - r.makes > 0.5 && r.have / (r.need - r.makes) < files.silence.months)) return;
    for (let i = 0; i < 3; i++) if (!trySilence(data, s, i).won) return;
    if (s.cash - fillPrice(data, s) > CUSHION) tryTo(files, s, { do: 'fillUp' });
    tryTo(files, s, { do: 'silence', on: true });
  }

  /** Mayors, towns, Ceres and explorers: what is new after the Mars test. */
  function look(data: GameData, s: GameState): void {
    for (const w of data.worlds) {
      if (s.colonies[w.id].people === 0 || s.mayors[w.id] || s.cash < 120) continue;
      tryTo(files, s, { do: 'mayor', world: w.id, style: bot.mayor, budget: w.id === MOON ? 100 : bot.budget, calls: false, rules: true });
    }
    sellMetals(s);
    for (const w of oldTowns(data, s, bot.renovatesAt)) if (s.cash - renovationPrice(data, s.colonies[w.id]) > CUSHION) tryTo(files, s, { do: 'renovate', world: w.id });
    if (!s.townJobs[MARS]) tryTo(files, s, { do: 'townJob', world: MARS, job: 'miningTown' });
    const earns = usualMonthlyNet(data, s) > -6;
    if (s.towns.length + 1 < bot.towns && s.cash > bot.rich && earns) {
      const spots = s.colonies[MARS].land.map((_, i) => i).filter(i => !whyNot(files, s, { do: 'found', world: MARS, spot: i, name: 'New town', job: null }));
      // Good players look for the dearest metal that no town of theirs has yet.
      const veins = data.worlds.map(w => w.vein?.of);
      const worth = (i: number) => {
        const vein = landformOf(data, s.colonies[MARS].land[i].form).town?.vein;
        return vein && !veins.includes(vein.of) ? vein.tonnes * usualPrice(data, vein.of) : 0;
      };
      if (!bot.careless) spots.sort((a, b) => worth(b) - worth(a));
      if (spots.length > 0) tryTo(files, s, { do: 'found', world: MARS, spot: spots[bot.careless ? pick(spots.length) : 0], name: `Town ${s.towns.length + 2}`, job: TOWN_JOBS[s.towns.length] });
    }
    if (s.month % 3 === 0 && earns) trade(s);
    if (bot.silence && !s.silence) getReady(data, s, earns);
    host(s, earns);
    // First the towns, then the company itself.
    if (s.towns.length + 1 >= bot.towns && s.cash - partPrice(data, s) > AFTER_BUYING && earns) tryTo(files, s, { do: 'buyPart' });
    resort(data, s, earns);
    station(data, s, earns);
    outpost(data, s, earns, EUROPA, TO_EUROPA);
    outpost(data, s, earns, TITAN, TO_TITAN);
    const ceres = worldOf(data, CERES);
    if (!isOpen(ceres)) return;
    const c = s.colonies[CERES];
    for (const m of crates(c)) {
      const spot = bestSpot(data, ceres, c, m.cargo);
      if (spot !== null) tryTo(files, s, { do: 'place', world: CERES, machine: m.id, spot });
    }
    if (windowOpen(ceres, s.month) && TO_CERES[step] && s.cash > bot.rich && earns && freePads(s).length + yardsOn(data, s, MOON).length > 0 && sendTo(files, s, CERES, TO_CERES[step], bot.rich / 3)) step++;
    if (standing(c).length > 0 && s.cash > bot.rich / 2) for (const to of FAR) for (const way of bot.careless ? ['robotsOnly'] : ['crewOfSix', 'robotsOnly']) if (!s.reached[to]) tryTo(files, s, { do: 'voyage', world: CERES, to, way });
  }
}

/** Nobody is at the desk: the crews help themselves, and every question gets the answer that is always possible. */
export function onlyGoOn(data: GameData, s: GameState): void {
  if (s.alarm) tryTo(data, s, { do: 'handOver' });
  if (s.card) for (let k = 3; k >= 0 && s.card; k--) tryTo(data, s, { do: 'choose', option: k });
}
