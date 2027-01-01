// Moves the whole game forward by one month.
import { needsYou } from './advice';
import { monthName, nextWindow, windowOpen } from './calendar';
import { cashAhead } from './cash';
import { runCompany, startOfMonth } from './company';
import { payForColony, runColony } from './colony';
import { beamsMonth, payForBeams } from './beams';
import { answerForThem, drawCard } from './choices';
import { mayorLeads, startAlarm } from './alarms';
import { exploreMonth } from './exploring';
import { buysForTown, peopleOn, settlers } from './conditions';
import { crewMonth } from './crew';
import { crisisMonth } from './crises';
import { isOpen, worldOf } from './data';
import { landFlights, peopleIn } from './flights';
import { runEvents } from './events';
import { fleetMonth } from './fleet';
import { homesick, silenceMonth, warnOfShort } from './silence';
import { copyGame } from './game';
import { whyBankrupt } from './explain';
import { floatMonth } from './floats';
import { goalsMonth } from './goals';
import { birthsMonth, wiresMonth } from './great';
import { holidaysMonth } from './holidays';
import { investorOffer, investorsJudge, investorsWatch, whyNotAsk } from './investors';
import { finishHold } from './hold';
import { heatMonth } from './heat';
import { iceMonth } from './ice';
import { lakeMonth } from './lake';
import { marketMonth, officeMonth } from './market';
import { missingMonth, newcomersMonth } from './newcomers';
import { handOver, leadTeams, mayorsBuy, mayorsMonth } from './mayors';
import { watchPrices } from './missions';
import { throwThings } from './outposts';
import { projectsMonth } from './projects';
import { railsMonth } from './rails';
import { rivalMonth } from './race';
import { scienceMonth } from './science';
import { seaMonth } from './sea';
import { rulesFor } from './rules';
import { shiftsMonth } from './shifts';
import { buyersMonth, salesMonth } from './sales';
import { newLiners, toursMonth } from './tours';
import { tankersLeave } from './tankers';
import { shareGoods, withTowns } from './towns';
import { voyagesMonth } from './voyages';
import { routesMonth, tradeMonth } from './trade';
import { wearTowns } from './wear';
import { cents } from './money';
import { tell } from './news';
import type { GameData, GameState, World } from './types';

/** Finishes this month and starts the next. Returns a new game; the old one is untouched. */
export function advance(data: GameData, before: GameState): GameState {
  if (before.outcome) return before;
  const s = copyGame(before);
  finishMonth(data, s);
  return s;
}

/** The same, but changes the game it is given. Used for trial runs, where speed matters. */
export function finishMonth(files: GameData, s: GameState): void {
  let data = withTowns(files, s);
  handOver(data, s);
  answerForThem(data, s);
  mayorsBuy(data, s);
  // While Earth is silent, everything that waits for an answer from there stands still.
  const earth = !s.silence;
  if (earth) {
    runCompany(rulesFor(data, s), s);
    officeMonth(data, s);
  }
  payForBeams(data, s);
  for (const { id } of data.worlds) {
    const rules = rulesFor(data, s, id);
    payForColony(rules, s, worldOf(rules, id));
    runColony(rules, s, worldOf(rules, id));
  }
  tankersLeave(data, s);
  throwThings(data, s);
  shareGoods(data, s);
  fleetMonth(data, s);
  tradeMonth(data, s);
  toursMonth(data, s);
  holidaysMonth(data, s);
  shiftsMonth(data, s);
  missingMonth(data, s);
  homesick(data, s);
  birthsMonth(data, s);
  if (earth) salesMonth(data, s);
  projectsMonth(data, s);
  wearTowns(data, s);
  if (earth) investorsWatch(data, s);
  if (!s.outcome) checkSomebodyLeft(data, s);
  if (!s.outcome && earth) checkBankruptcy(data, s);

  const net = cents(s.money.reduce((sum, l) => sum + l.amount, 0));
  s.history.push({ month: s.month, cash: s.cash, net, people: settlers(data, s) });
  s.lastMoney = s.money;
  s.money = [];
  if (s.outcome) return;

  s.month += 1;
  data = withTowns(files, s); // a new main job may help from today
  silenceMonth(data, s);
  data = withTowns(files, s);
  if (!s.silence) {
    crisisMonth(data, s);
    startOfMonth(data, s);
  }
  crewMonth(data, s);
  // A town in the sky sinks before new ships land, so the player can always hang up new balloons first.
  floatMonth(data, s);
  railsMonth(data, s);
  iceMonth(data, s);
  landFlights(data, s);
  lakeMonth(data, s);
  if (!s.silence) marketMonth(data, s);
  routesMonth(data, s);
  newLiners(data, s);
  newcomersMonth(data, s);
  if (!s.silence) buyersMonth(data, s);
  voyagesMonth(data, s);
  seaMonth(data, s);
  scienceMonth(data, s);
  runEvents(data, s);
  finishHold(data, s);
  if (!s.silence) rivalMonth(data, s);
  mayorsMonth(data, s);
  beamsMonth(data, s);
  wiresMonth(data, s);
  heatMonth(data, s);
  restOfMorning(data, s);
}

/** What else happens on the first day of a month, once the final test is judged. */
export function restOfMorning(data: GameData, s: GameState): void {
  drawCard(data, s);
  exploreMonth(data, s);
  startAlarm(data, s);
  if (mayorLeads(data, s)) leadTeams(data, s);
  warnOfShort(data, s);
  if (s.silence) return;
  watchPrices(data, s);
  investorsJudge(data, s);
  goalsMonth(data, s);
  remindAboutWindows(data, s);
}

/** Once a world has passed the final test, a dead town is terrible, but only the last one ends the game. */
function checkSomebodyLeft(data: GameData, s: GameState): void {
  if (s.passed.length === 0 || data.worlds.some(w => s.colonies[w.id].people > 0)) return;
  if (s.flights.some(f => f.ships.some(x => peopleIn(data, x.load) > 0)) || s.voyages.some(v => v.people > 0)) return;
  s.outcome = {
    kind: 'colonyDied',
    month: s.month,
    title: 'Nobody is left away from Earth',
    why: ['The last town is empty. Humanity has only one home again.', ...s.news.filter(n => n.tone === 'bad' && n.month >= s.month - 3).slice(-2).map(n => `${n.title}. ${n.text}`)],
  };
}

function checkBankruptcy(data: GameData, s: GameState): void {
  if (s.cash >= 0) {
    s.monthsBelowZero = 0;
    return;
  }
  s.monthsBelowZero += 1;
  const limit = data.settings.company.bankruptAfterMonthsBelowZero;
  if (s.monthsBelowZero >= limit) {
    s.outcome = {
      kind: 'bankrupt',
      month: s.month,
      title: 'Your company is bankrupt',
      why: s.quiet ? [] : whyBankrupt(data, s, limit, whyNotAsk(data, s) === null ? investorOffer(data, s) : 0),
    };
  } else {
    const left = limit - s.monthsBelowZero;
    tell(s, 'bad', `Overdrawn, month ${s.monthsBelowZero} of ${limit}`, `If cash is still below zero in ${left} more month${left === 1 ? '' : 's'}, the company is bankrupt.`, true);
  }
}

function remindAboutWindows(data: GameData, s: GameState): void {
  for (const world of data.worlds) {
    if (world.windows.everyMonths === 1 || world.of || !isOpen(world)) continue;
    const calls = wantsPlayer(s, world);
    if (windowOpen(world, s.month)) {
      const next = nextWindow(world, s.month + 1);
      tell(s, 'plain', `The ${world.name} window is open`, `It closes at the end of this month. The next one opens in ${monthName(data, next)}.`, calls);
    } else if (calls && windowOpen(world, s.month + 3)) {
      tell(s, 'plain', `${world.name} window in 3 months`, `It opens in ${monthName(data, s.month + 3)}. Each ship needs a free launch pad that month.`, !s.office);
    }
  }
}

/** Whether the clock stops for the window of a world. If nobody has to live there, it does so once, and later only for a crew that nobody else shops for. */
function wantsPlayer(s: GameState, world: World): boolean {
  if (world.independence) return true;
  const since = Math.max(0, ...s.passed.map(p => p.month));
  return peopleOn(s, world.id) > 0 ? !buysForTown(s, world.id) : s.colonies[world.id].flightsSent === 0 && s.month - since <= world.windows.everyMonths;
}

/** True if something happened between these two months that the player should see before going on. */
export function mustStop(data: GameData, before: GameState, s: GameState): boolean {
  if (s.outcome) return true;
  if (s.card && !before.card) return true;
  if (s.alarm && !before.alarm) return true;
  const seen = new Set(before.news);
  if (s.news.some(n => n.stop && !seen.has(n)) || (!shortOfCash(data, before) && shortOfCash(data, s))) return true;
  // While Earth is silent, "warnOfShort" says it.
  if (s.silence) return false;
  // Something will run out before help can come. That is worth knowing once, as early as possible.
  const short = runsShort(withTowns(data, s), s);
  if (short.length === 0) return false;
  const known = runsShort(withTowns(data, before), before);
  return short.some(id => !known.includes(id));
}
const runsShort = (data: GameData, s: GameState) => needsYou(data, s).filter(n => n.urgent && n.id.startsWith('short')).map(n => n.id);

/** Presses "next month" until something needs the player. */
export function skip(data: GameData, before: GameState): GameState {
  let s = before;
  for (let i = 0; i < 60; i++) {
    const last = s;
    s = advance(data, s);
    if (mustStop(data, last, s)) return s;
  }
  return s;
}

function shortOfCash(data: GameData, s: GameState): boolean {
  const { runsOut } = cashAhead(data, s);
  return runsOut !== null && runsOut - s.month <= 6;
}
