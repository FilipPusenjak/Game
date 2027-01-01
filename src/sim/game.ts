import { newColony } from './colony';
import { crewMonth } from './crew';
import { missionOf } from './data';
import { refreshContracts } from './contracts';
import { copyMarket, freshMarket } from './market';
import { freshHolidays } from './holidays';
import { freshFleet } from './fleet';
import { halves, refreshOffers } from './missions';
import { freshNewcomers } from './newcomers';
import { freshRival } from './rival';
import { rocketStats } from './rockets';
import { freshSales } from './sales';
import { freshTours } from './tours';
import { withoutTowns } from './towns';
import { freshTrade } from './trade';
import type { Colony, GameData, GameState, Stock } from './types';

export function newGame(files: GameData, luck: string): GameState {
  const data = withoutTowns(files);
  const { start, pads, rocket } = data.settings;
  const s: GameState = {
    level: data.level,
    luck,
    quiet: false,
    month: 1,
    cash: start.cashMillions,
    monthsBelowZero: 0,
    pads: [],
    crew: [],
    applicants: [],
    fallen: [],
    card: null,
    cardsSeen: [],
    alarm: null,
    nextAlarm: data.settings.emergencies.first,
    nextCard: data.settings.choices.first,
    coming: [{ month: data.rival.from, card: data.rival.hello, who: null, says: '' }],
    changes: [],
    offers: [],
    contracts: [],
    contractOffers: [],
    contractsDone: {},
    special: null,
    specialsSeen: [],
    nextSpecial: data.specials.first,
    rival: freshRival(data),
    crisis: null,
    nextCrisis: data.crises.first,
    crisesOver: [],
    office: data.settings.missions.officeAtStart,
    satellites: [],
    satellitesEver: 0,
    flights: [],
    colonies: Object.fromEntries(data.worlds.map(w => [w.id, newColony(data, w, luck)])),
    investors: { confidence: data.investors.startAt, lastAsked: null, reached: [], profit: 0, deathsCounted: 0, bought: 0, log: [] },
    market: freshMarket(data),
    trade: freshTrade(),
    tours: freshTours(),
    newcomers: freshNewcomers(),
    sales: freshSales(),
    holidays: freshHolidays(),
    suggested: [],
    goal: null,
    tally: { jobs: 0, rocketsLost: 0 },
    hold: null,
    tech: { done: [], plan: [] },
    science: { points: 0, firsts: [], answers: 0, found: {} },
    projects: { now: null, built: {} },
    events: [],
    designs: rocket.firstDesigns.map((d, i) => ({ id: i + 1, name: d.name, paint: d.paint, build: { ...d.build } })),
    flown: { ...rocket.flownAtStart },
    money: [],
    lastMoney: [],
    history: [],
    bigSpends: [],
    warnings: [],
    news: [],
    outcome: null,
    passed: [],
    towns: [],
    townJobs: {},
    mayors: {},
    voyages: [],
    reached: {},
    silence: null,
    silences: [],
    waited: 0,
    fleet: freshFleet(),
  };
  for (let id = 1; id <= pads.atStart; id++) s.pads.push({ id, readyMonth: 1, job: null });
  // The first pad is already busy with a job that was signed before the game began. It never fails.
  const { mission, payMillions, monthsLeft, design } = start.firstMission;
  const { name, paint, build } = s.designs[design - 1];
  const { first, rest } = halves(data, payMillions);
  const ends = 1 + monthsLeft;
  s.pads[0].job = { kind: 'mission', mission, rocket: { name, paint, build }, risk: 0, paid: first, toCome: rest, cost: rocketStats(data, s, build).price, signed: ends - missionOf(data, mission).months, endsMonth: ends };
  refreshOffers(data, s);
  refreshContracts(data, s);
  crewMonth(data, s);
  return s;
}

/** A separate copy, so that trying something out never changes the real game. */
export function copyGame(s: GameState): GameState {
  return {
    ...s,
    pads: s.pads.map(p => ({ ...p, job: p.job ? { ...p.job } : null })),
    crew: s.crew.map(p => ({ ...p })),
    applicants: s.applicants.slice(),
    offers: s.offers.slice(),
    contracts: s.contracts.map(c => ({ ...c })),
    contractsDone: { ...s.contractsDone },
    satellites: s.satellites.slice(), // neither an offer nor a satellite ever changes
    flights: s.flights.slice(), // a flight never changes once it has left
    colonies: Object.fromEntries(Object.entries(s.colonies).map(([id, c]) => [id, copyColony(c)])),
    investors: { ...s.investors },
    market: copyMarket(s.market),
    tally: { ...s.tally },
    alarm: s.alarm && { ...s.alarm, at: Object.fromEntries(Object.entries(s.alarm.at).map(([k, x]) => [k, { ...x }])), done: s.alarm.done.slice(), lost: s.alarm.lost.slice(), says: s.alarm.says.slice() },
    hold: s.hold && { ...s.hold },
    events: s.events.slice(),
    designs: s.designs.slice(), // a design is replaced, never changed
    money: s.money.map(l => ({ ...l })),
    history: s.history.slice(),
    bigSpends: s.bigSpends.slice(),
    warnings: s.warnings.slice(),
    news: s.news.slice(),
  };
}

export function copyColony(c: Colony): Colony {
  const stores: Record<string, Stock> = {};
  for (const id in c.stores) stores[id] = { earth: c.stores[id].earth, local: c.stores[id].local };
  return { ...c, stores, machines: c.machines.map(m => ({ ...m, repair: m.repair && { ...m.repair } })), arrivals: { ...c.arrivals }, materials: { ...c.materials }, rules: { ...c.rules }, shortMonths: { ...c.shortMonths } };
}
