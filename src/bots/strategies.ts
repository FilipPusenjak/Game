// Seven ways of playing, used to check that the game is fair.
import { calmRules, finishMonth, moneyAfter, newGame, rehearseHold, tryTo, worldOf, type GameData, type GameState } from '../sim';
import { MARS, nextFlightCost, planLoad, runTheCompany, shipsPossible, windowIsOpen, windowNumber, type CompanyPlan, type LoadPlan } from './toolkit';

export interface Strategy {
  id: string;
  name: string;
  about: string;
  company: CompanyPlan;
  /** the first window it sends people at */
  firstWindow: number;
  load: LoadPlan;
  /** the most ships it ever sends at once */
  mostShips: number;
  /** sends fewer ships if the launch screen says that money would run out before the next window */
  readsMoneyLine: boolean;
  /** odds in a hundred it wants before holding; null means it never holds */
  holdAt: number | null;
}

const ALL_RESEARCH = ['betterCrops', 'waterFromIce', 'solarFields', 'metalFromRock', 'marsElectronics'];
const COMPANY: CompanyPlan = { pads: 5, satellites: 3, cushion: 25, askBelow: Infinity, research: ALL_RESEARCH, moon: [{ moonBase: 1 }, { moonFuelPlant: 1 }, { lifeSupportUnit: 1, reactor: 1, waterPlant: 1 }] };

export const strategies: Strategy[] = [
  { id: 'careful', name: 'Careful', about: 'Grows people and factories together, holds when the odds are good.', company: COMPANY, firstWindow: 1, load: { margin: 1.2, people: 125, factories: true, heedsWarnings: true, stormReady: true }, readsMoneyLine: true, mostShips: 5, holdAt: 85 },
  { id: 'peopleFirst', name: 'People first', about: 'Sends people quickly and factories only just in time.', company: { ...COMPANY, cushion: 15 }, firstWindow: 1, load: { margin: 0.8, people: 115, factories: true }, readsMoneyLine: true, mostShips: 5, holdAt: 70 },
  { id: 'gambler', name: 'Gambler', about: 'Holds as soon as there are 100 people, whatever the odds.', company: { ...COMPANY, cushion: 5 }, firstWindow: 1, load: { margin: 1, people: 105, factories: true }, readsMoneyLine: false, mostShips: 6, holdAt: 0 },
  { id: 'beginner', name: 'Beginner', about: 'Picks contracts carelessly, researches late, holds at a coin toss.', company: { pads: 4, satellites: 1, cushion: 40, askBelow: 80, research: ['waterFromIce', 'betterCrops', 'solarFields', 'metalFromRock', 'marsElectronics'], moon: [{ moonBase: 1 }], careless: true }, firstWindow: 1, load: { margin: 0.9, people: 110, factories: true }, readsMoneyLine: true, mostShips: 4, holdAt: 50 },
  { id: 'stockpiler', name: 'Stockpiler', about: 'Never builds a factory. Relies on full stores.', company: { ...COMPANY, research: [] }, firstWindow: 1, load: { margin: 0, people: 110, factories: false }, readsMoneyLine: true, mostShips: 5, holdAt: 0 },
  { id: 'businessFirst', name: 'Business first', about: 'Ignores Mars until the fifth window.', company: { ...COMPANY, pads: 6, satellites: 5 }, firstWindow: 5, load: { margin: 1.2, people: 125, factories: true, heedsWarnings: true, stormReady: true }, readsMoneyLine: true, mostShips: 6, holdAt: 85 },
  { id: 'neverHolds', name: 'Never holds', about: 'Plays carefully but never dares to miss a window.', company: COMPANY, firstWindow: 1, load: { margin: 1.2, people: 125, factories: true, heedsWarnings: true, stormReady: true }, readsMoneyLine: true, mostShips: 5, holdAt: null },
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

  while (!s.outcome && window <= LAST_WINDOW) {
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
        const cushion = bot.company.cushion;
        for (let ships = Math.min(bot.mostShips, shipsPossible(rules, s, cushion)); ships > 0; ships--) {
          const load = here === 0 ? planLoad(rules, s, 1, s.cash - cushion, { ...bot.load, people: 4, factories: false }) : planLoad(rules, s, ships, s.cash - cushion, bot.load);
          if (load && ships > 1 && bot.readsMoneyLine && moneyAfter(rules, s, world, load).busy < 0) continue;
          if (load && tryTo(data, s, { do: 'launch', world: MARS, load })) {
            diary?.push(`window ${window}, month ${s.month}: ${here} people, $${Math.round(s.cash)}M left, ${ships} ships ${JSON.stringify(load)}`);
            break;
          }
        }
      }
    }
    const next = Math.min(bot.mostShips, Math.max(1, s.colonies[MARS].biggestFlight + 1));
    const ships = window + 1 < bot.firstWindow ? 0 : next;
    if (nextFlightCost(rules, s, ships) >= 0) runTheCompany(data, s, bot.company, ships, pick);
    const told = s.news.length;
    finishMonth(data, s);
    watch?.(s);
    if (diary) for (const n of s.news.slice(told)) if (n.tone === 'bad') diary.push(`  ${n.month}: ${n.title}. ${n.text}`);
  }
  const { people, deaths } = s.colonies[MARS];
  return { end: s.outcome?.kind ?? 'unfinished', month: s.month, windows: windowNumber(data, s), people, deaths, holds, firstOdds, firstSeen };
}
