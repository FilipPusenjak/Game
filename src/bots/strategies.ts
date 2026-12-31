// Eight ways of playing, used to check that the game is fair.
import { calmRules, finishMonth, freePads, newGame, planPrice, rehearseHold, tryTo, worldOf, type GameData, type GameState, type Load } from '../sim';
import { answerAlarm } from './alarm';
import { decide } from './choices';
import { sendRovers } from './explore';
import { boardCrew, hireSomebody } from './crew';
import { MARS, planFleet, makeAtHome, unpack, type FleetPlan } from './fleet';
import { promise, shipsFromTheMoon } from './moon';
import { careForTowns } from './town';
import { reserve, runTheCompany, windowIsOpen, windowNumber, type CompanyPlan } from './toolkit';

export interface Strategy {
  id: string;
  name: string;
  about: string;
  company: CompanyPlan;
  /** the first window it sends people at */
  firstWindow: number;
  load: FleetPlan;
  /** the most ships it ever sends at once */
  mostShips: number;
  /** odds in a hundred it wants before holding; null means it never holds */
  holdAt: number | null;
}

const PHONES = { job: 'phoneDish', power: 'bigPanels', orbit: 'lowOrbit' };
const CAMERA = { job: 'earthCamera', power: 'bigPanels', orbit: 'lowOrbit' };
const WEATHER = { job: 'marsWeather', power: 'smallPanels', orbit: 'middleOrbit' };
/** The road to Mars: a crew, fuel, metal, a yard, then a factory and a second yard. */
const ROAD: Load[] = [
  { settler: 8, habitat: 1, solarField: 1, fuelWorks: 1 },
  { moonHotel: 1, solarField: 1 },
  { moonMine: 1, solarField: 1 },
  { rocketYard: 1, solarField: 1 },
  { settler: 10, habitat: 1, rover: 1 },
  { moonFactory: 1, solarField: 1 },
  { fuelWorks: 1, rocketYard: 1 },
  { settler: 8, habitat: 1, solarField: 1 },
  { testYard: 1, moonTelescope: 1 },
  { lab: 1 },
  { moonHotel: 1, solarField: 1 },
  { bigDock: 1 },
  { heliumMine: 1, solarField: 1 },
  { catapult: 1, solarField: 1 },
];
/** Good questions to answer first, then what a town of a hundred people needs. */
const WISHES = ['betterCrops', 'boosters', 'robots', 'lightHulls', 'flatPacks', 'greenValleyIdea', 'greatCabins', 'orbitFilling', 'schoolIdea', 'bigDockIdea', 'steelIdea', 'glassCityIdea', 'marsElectronics'];
const COMPANY: CompanyPlan = { lean: 0.3, pads: 5, drawsRockets: true, moon: ROAD, moonCushion: 50, moonAfter: 1, satellites: [PHONES, PHONES, CAMERA, WEATHER], cushion: 25, askBelow: Infinity, research: WISHES };
const CAREFUL: FleetPlan = { margin: 1.3, people: 118, factories: true, stormPower: 0.55, cover: 'next', coverWhenSmall: 60, goodSpots: true, safe: true, fun: true };

export const strategies: Strategy[] = [
  { id: 'careful', name: 'Careful', about: 'Grows people and factories together, holds when the odds are good.', company: COMPANY, firstWindow: 1, load: CAREFUL, mostShips: 5, holdAt: 85 },
  { id: 'peopleFirst', name: 'People first', about: 'Sends people quickly and factories only just in time.', company: { ...COMPANY, cushion: 15 }, firstWindow: 1, load: { ...CAREFUL, margin: 1, people: 112, stormPower: 0.3 }, mostShips: 5, holdAt: 70 },
  { id: 'gambler', name: 'Gambler', about: 'Holds as soon as there are 100 people, whatever the odds.', company: { ...COMPANY, cushion: 5 }, firstWindow: 1, load: { ...CAREFUL, margin: 1, people: 105, stormPower: 0.2 }, mostShips: 6, holdAt: 0 },
  { id: 'everyday', name: 'Everyday', about: 'Picks good work and draws rockets, but builds anywhere and lets the town look after itself.', company: { ...COMPANY, lean: 0, pads: 4, moon: ROAD.slice(0, 4), satellites: [PHONES], cushion: 40, askBelow: 80 }, firstWindow: 1, load: { ...CAREFUL, margin: 1.1, people: 110, stormPower: 0.4, cover: 'afterNext', goodSpots: false, fun: false }, mostShips: 4, holdAt: 70 },
  { id: 'beginner', name: 'Beginner', about: 'Picks work carelessly, builds anywhere, holds at a coin toss.', company: { ...COMPANY, lean: 0, pads: 4, drawsRockets: false, moon: ROAD.slice(0, 4), satellites: [PHONES], cushion: 40, askBelow: 80, careless: true }, firstWindow: 1, load: { ...CAREFUL, margin: 0.9, people: 110, stormPower: 0.3, cover: 'afterNext', coverWhenSmall: 60, goodSpots: false, safe: false, fun: false }, mostShips: 4, holdAt: 50 },
  { id: 'stockpiler', name: 'Stockpiler', about: 'Never builds a factory. Relies on full stores.', company: { ...COMPANY, research: [] }, firstWindow: 1, load: { ...CAREFUL, margin: 1, people: 110, factories: false, stormPower: 1 }, mostShips: 5, holdAt: 0 },
  { id: 'businessFirst', name: 'Business first', about: 'Ignores Mars until the fifth window.', company: { ...COMPANY, pads: 6, satellites: [PHONES, PHONES, PHONES, CAMERA, CAMERA] }, firstWindow: 5, load: CAREFUL, mostShips: 6, holdAt: 85 },
  { id: 'neverHolds', name: 'Never holds', about: 'Plays carefully but never dares to miss a window.', company: COMPANY, firstWindow: 1, load: CAREFUL, mostShips: 5, holdAt: null },
];

export interface Result {
  end: 'won' | 'bankrupt' | 'colonyDied' | 'unfinished';
  month: number;
  windows: number;
  people: number;
  deaths: number;
  holds: number;
  /** odds shown when it first held */
  firstOdds: number | null;
  /** odds shown the first time there were enough people to ask */
  firstSeen: number | null;
}

export const LAST_WINDOW = 14;

/** Plays one whole game. Never touches the real luck, only sees what a person sees. */
export function playGame(data: GameData, bot: Strategy, luck: string, trials = 40, diary?: string[], watch?: (s: GameState) => void): Result {
  const s: GameState = { ...newGame(data, luck), quiet: !diary };
  let dice = 1;
  for (const c of luck) dice = (dice * 31 + c.charCodeAt(0)) >>> 0;
  const pick = (n: number) => {
    dice = (Math.imul(dice, 1103515245) + 12345) >>> 0;
    return Math.floor((dice / 4294967296) * n);
  };
  let holds = 0;
  let firstOdds: number | null = null;
  let firstSeen: number | null = null;
  let window = 0;

  while (!s.outcome && s.passed.length === 0 && window <= LAST_WINDOW) {
    // Time stands still for these, so they come before anything else.
    if (s.alarm) answerAlarm(data, s, !!bot.company.careless);
    decide(data, s, !!bot.company.careless, pick);
    const rules = calmRules(data, s, MARS);
    window = windowNumber(data, s);
    if (windowIsOpen(data, s) && window >= bot.firstWindow) {
      const world = worldOf(rules, MARS);
      const here = s.colonies[MARS].people;
      let held = false;
      if (world.independence && here >= world.independence.peopleToHold) {
        const { won } = rehearseHold(data, s, MARS, trials);
        const odds = Math.round((100 * won) / trials);
        firstSeen ??= odds;
        if (bot.holdAt !== null && odds >= bot.holdAt) {
          held = tryTo(data, s, { do: 'hold', world: MARS });
          if (held) {
            holds++;
            firstOdds ??= odds;
          }
        }
      }
      if (!held) {
        const budget = s.cash - bot.company.cushion - reserve(data, s, bot.company.lean);
        const fromMoon = shipsFromTheMoon(data, s);
        for (let ships = Math.min(bot.mostShips, freePads(s).length, here === 0 ? 2 : 9); ships >= 0; ships--) {
          const plan = planFleet(rules, s, ships, fromMoon, budget, bot.load);
          if (!plan) continue;
          const price = planPrice(rules, s, plan);
          if (tryTo(data, s, { do: 'launch', world: MARS, ships: boardCrew(data, s, plan) })) {
            diary?.push(`window ${window}, month ${s.month}: ${here} people, $${Math.round(price)}M spent, $${Math.round(s.cash)}M left, ${plan.map(p => `[${p.from ?? ''}${p.design}: ${Object.entries(p.load).map(([id, n]) => `${n} ${id}`).join(', ')}]`).join(' ')}`);
            break;
          }
        }
      }
    }
    const ships = window + 1 < bot.firstWindow ? 0 : Math.min(bot.mostShips, window + 1);
    sendRovers(data, s, !!bot.company.careless);
    promise(data, s, !!bot.company.careless, pick);
    hireSomebody(data, s, !!bot.company.careless);
    if (bot.load.fun) careForTowns(data, s);
    runTheCompany(data, s, bot.company, ships, pick);
    const told = s.news.length;
    finishMonth(data, s);
    makeAtHome(data, rules, s, bot.load);
    unpack(data, s, bot.load);
    watch?.(s);
    if (diary) for (const n of s.news.slice(told)) if (n.tone === 'bad') diary.push(`  ${n.month}: ${n.title}. ${n.text}`);
  }
  const { people, deaths } = s.colonies[MARS];
  return { end: s.passed.length > 0 ? 'won' : s.outcome?.kind ?? 'unfinished', month: s.month, windows: windowNumber(data, s), people, deaths, holds, firstOdds, firstSeen };
}
