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
    failureCostMillions: number;
    safeMonthsAtStart: number;
    breakCostMonthsOfPay: number;
  };
  satellites: { priceMillions: number; lastMonths: number; earnMillions: number[] };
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
}

export interface GameData {
  settings: Settings;
  contracts: ContractKind[];
  worlds: World[];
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

/** "investment" is money spent on things that last; it does not count as a loss. */
export type MoneyKind = 'income' | 'cost' | 'investment';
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
  /** money moved so far this month, line by line */
  money: MoneyLine[];
  /** the whole of last month, kept for the screens */
  lastMoney: MoneyLine[];
  history: MonthRecord[];
  news: News[];
  outcome: Outcome | null;
}

// ---------- everything a player can decide ----------

export type Action =
  | { do: 'sign'; pad: number; contract: string }
  | { do: 'breakContract'; pad: number }
  | { do: 'buildPad' }
  | { do: 'launchSatellites' };

export type Move = { month: number; action: Action };
