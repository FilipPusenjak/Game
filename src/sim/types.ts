// The shapes of everything in the game. Money is always in millions of dollars,
// weight in tonnes, time in months. Month 1 is the first month of the game.

// ---------- what the data files contain ----------

export type Condition =
  | { tech: string }
  | { people: number; on: string }
  | { running: string };

export type Effect = { change: string; to?: number; times?: number; plus?: number };

export interface Settings {
  start: {
    year: number;
    calendarMonth: number;
    cashMillions: number;
    firstContract: { contract: string; payMillions: number; monthsLeft: number };
  };
  pads: { atStart: number; most: number; priceMillions: number; buildMonths: number };
  company: { costMillions: number; riseEachJanuaryMillions: number; bankruptAfterMonthsBelowZero: number };
  contracts: {
    luckLow: number;
    luckHigh: number;
    /** prices hold for this many years, then fall each January by a percent of the first year's price */
    fullPayYears: number;
    payFallsEachJanuaryPercent: number;
    lowestPayPercent: number;
    failureCostMillions: number;
    safeMonthsAtStart: number;
    breakCostMonthsOfPay: number;
  };
  satellites: { priceMillions: number; lastMonths: number; earnMillions: number[] };
  breakdowns: {
    percentEachMonth: number;
    small: { sharePercent: number; tonnes: number; monthsOutLow: number; monthsOutHigh: number };
    serious: { tonnes: number; monthsOutLow: number; monthsOutHigh: number };
  };
  packing: {
    coverMonths: number;
    smallColonyPeople: number;
    smallColonyCoverMonths: number;
    firstFlightPeople: number;
  };
}

export interface ContractKind {
  id: string;
  name: string;
  note: string;
  payMillions: number;
  months: number;
  failPercent: number;
  needs: Condition[];
}

export interface World {
  id: string;
  name: string;
  note: string;
  colour: string;
  travelMonths: number;
  windows: { firstMonth: number; everyMonths: number };
  ship: {
    priceMillions: number;
    carriesTonnes: number;
    /** how many in a hundred are lost at landing */
    lostPercent: number;
    firstShipAlwaysLands: boolean;
    /** leave both out for no limit */
    mostShipsFirstFlight?: number;
    moreShipsEachFlight?: number;
  };
  peopleLiveHere: boolean;
  /** the most of each good that can be stored */
  stores: Record<string, number>;
  eachPersonBrings: Record<string, number>;
  upkeepMillions: { fixed: number; perPerson: number };
  earnsMillions: { perPerson: number; firstPeople: number };
  /** the final test: hold back every ship for one whole gap between windows. Null where it does not apply. */
  independence: { peopleToHold: number; aliveToWin: number } | null;
  localEffects: Effect[];
  incomeName: string;
  /** whether flights there count as a cost or as an investment for the yearly letter */
  spendingIs: 'cost' | 'investment';
  /** a machine that has run here this long proves its whole group, which then breaks down less elsewhere */
  provesMachines: { afterMonths: number; needs: Condition[]; breakdownsTimes: number } | null;
}

/** What running short of a good does. These are the only behaviours the rules know. */
export type WhenShort =
  | { rule: 'peopleDie'; graceMonths: number; shareDyingPercent: number }
  | { rule: 'machinesStop' }
  | { rule: 'machinesBreak'; breakTimes: number };

export interface Good {
  id: string;
  name: string;
  note: string;
  unit: string;
  eachPersonNeeds: number;
  whenShort: WhenShort;
  /** the most of any use that goods made on this world can cover */
  localAtMostPercent: number;
  /** the cargo that the Pack the essentials button uses to supply it */
  packWith: string;
}

export interface Cargo {
  id: string;
  name: string;
  plural: string;
  note: string;
  type: 'people' | 'supplies' | 'machine';
  tonnes: number;
  priceMillions: number;
  /** ids of the only worlds it can go to; empty means anywhere */
  onlyTo: string[];
  needs: Condition[];
  // supplies
  brings?: Record<string, number>;
  // machines
  group?: string;
  /** lower numbers are looked after first: mended first, and staffed first when nobody can be spared for both */
  priority?: number;
  workers?: number;
  powerKw?: number;
  makes?: Record<string, number>;
  /** machines that wear out count as coming from Earth, since only a ship can replace them */
  wearsOutAfterMonths?: number | null;
  partsEachMonth?: number;
  /** the most that may stand on one world */
  atMost?: number;
  earnsMillions?: number;
  /** effects on the rules for as long as one of these is standing somewhere */
  whileRunning?: Effect[];
  /** set by the rules: 0.5 means it breaks half as often */
  breaksTimes?: number;
}

export interface Tech {
  id: string;
  name: string;
  note: string;
  priceMillions: number;
  months: number;
  needs: Condition[];
  effects: Effect[];
}

/** Something bad that can happen to a whole world, at most once in each gap between windows. */
export interface Trouble {
  id: string;
  name: string;
  note: string;
  /** what the news says when it ends */
  over: string;
  world: string;
  needs: Condition[];
  percentEachGap: number;
  monthsLow: number;
  monthsHigh: number;
  effects: Effect[];
}

export interface Milestone {
  id: string;
  name: string;
  points: number;
  needs: Condition[];
  /** if set, it is reached once for every good whose share from Earth is this low */
  eachGoodFromEarthAtMost?: number;
  world?: string;
}

export interface InvestorRules {
  startAt: number;
  giveMoneyAt: number;
  millionsForEachPoint: number;
  monthsBetweenAsks: number;
  askingCosts: number;
  /** every January they take this share of any cash above the limit */
  payout: { cashAboveMillions: number; sharePercent: number };
  yearlyLetter: { millionsForEachPoint: number; mostUp: number; mostDown: number };
  bad: { shipLost: number; eachDeath: number; mostForDeathsInAMonth: number; launchFailure: number; emptyWindow: number; brokenContract: number };
  milestones: Milestone[];
}

export interface GameData {
  settings: Settings;
  contracts: ContractKind[];
  worlds: World[];
  goods: Good[];
  cargo: Cargo[];
  technology: Tech[];
  investors: InvestorRules;
  events: Trouble[];
}

// ---------- the state of one game ----------

export type PadJob =
  | { kind: 'contract'; contract: string; pay: number; signed: number; endsMonth: number }
  | { kind: 'launch'; what: string; endsMonth: number };

export interface Pad {
  id: number;
  readyMonth: number;
  job: PadJob | null;
}

export interface Satellite {
  id: number;
  worksFrom: number;
  endsMonth: number;
}

/** How many of each cargo item, by id. */
export type Load = Record<string, number>;

export interface Flight {
  id: string;
  world: string;
  launched: number;
  lands: number;
  /** what each ship carries */
  ships: Load[];
}

export interface Machine {
  /** permanent name, such as "mars/greenhouse/3" */
  id: string;
  cargo: string;
  arrived: number;
  /** null while it works. "tonnes" is the spare parts the repair still needs before work can start. */
  repair: { tonnes: number; months: number } | null;
}

/** Goods in store, kept apart by where they came from. */
export interface Stock {
  earth: number;
  local: number;
}

export interface Colony {
  people: number;
  deaths: number;
  stores: Record<string, Stock>;
  machines: Machine[];
  /** how many of each machine have ever arrived, used for their names */
  arrivals: Record<string, number>;
  /** months in a row that people have gone short of each good */
  shortMonths: Record<string, number>;
  /** the goods that fell short last month, whatever kind they are */
  shortNow: string[];
  flightsSent: number;
  biggestFlight: number;
}

/** "investment" is money spent on things that last, and "raised" comes from investors. Neither counts as profit or loss. */
export type MoneyKind = 'income' | 'cost' | 'investment' | 'raised';
export interface MoneyLine {
  label: string;
  amount: number;
  kind: MoneyKind;
}

export interface News {
  month: number;
  tone: 'good' | 'bad' | 'plain';
  title: string;
  text: string;
  /** true if the skip button should stop for it */
  stop: boolean;
}

export interface MonthRecord {
  month: number;
  cash: number;
  net: number;
  people: number;
}

export interface Outcome {
  kind: 'won' | 'bankrupt' | 'colonyDied';
  month: number;
  title: string;
  why: string[];
}

export interface GameState {
  luck: string;
  /** true in trial runs, which nobody reads the news of */
  quiet: boolean;
  month: number;
  cash: number;
  monthsBelowZero: number;
  pads: Pad[];
  satellites: Satellite[];
  satellitesEver: number;
  flights: Flight[];
  colonies: Record<string, Colony>;
  investors: {
    confidence: number;
    lastAsked: number | null;
    reached: string[];
    /** profit or loss since last January */
    profit: number;
    deathsCounted: number;
    /** why confidence last changed */
    log: { month: number; points: number; why: string }[];
  };
  /** set while the player is holding every ship back from a world */
  hold: { world: string; started: number; ends: number; peopleAtStart: number } | null;
  tech: { done: string[]; current: { id: string; endsMonth: number } | null };
  /** bad things going on now */
  events: { id: string; ends: number }[];
  /** groups of machines that have been proven on another world */
  proven: string[];
  /** money moved so far this month, line by line */
  money: MoneyLine[];
  /** the whole of last month, kept for the screens */
  lastMoney: MoneyLine[];
  history: MonthRecord[];
  /** large payments, kept to explain a bankruptcy */
  bigSpends: { month: number; label: string; amount: number }[];
  /** warnings the player saw and launched anyway */
  warnings: { month: number; text: string }[];
  news: News[];
  outcome: Outcome | null;
}

// ---------- everything a player can decide ----------

export type Action =
  | { do: 'sign'; pad: number; contract: string }
  | { do: 'breakContract'; pad: number }
  | { do: 'buildPad' }
  | { do: 'launchSatellites' }
  | { do: 'launch'; world: string; load: Load }
  | { do: 'research'; tech: string }
  | { do: 'hold'; world: string }
  | { do: 'askInvestors' };

export type Move = { month: number; action: Action };
