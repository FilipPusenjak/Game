// The shapes of everything in the game. Money is always in millions of dollars,
// weight in tonnes, time in months. Month 1 is the first month of the game.

// ---------- what the data files contain ----------

export type Condition =
  | { tech: string }
  | { people: number; on: string }
  | { mood: number; on: string }
  /** a building of this kind, on any world unless one is named */
  | { running: string; on?: string }
  | { crew: string }
  | { after: number }
  /** jobs flown for customers, or satellites of your own, since the start */
  | { jobs: number }
  | { satellites: number }
  /** this long contract has been finished in time */
  | { contract: string }
  /** so many towns with people in them on this world */
  | { towns: number; on: string }
  /** this world has passed the final test */
  | { passed: string }
  /** explorers have reached so many new worlds */
  | { reached: number }
  /** your own explorers have been at this place */
  | { seen: string }
  /** how much is known about what lives in the sea under the ice, in steps, and how many warm springs have been found there */
  | { life: number }
  | { springs: number }
  /** about the other company: it lives at this place, so many people of yours work for it, it was first so many times, or so many races are still open */
  | { rivalOn: string }
  | { rivalHired: number }
  | { rivalFirst: number }
  | { racing: number }
  /** so many tonnes of a material lie on this world */
  | { material: string; tonnes: number; on: string }
  /** so many trade routes are working. "between" counts only those between towns on one world, or between two worlds */
  | { routes: number; between?: 'towns' | 'worlds' }
  /** so many liners are flying, so many groups of settlers have all they asked for, so many of your rockets or ideas were sold */
  | { tours: number }
  | { welcomed: number }
  | { rocketsSold: number }
  | { ideasSold: number }
  /** only on a card about a trip: so many others of the same kind are at home */
  | { helpers: number };

/** "to": null means never, for something that wears out. */
export type Effect = { change: string; to?: number | null; times?: number; plus?: number };

export interface Settings {
  start: {
    year: number;
    calendarMonth: number;
    cashMillions: number;
    /** the job already on the first pad. "design" is the number of the first rocket that flies it */
    firstMission: { mission: string; payMillions: number; monthsLeft: number; design: number };
  };
  pads: { atStart: number; most: number; priceMillions: number; buildMonths: number; smallJobsMillions: number; /** 0 while nobody may launch from Earth, and so no supply ship leaves either */ open: number };
  company: { costMillions: number; riseEachJanuaryMillions: number; bankruptAfterMonthsBelowZero: number };
  missions: {
    /** the crew and the technology change this */
    payTimes: number;
    monthsTimes: number;
    /** how many offers are open at a time, and for how long */
    open: number;
    openMonthsLow: number;
    openMonthsHigh: number;
    paidWhenSignedPercent: number;
    luckLow: number;
    luckHigh: number;
    /** prices hold for this many years, then fall each January by a percent of the first year's price */
    fullPayYears: number;
    payFallsEachJanuaryPercent: number;
    lowestPayPercent: number;
    /** what the sales office keeps of the pay when it picks the jobs */
    officeFeePercent: number;
    /** the pads that the sales office leaves for the player in a new game, or null if it starts asleep */
    officeAtStart: Office | null;
    /** each person living on another world adds this many percent back, up to the full price */
    fameForEachPersonPercent: number;
  };
  satellites: { slots: string[]; buildMonths: number; most: number };
  voyages: {
    /** what buildings and ideas do to the fuel, the time and the danger of every voyage */
    fuelTimes: number;
    monthsTimes: number;
    riskTimes: number;
    /** so many people must stay at the port */
    stay: number;
    /** voyages that can be on their way at once, on top of one for each dock */
    extraDocks: number;
  };
  /** "shipsFirst" above zero: whatever the next ships still need is dug before anything else. Mayors see to that */
  work: { handsTimes: number; shipsFirst: number };
  /** towns get old after the final test */
  wear: { years: number; /** percent that a town gets younger by itself every month */ healsEachMonth: number; step: number; worst: { workTimes: number; breaksTimes: number; mood: number }; millionsForEachBuilding: number; cheers: number; asksAt: number; badAt: number };
  /** months until the first choice, and between one and the next */
  choices: { first: number; gapLow: number; gapHigh: number };
  breakdowns: {
    percentEachMonth: number;
    small: { sharePercent: number; tonnes: number; monthsOutLow: number; monthsOutHigh: number };
    serious: { tonnes: number; monthsOutLow: number; monthsOutHigh: number };
  };
  packing: { extraMonths: number; worksShareOfTime: number };
  moving: { monthsOut: number };
  towns: {
    /** a town whose store holds less than this many months gets help from the others on its world, and those with more than that many give it */
    askBelowMonths: number;
    giveAboveMonths: number;
    /** the same as a share of a full store, whichever is less */
    askBelowShare: number;
    giveAboveShare: number;
    /** the most that comes in a month, compared with what the town uses in one */
    mostTimes: number;
    /** 1 as soon as towns on one world share their power too */
    wires: number;
    /** lorries that bring people and crates from one town to another */
    convoyMillions: number;
    convoyMonths: number;
    /** so many people must stay in the town that sends them */
    stay: number;
    /** how long a town needs before a new main job helps */
    newJobMonths: number;
  };
  mood: MoodRules;
  exploring: {
    teamPeople: number;
    /** so many people must stay in town */
    stayHome: number;
    /** there and back */
    monthsFixed: number;
    monthsEachStep: number;
    /** the chance to get into trouble */
    riskFixed: number;
    riskEachStep: number;
    riskTimes: number;
    allSeenConfidence: number;
  };
  emergencies: {
    first: number;
    gapLow: number;
    gapHigh: number;
    fewestPeople: number;
    /** teams that can go out every hour, and one more for so many people */
    teams: number;
    onePerPeople: number;
    mostTeams: number;
    riskTimes: number;
    rescueRiskTimes: number;
    mostHours: number;
    allSafeConfidence: number;
  };
  rocket: {
    /** the crew and the technology change this */
    riskTimes: number;
    priceTimes: number;
    /** what every rocket carries on top of its own strength */
    extraTonnes: number;
    /** from the top of the rocket to the bottom */
    slots: string[];
    /** extra risk from a part that has flown 0, 1, 2... times */
    newPartRisk: number[];
    mostDesigns: number;
    /** plain words for what a part can do */
    words: Record<string, string>;
    firstDesigns: { name: string; paint: number; build: Record<string, string> }[];
    flownAtStart: Record<string, number>;
  };
}

/** A kind of ground on the map. */
export interface Terrain {
  id: string;
  name: string;
  note: string;
  build: boolean;
  /** how many separate patches of it a map has, and how big each is */
  patches?: number;
  tilesLow?: number;
  tilesHigh?: number;
  /** keeps this ground in the far half of the map, so that it never hides what is behind it */
  atTheBack?: boolean;
}

export interface RocketPart {
  id: string;
  slot: string;
  name: string;
  note: string;
  /** what it adds to the load, or takes away */
  tonnes: number;
  /** engines multiply what the tank can lift */
  lift?: number;
  priceMillions: number;
  priceTimes?: number;
  /** how many flights in a hundred it ruins */
  risk: number;
  /** the same for landings on another world */
  landRisk?: number;
  seats?: number;
  /** what it makes possible, such as "big" cargo */
  can: string[];
  needs: Condition[];
}

/** What a building gains or loses from where it stands. */
export interface SpotRule {
  on?: string;
  notOn?: string;
  beside?: string;
  makesTimes?: number;
  workers?: number;
  beds?: number;
  sheltered?: boolean;
  /** for mines: how much longer the vein lasts here */
  lastsTimes?: number;
  /** the only world where this counts, such as shelter from storms that other worlds do not have */
  only?: string;
  /** only between these levels of a town that is dug into ice, counted from 0 at the top */
  from?: number;
  to?: number;
  /** how much of the radiation still gets in here */
  shieldTimes?: number;
  /** for buildings that earn money */
  earnsTimes?: number;
  /** what the building gives here, instead of its usual "whileRunning" */
  gives?: Effect[];
  /** for balloons: how much more it lifts here */
  liftsTimes?: number;
  /** for holiday hotels: how many more guests find a bed here */
  guestsTimes?: number;
  /** how much more or less the people who live here like it, in points of mood */
  cheers?: number;
  /** for buildings that are there for fun */
  cheersTimes?: number;
  bad?: boolean;
  /** how much this matters to the "best spot" helper, when it changes no number above */
  worth?: number;
  words: string;
  /** other words on some worlds */
  wordsOn?: Record<string, string>;
}

/** A kind of job that customers offer. */
export interface Mission {
  id: string;
  name: string;
  note: string;
  payMillions: number;
  months: number;
  /** how likely it is to turn up, compared with the others */
  often: number;
  /** months it stays open, if not the usual number */
  openMonths?: number;
  /** what it asks of the rocket */
  fit: { tonnes: number; seats?: number; can?: string[]; mostRisk?: number; wellTried?: boolean };
  /** what else happens when it goes well */
  done?: { confidence?: number; science?: number; words?: string };
  /** a chance that something about it comes out */
  scandal?: { percent: number; confidence: number; words: string };
  needs: Condition[];
}

/** What a job asks of the rocket that flies it. */
export type Fit = Mission['fit'];

/** Somebody who wants the same thing flown several times. */
export interface Customer {
  id: string;
  name: string;
  colour: string;
}
export interface LongContract {
  id: string;
  name: string;
  /** who wants it */
  customer: string;
  note: string;
  /** the job in missions.json that is flown again and again */
  mission: string;
  flights: number;
  /** how many of its rockets may stand on launch pads at the same time */
  atOnce: number;
  /** months from the signature until the last rocket must have flown */
  months: number;
  bonusMillions: number;
  often: number;
  /** what else happens when all of them have flown in time. "gives" says it in a few words before the player signs */
  done: Result & { gives: string };
  needs: Condition[];
}
export interface ContractRules {
  /** how many the player can have at a time, and how many are offered */
  most: number;
  offered: number;
  openMonthsLow: number;
  openMonthsHigh: number;
  /** what each flight pays, compared with a single job of the same kind */
  payPercent: number;
  /** how likely one that was finished before is to come again */
  againTimes: number;
  /** confidence lost if it is not finished in time */
  lateConfidence: number;
  customers: Customer[];
  list: LongContract[];
}

/** One way of flying a special mission. */
export interface SpecialWay {
  id: string;
  name: string;
  months: number;
  note: string;
  /** added to the danger of the rocket */
  risk?: number;
  /** added to the chances on the card that follows */
  helps?: number;
}
export interface SpecialMission {
  id: string;
  name: string;
  text: string;
  art: string;
  /** where it goes on the map of the solar system, or "sky" */
  to: string;
  payMillions: number;
  /** months the player has to decide */
  openMonths: number;
  often: number;
  fit: Fit;
  ways: SpecialWay[];
  /** the choice that waits when the rocket gets there */
  card: string;
  lost: Result;
  missed: Result;
  needs: Condition[];
}
export interface SpecialRules {
  first: number;
  gapLow: number;
  gapHigh: number;
  /** added to the chances on the card if somebody with a name is there */
  leaderHelps: number;
  list: SpecialMission[];
}

/** Something that both companies want to be first at. */
export interface Race {
  id: string;
  name: string;
  /** "Vane plans to ..." */
  plan: string;
  /** what the news says when they get there after you */
  there: string;
  /** when the player has done it */
  needs: Condition[];
  /** when it begins */
  starts: Condition[];
  /** how long they need until their ship is ready, or until they are there if there is no window */
  months: number;
  /** then they wait for the window of this world, and fly for as long as it takes */
  window?: string;
  lands?: boolean;
  /** without a window: so many of those months are the flight */
  flies?: number;
  /** where they live from then on: a world, or a place on the map of the solar system */
  place?: string;
  won: Result;
  lost: Result;
  /** what their boss says if they are first, and if they are not */
  cheer: string;
  sulk: string;
}
/** The other company. */
export interface RivalRules {
  name: string;
  /** what everybody calls it */
  short: string;
  boss: string;
  colour: string;
  /** the month in which it appears, and the card that comes with it */
  from: number;
  hello: string;
  firstCard: number;
  gapLow: number;
  gapHigh: number;
  speedTimes: number;
  customers: {
    /** how often it wants a new contract as well, and after how many months it signs it */
    wantsPercent: number;
    waitLow: number;
    waitHigh: number;
    /** how many customers it can have, and for how long */
    most: number;
    keepMonths: number;
    /** how much faster each one makes it */
    months: number;
  };
  hireMonths: number;
  /** how much faster it works after it has lost a race, and how much slower after it has won one */
  angryMonths: number;
  proudMonths: number;
  /** what the player can do about it at any time */
  outbid: { name: string; millions: number; timesEachTime: number; months: number; everyMonths: number };
  luckLow: number;
  luckHigh: number;
  luck: { id: string; name: string; says: string; months: number; often: number }[];
  quotes: { ahead: string; behind: string; even: string; truce: string };
  races: Race[];
}

/** Something that counts as preparation as long as it is true. */
export type Have =
  /** the share of all towns where one stands, or where so much lies in store */
  | { building: string }
  | { good: string; tonnes: number }
  | { good: string; months: number }
  | { mood: number }
  | { material: string; on: string; tonnes: number }
  /** one of your satellites has this part, or so many of them work */
  | { satellite: string }
  | { satellites: number }
  | { contracts: number }
  | { confidence: number }
  /** one of these ideas is finished */
  | { tech: string[] }
  | { met: Condition[] };

/** One way of getting ready for a crisis. The player begins it, or it counts by itself if it has "have". */
export interface Measure {
  id: string;
  name: string;
  note: string;
  /** how much readier it makes the company. A hundred is enough */
  points: number;
  millions?: number;
  perPerson?: number;
  perTown?: number;
  science?: number;
  /** how long it takes. It has to be finished when the crisis comes */
  months?: number;
  needs?: Condition[];
  /** the screen does not speak of it before this is true */
  shows?: Condition[];
  /** what it brings at once besides */
  now?: Result;
  /** the crews that live from supply ships get stores for so many months when the crisis comes. Its price follows from that */
  fills?: number;
  /** this many times the price comes back when it is over */
  returns?: number;
  have?: Have;
}

/** Something big that hits several worlds at once. All percents are for a force of 100 and a company that has done nothing. */
export interface Crisis {
  id: string;
  name: string;
  /** two words for small places on the screen */
  short: string;
  art: string;
  colour: string;
  often: number;
  needs: Condition[];
  /** what the news says a year before, when it comes, and when it is over */
  warning: string;
  strikes: string;
  over: string;
  months: number;
  /** nobody may launch from Earth while it lasts. Then the months depend on how ready you are, and nothing else does */
  grounds?: boolean;
  /** investors give nothing while it lasts */
  closes?: boolean;
  /** the job whose holder is best at getting ready for it */
  leader: string;
  blow: {
    /** percent of the people in every town, of the machines that break, of the buildings that are gone, of the satellites and of the cash */
    dead?: number;
    breaks?: number;
    loses?: number;
    satellites?: number;
    cash?: number;
    confidence?: number;
    effects?: (Effect & { says: string; /** only if all of this is true */ needs?: Condition[] })[];
  };
  measures: Measure[];
  /** the decision on the day when it comes */
  card: string;
  rival: { months: number; says: string };
}
export interface CrisisRules {
  /** the month of the first warning, and the months between the end of one and the next warning */
  first: number;
  gapLow: number;
  gapHigh: number;
  warnMonths: number;
  /** percent. It grows every year after the first warning */
  force: { start: number; eachYear: number; eachYearAfterTest: number; most: number; times: number };
  /** what somebody with a name adds who leads the preparations: poor, fair and great at the job */
  leaderPoints: number[];
  /** how long they must lead before all of that counts */
  leaderMonths: number;
  /** from this readiness on everybody is impressed, and below the other one everybody is angry */
  wellFrom: number;
  badBelow: number;
  well: Result;
  badly: Result;
  /** once in the year of the warning the news changes */
  twistLow: number;
  twistHigh: number;
  twists: { id: string; name: string; says: string; force?: number; months?: number; often: number }[];
  list: Crisis[];
}
/** What a crisis does, in real numbers. */
export interface Harm {
  dead: number;
  breaks: number;
  loses: number;
  satellites: number;
  cash: number;
  confidence: number;
  months: number;
  /** what changes while it lasts, in words */
  says: string[];
}
/** The crisis that is coming, or that is here. */
export interface CrisisNow {
  id: string;
  warned: number;
  strikes: number;
  twist: number;
  /** percent */
  force: number;
  /** what the player has begun: the month in which it is ready, and what it cost */
  done: Record<string, { ready: number; paid: number }>;
  leader: { person: number; job: string | null; since: number } | null;
  /** set on the day when it comes */
  ends: number | null;
  /** how hard it hits, from 0 to 1 and above */
  hit: number;
  ready: number;
  grounds: boolean;
  closes: boolean;
  harm: Harm | null;
  worst: Harm | null;
}
/** One that is over. */
export interface CrisisOver {
  id: string;
  struck: number;
  ended: number;
  ready: number;
  harm: Harm;
  /** what it would have done to a company that had not prepared at all */
  worst: Harm;
}

/** What one choice brings. */
export interface Result {
  says: string;
  cash?: number;
  confidence?: number;
  /** science points at once */
  science?: number;
  /** goods put into the stores of the world where people live, or taken out of them */
  goods?: Record<string, number>;
  goodsTimes?: Record<string, number>;
  /** people there feel this much better at once, or worse if it is below zero */
  mood?: number;
  /** changes to the rules, for so many months or for ever. The name is how it can be ended later */
  effects?: Effect[];
  /** the only world where those changes count */
  on?: string;
  months?: number;
  name?: string;
  ends?: string;
  /** buildings that stand still for a while. Any kind, if no cargo is given */
  stops?: { cargo?: string; count: number; months: number };
  destroys?: { cargo: string };
  /** they leave, go over to the other company, or come back from it */
  who?: 'leaves' | 'crosses' | 'returns';
  /** new people who move into the town the card is about */
  people?: number;
  /** months that the other company loses in every race. Below zero it wins some */
  slows?: number;
  /** months in which it leaves your customers and your people alone */
  truce?: number;
  /** money on who is first. Without a race it is the next one */
  bet?: { millions: number; race?: string };
  /** people who die, in the town the card is about */
  dead?: number;
  /** about the crisis that is here: it ends so many months sooner */
  shortens?: number;
  /** stores for so many months, for every crew that lives from supply ships */
  fills?: number;
  /** materials that come or go, for each world */
  materials?: Record<string, Record<string, number>>;
  /** people in every town feel this much better, or worse */
  moodEverywhere?: number;
  /** freighters that are lost, or come back */
  freighters?: number;
  /** tonnes of spare parts, or months of food and air, for every town */
  forAll?: Record<string, number>;
  /** what happens to the team that the card is about: it goes on as planned, or comes home without what it drove */
  scouts?: 'home' | 'gone';
  /** another card that may come later, and what the news says then if it does not */
  later?: { card: string; percent: number; low: number; high: number; otherwise?: string };
}
export interface CardOption {
  label: string;
  note: string;
  needs?: Condition[];
  now?: Result;
  chance?: { percent: number; good: Result; bad: Result };
}
/** Something that happens and asks for a decision. */
export interface Card {
  id: string;
  title: string;
  text: string;
  /** which picture the screen shows */
  art: string;
  /** how likely it is to turn up, compared with the others. 0 if only another card can bring it */
  often: number;
  /** it is about somebody with a name: "earth", a world, or "rival" for those who went over to the other company */
  who?: string;
  /** true if it is about the other company. These come at their own pace, and those that hire people away wait during a truce */
  rival?: boolean;
  hires?: boolean;
  /** true if it only comes while Earth is silent */
  silent?: boolean;
  /** the world it happens on, if that is not the first one */
  about?: string;
  needs: Condition[];
  options: CardOption[];
}

/** A job for somebody with a name. */
export interface CrewJob {
  id: string;
  /** the world it is done on, or null for Earth */
  on: string | null;
  name: string;
  /** what somebody who does it well is good at */
  skill: string;
  note: string;
  effects: Effect[];
}
export interface Flaw {
  id: string;
  name: string;
  note: string;
  staysOnEarth?: boolean;
  leavesAfterMonths?: number;
  confidenceEachJanuary?: number;
  effects: Effect[];
}
export interface CrewRules {
  hiring: { firstRounds: number[]; everyMonths: number; applicants: number; learnMonths: number };
  jobs: CrewJob[];
  flaws: Flaw[];
  names: string[];
  families: string[];
}

/** A part of one of the company's own satellites. */
export interface SatellitePart {
  id: string;
  slot: string;
  name: string;
  note: string;
  priceMillions: number;
  tonnes?: number;
  /** a far orbit takes a stronger rocket, as if the satellite weighed more */
  weightTimes?: number;
  earnsMillions?: number;
  earnsTimes?: number;
  /** each further satellite with this job earns this much of the one before */
  nextOneTimes?: number;
  lastMonths?: number;
  confidenceEachJanuary?: number;
  /** science it brings every month */
  thinks?: number;
  /** changes to the rules while it works. A second one adds nothing */
  effects: Effect[];
  needs: Condition[];
}

/** How people feel, from 0 to 100, and what that does. */
export interface MoodRules {
  start: number;
  /** what an ordinary small town feels like */
  base: number;
  moveEachMonth: number;
  /** a big town wants more: so many points off when it has so many people */
  bigTown: { points: number; people: number };
  /** points off if nobody had a bed */
  noBeds: number;
  shortOfAGood: number;
  /** deaths make people sad, and the sadness fades: this much of it is left every month */
  grief: { fixed: number; ifAllDied: number; most: number; keepsTimes: number };
  /** the worst first */
  levels: MoodLevel[];
  /** the card that comes when people on this world are at the worst level */
  strike: { world: string; card: string; gapMonths: number };
}
export interface MoodLevel {
  id: string;
  name: string;
  from: number;
  note: string;
  /** what investors think when a town sinks to this level */
  confidence: number;
  effects: Effect[];
}

/** What the land around the towns looks like, and what is hidden there. */
export interface Landform {
  id: string;
  name: string;
  note: string;
  riskTimes: number;
  patches?: number;
  tilesLow?: number;
  tilesHigh?: number;
  /** what the ground is like for a new town, and what that is good for */
  town?: { words: string; map: World['map']; vein?: Vein; mood?: { words: string; points: number } };
}
export interface Find {
  id: string;
  name: string;
  world: string;
  /** the landforms where it can be */
  on: string[];
  /** at least so many steps away */
  from: number;
  count: number;
  icon: string;
  /** a card that asks what to do with it, or what it brings at once */
  card?: string;
  brings?: Result;
}
export interface Exploring {
  /** the card that comes when a team is in trouble */
  stuckCard: string;
  landforms: Landform[];
  lands: { world: string; wide: number; deep: number; ground: World['map']['ground'] | null }[];
  finds: Find[];
}
/** One square of the land around a town. */
export interface Land {
  form: string;
  find: string | null;
  seen: boolean;
}
/** A team that is out exploring. */
export interface Trip {
  /** the permanent name of what they drive */
  machine: string;
  spot: number;
  left: number;
  back: number;
  /** decided when they leave, and never told to the player */
  trouble: boolean;
}

/** Something that goes wrong in a town while time stands still. It has a strength from 1 to 3 in every building it reaches. */
export interface Emergency {
  id: string;
  name: string;
  /** how the map draws it */
  look: 'flames' | 'jets' | 'sparks' | 'rubble';
  often: number;
  worlds: string[];
  needs: Condition[];
  title: string;
  text: string;
  /** how many buildings it starts in, and one more for so many people. "makes" keeps it to buildings that make this good */
  starts: { low: number; high: number; onePerPeople: number; strengthLow: number; strengthHigh: number; makes?: string };
  /** the chance each hour to get one stronger */
  growsPercent: number;
  /** the chance each hour to jump to a building beside it, for every point of strength */
  spreadPercent: number;
  /** true if a building is lost when it grows stronger than 3 */
  wrecks: boolean;
  /** what every point of strength takes out of the stores each hour */
  drains?: { good: string; each: number };
  /** people inside the buildings where it starts */
  trapped: { low: number; high: number; percentWhenItSpreads: number };
  /** the chance that a team loses somebody, at strength 1, 2 and 3 */
  risk: [number, number, number];
  orders: Record<Order, string>;
  /** what shutting a building off does. Left out if that is not possible */
  sealNote?: string;
  over: string;
}
export type Order = 'fight' | 'rescue' | 'seal';

/** An emergency going on now. */
export interface Alarm {
  id: string;
  world: string;
  hour: number;
  /** every building where there is trouble, by its square */
  at: Record<number, { strength: number; worst: number; trapped: number }>;
  /** squares it has been to and cannot come back to */
  done: number[];
  teams: number;
  teamsEachHour: number;
  saved: number;
  died: number;
  lost: string[];
  damaged: number;
  drained: number;
  /** what happened in the last hour */
  says: string[];
}

/** Something the player decides about daily life in a town. */
export interface TownRule {
  id: string;
  name: string;
  /** the option that every town starts with */
  usual: string;
  options: { id: string; name: string; note: string; mood: number; effects: Effect[] }[];
}

/** What a town is there for. */
export interface TownJob {
  id: string;
  name: string;
  note: string;
  /** changes to the rules of that town only */
  effects: Effect[];
  /** how people like to live there because of it */
  mood?: { words: string; points: number };
  /** what its people make for others */
  ware?: string;
}

/** What kind of person a mayor is, and so what they spend money on. */
export interface MayorStyle {
  id: string;
  name: string;
  note: string;
  /** how much more than the need they want to make, 1.2 is a fifth more */
  margin: number;
  /** what share of the need must be left in the worst storm, and if the next ship is lost */
  inStorm: number;
  lasting: number;
  /** the most new people with every window, and the size of town they like */
  grows: number;
  upTo: number;
  /** the mood they aim for */
  moodGoal: number;
  cover: 'next' | 'afterNext';
  /** changes to the rules of that town only */
  effects: Effect[];
  mood?: { words: string; points: number };
}

export interface MayorRules {
  /** what a mayor costs every month */
  salaryMillions: number;
  /** what they may spend at every window, in millions. The player chooses one */
  budgets: number[];
  usualBudget: number;
  /** they never leave the company with less than this, and never spend what the bills of the coming year need */
  leavesMillions: number;
  /** an emergency is small if strength and people inside add up to no more than this */
  smallAlarm: number;
  rulesEveryMonths: number;
  /** how often they order for a world where ships can go in any month */
  nearOrdersEveryMonths: number;
  /** how many of their latest doings the player can read */
  diary: number;
  buying: { months: number; tonneMillions: number; workerMillions: number; kilowattMillions: number; peopleAtATime: number; mostShips: number; /** what a mine for rare metals is worth on a ship, in the points that compare ships */ mineWorth: number };
  styles: MayorStyle[];
}

/** Somebody who looks after a town. Always replaced, never changed. */
export interface Mayor {
  style: string;
  name: string;
  /** decides the face */
  look: number;
  since: number;
  budget: number;
  /** the player is called when an emergency is big */
  calls: boolean;
  /** the mayor chooses the town rules */
  rules: boolean;
  /** the month of the last order */
  ordered: number;
  diary: { month: number; text: string }[];
}

/** How new towns begin on a world, once people have shown that they can live without Earth. */
export interface NewTowns {
  /** what the town that was there first is called, as soon as there are others */
  first: string;
  /** the most towns there can be, together with the first one */
  most: number;
  /** steps between two towns */
  apart: number;
  /** people who move there from the first town, and how many must stay behind */
  people: number;
  stay: number;
  /** the price on top of what the load costs */
  millions: number;
  months: number;
  load: Load;
  /** names to choose from. The player can write another one */
  names: string[];
}

/** Another world that gives goods to this one, for much less than Earth does. */
export interface Partner {
  world: string;
  priceMillions: Record<string, number>;
  leavesMonths: number;
}

export interface World {
  id: string;
  name: string;
  /** for a town that the player founded: the world it stands on. Such a town follows all the rules of a world */
  of?: string;
  /** what must be true before anybody can go there. Without this it is open from the start */
  opens?: Condition[];
  /** set in the copy of the data that belongs to a game, once all of that is true */
  open?: boolean;
  /** children who are born there every month, for every thousand people, in a town that is happy and large enough */
  births?: { perThousand: number; moodAtLeast: number; peopleAtLeast: number };
  /** its people come from the towns on this other world, and not from Earth */
  peopleFrom?: string;
  /** more reasons to like or dislike life there: the place itself, its main job, and the land it stands on */
  feels?: { words: string; points: number }[];
  /** what the first town is called, once it is no longer the only one */
  town?: string;
  towns?: NewTowns;
  note: string;
  colour: string;
  travelMonths: number;
  windows: { firstMonth: number; everyMonths: number };
  ship: {
    /** what a rocket needs to land here */
    mustHave: string[];
    firstShipAlwaysLands: boolean;
    /** the ships that fly with it land too, because a crew without its crates could not live there */
    withAllOthers?: boolean;
    /** how much of its load a rocket from Earth can bring this far */
    carriesTimes: number;
    /** how many of its seats can be used, because a long flight needs more room */
    seatsTimes: number;
  };
  /** a load that works for the first people, offered as help */
  firstShip?: Load;
  /** buildings that lead somewhere, shown as a list to tick off */
  road?: { /** a word about the first ship, before anybody lives there */ first?: string; title: string; steps: { cargo: string; words: string }[] };
  /**
   * A world that gets what it lacks every month, for this much money, and always keeps a little in store.
   * The towns on a "partner" world give first, for a much lower price, but they always keep so many months for themselves.
   */
  supplyLine?: { priceMillions: Record<string, number>; monthsKept: number; keeps: Record<string, number>; partner?: Partner; /** a partner that can only give while a trade route leads there */ routePartner?: Partner; /** how many people a mayor brings here. Otherwise the crew stays as big as it is */ mayorsCrew?: number };
  /** what its people make that others buy. In a town with a main job, that job decides */
  ware?: string;
  /** what is special about trade routes that end here */
  trade?: { routes?: number; runsTimes?: number; words: string };
  /**
   * "ground" says how many patches of each kind of ground there are, if they are not the usual ones in terrain.json.
   * "shape" draws the town itself, one row after the other: every dot is a square where there is nothing. "around" is the
   * kind of ground for those squares, and for everything beyond the edge of the map.
   */
  map: { wide: number; deep: number; ground?: Record<string, { patches: number; tilesLow: number; tilesHigh: number }>; shape?: string[]; around?: string };
  /** a town that hangs from balloons, as high as the player wants */
  floats?: FloatRules;
  /** a town on rails, which always drives in front of the sunrise */
  rolls?: RailRules;
  /** crews who stay for one shift and then go home */
  shifts?: ShiftRules;
  /** a town that digs its rooms into ice. Its map is a slice, seen from the side: every row lies deeper than the one before */
  ice?: IceRules;
  /** the dark water under that ice */
  sea?: SeaRules;
  /** a town on frozen ground: every building warms those beside it. Too cold, and it stands still. Too warm, and it sinks */
  heat?: HeatRules;
  /** the lake in front of that town, which rises and falls. Boats fetch what lies on the other side */
  lake?: LakeRules;
  /** every rocket on its way there fills its tanks on this other world */
  refuels?: { world: string; of: string; tonnes: number };
  peopleLiveHere: boolean;
  /** points of mood that people here have for ever, because of things that happened */
  moodPlus: number;
  /** the most of each good that can be stored */
  stores: Record<string, number>;
  eachPersonBrings: Record<string, number>;
  upkeepMillions: { fixed: number; perPerson: number };
  earnsMillions: { perPerson: number; firstPeople: number };
  /** the metal under the first town */
  vein?: Vein;
  /** how metal gets from here to Earth: tonnes for every empty ship when a window opens, tonnes that leave every month anyway, and months on the way */
  freight?: { eachShip: number; eachMonth: number; months: number };
  /** the final test: hold back every ship for one whole gap between windows. Null where it does not apply. */
  independence: { peopleToHold: number; aliveToWin: number; prize: { confidence: number; cheers: number; science: number; millions: number }; /** once it has passed, every person away from Earth costs this much of what they cost before */ thenCostsTimes: number } | null;
  localEffects: Effect[];
  incomeName: string;
  /** whether flights there count as a cost or as an investment for the yearly letter */
  spendingIs: 'cost' | 'investment';
}

/** A town on rails. The sun follows it, and the land beside it rolls by. */
export interface RailRules {
  /** which kind of ground each sign in the "shape" of the map stands for. All other squares are land that passes by */
  floors: Record<string, string>;
  /** the material that rails are made of, what one section takes, what the train has at the start, and how much it can carry */
  of: string;
  tonnes: number;
  startTonnes: number;
  room: number;
  /** how far in front of the sun it can be, in months, from 0 on */
  leads: Lead[];
  start: number;
  /** how many sections of land can be seen in front. The next junction is known as early as that */
  ahead: number;
  /** sections between two junctions */
  legLow: number;
  legHigh: number;
  /** how often the ground stays the same from one section to the next, in a hundred */
  staysPercent: number;
  /** the first one is where the train is built */
  ways: Way[];
  /** the craters that the ways lead past */
  names: string[];
}
export interface Lead {
  name: string;
  note: string;
  mood: number;
  effects: Effect[];
}
export interface Way {
  id: string;
  name: string;
  note: string;
  often: number;
  /** true if it never takes more rails than two drills can make */
  mild?: boolean;
  /** how often each kind of ground lies beside the rails, compared with the others */
  land: Record<string, number>;
  /** science points in every month on this way */
  science?: number;
  effects: Effect[];
}

/** A town under the ice. The sky is full of radiation, and every level of ice keeps a part of it out. */
export interface IceRules {
  /** which kind of ground each sign in the "shape" of the map stands for. All other squares are solid ice */
  floors: Record<string, string>;
  /** the kinds of ice: the room that each of them becomes, how many months of work it is for one drill, and where it is found */
  kinds: { id: string; becomes: string; work: number; often: number; from: number; to: number; /** machines break so much more often in such a room */ breaksTimes?: number; /** how much of the radiation still gets in */ shieldTimes?: number }[];
  /** how often the ice stays the same from one square to the next, in a hundred */
  staysPercent: number;
  /** how many squares can wait for the drills */
  queue: number;
  /** ideas change how much work it is */
  workTimes: number;
  /** goods that every melted square leaves behind */
  leaves: Record<string, number>;
  /** kilowatts that every person needs on top, for every level down to the deepest one: lifts and pumps */
  liftKw: number;
  /** from the top to the bottom, one for each row of the map */
  levels: IceLevel[];
  radiation: {
    /** ideas change this */
    times: number;
    /** nobody notices less than this. Every point above it makes so many people in a hundred ill, up to a limit */
    safe: number;
    illEachPoint: number;
    illMost: number;
    /** above this people die, so many in a hundred every month */
    deadly: number;
    dyingPercent: number;
    /** how many points of mood it costs if everybody is ill */
    mood: number;
  };
  storms: { name: string; note: string; over: string; times: number; warnMonths: number; gapLow: number; gapHigh: number; monthsLow: number; monthsHigh: number; /** when everybody goes below, nobody works where there is more radiation than this on a quiet day */ hideAbove: number; mood: number };
}
export interface IceLevel {
  name: string;
  note: string;
  /** how thick the ice above it is, in words */
  under: string;
  radiation: number;
  /** how much more work the ice is down here */
  work: number;
  /** what people think of living here */
  mood: number;
}

/** Warmth on frozen ground, in points. A building gets its own, that of its neighbours, and that of the ground. */
export interface HeatRules {
  /** which kind of ground each sign in the "shape" of the map stands for. All others are drawn by luck */
  floors: Record<string, string>;
  /** below this a building is frozen and stands still */
  cold: number;
  /** above this the ground under it melts */
  hot: number;
  /** points that the weather adds or takes away */
  outside: number;
  /** points that some ground adds, and how many points more some ground can take before it melts */
  grounds: Record<string, number>;
  bears: Record<string, number>;
  /** a building that sinks for so many months is gone */
  sinksIn: number;
  /** points of mood if every home were frozen */
  mood: number;
}

/** A lake with tides, storms and places worth a journey. Its map is its own, and the town lies at the bottom of it. */
export interface LakeRules {
  wide: number;
  deep: number;
  /** how high the water stands, month after month, again and again: 0 is low, 1 is usual, 2 is high. The weather moves it */
  tides: number[];
  tideBy: number;
  /** the kinds of ground at the water, and the tides at which a pump can work there */
  shores: Record<string, number[]>;
  /** 1 or more if pumps work at every tide */
  tideFree: number;
  /** what the water is like. Without "tide" it can always be crossed, with "tide" only when the water is at least so high */
  waters: LakeWater[];
  /** how many islands there are, and how many gaps there are in the long ridge, by kind of water */
  islands: number;
  gaps: string[];
  places: LakePlace[];
  /** months that the forecast can see, this one included */
  sees: number;
  /** how many storms cross the lake, and how much every square in one adds to the danger */
  storms: number;
  stormRisk: number;
  riskMost: number;
  /** tonnes that a boat holds, and squares that it sails in a month */
  holds: number;
  speed: number;
  /** a careful captain goes round every danger: so much slower, and with so much less danger on every square */
  careful: { speedTimes: number; riskTimes: number };
  riskTimes: number;
  /** a boat waits at home until there is at least this much to fetch */
  worthIt: number;
  /** things that show up for a few months and then are gone again. Each comes only once */
  blips: { gapLow: number; gapHigh: number; lasts: number; finds: LakeFind[] };
  weather: LakeWeather[];
  warnMonths: number;
  gapLow: number;
  gapHigh: number;
  /** names of boats */
  names: string[];
}
export interface LakeWater { id: string; name: string; note: string; risk: number; tide?: number; /** nobody can cross it */ land?: boolean }
export interface LakePlace {
  id: string;
  name: string;
  note: string;
  /** the material that lies there, how much of it there can be, and how much comes back every month */
  of: string;
  most: number;
  refills: number;
  /** true if it lies behind the long ridge */
  far: boolean;
}
export interface LakeFind { id: string; name: string; note: string; says?: string; card?: string; science?: number; cash?: number; confidence?: number; mood?: number; /** nobody looks for it before this is true */ needs?: Condition[] }
export type LakeWeather = Omit<Weather, 'from' | 'to'>;

/** Tankers that bring fuel and plastics to the other towns. */
export interface TankerRules {
  needs: Condition[];
  /** the material for the moulding shops, and the one that ships and docks burn */
  feeds: string;
  fills: string;
  /** moulding shops get enough for so many months, and ports get fuel up to so many tonnes */
  shopMonths: number;
  portTonnes: number;
  /** what strangers pay for the first tonne in a month. Every further one is worth less, and after so many it is worth nothing */
  tonneMillions: number;
  tonnesMost: number;
  /** what can leave first, in the order of the buttons */
  first: { id: string; serves: TankerFor; name: string; note: string }[];
}
export type TankerFor = 'shops' | 'ports' | 'sale';

/** A sea that nobody has ever seen. Submarines explore it square by square, and look for warm springs. */
export interface SeaRules {
  /** rows of water. It is as wide as the town above it */
  deep: number;
  /** the material that stands for a jar of water from a spring */
  of: string;
  springs: number;
  /** steps between two springs, at least */
  apart: number;
  /** how far from its dock a submarine can go, in steps */
  range: number;
  monthsFixed: number;
  monthsEachStep: number;
  /** how often a dive goes wrong in each row, in a hundred */
  risk: number[];
  riskTimes: number;
  /** the same when it only fetches water from a place that is known */
  fetchRiskTimes: number;
  /** above zero: the temperature can be measured one square further than anybody has been */
  sonar: number;
  /** degrees above the rest of the sea, at a spring, one step away, two steps away and so on */
  degrees: number[];
  /** jars that a dive brings home: from the first visit to a spring, from a rested one, and from one that somebody has just been to */
  jars: { first: number; rested: number; tired: number; restMonths: number };
  /** answers that one jar gives in a wet lab */
  answersEach: number;
  /** above zero: nobody disturbs the springs any more */
  closed: number;
  /** answers that come every month without any jars, because somebody listens to the sea */
  listens: number;
  /** the first one is where nothing else is */
  water: SeaKind[];
  names: string[];
  /** what is found out about the life down there, one step after the other */
  story: { springs: number; studied: number; card: string; science: number }[];
}
export interface SeaKind {
  id: string;
  name: string;
  note: string;
  /** how many there are, and the rows where they can be */
  count: number;
  from: number;
  to: number;
  riskTimes: number;
  science: number;
  /** what it does when a submarine finds it */
  card?: string;
  brings?: Result;
}

/** Crews who take turns. */
export interface ShiftRules {
  options: { id: string; name: string; note: string; months: number }[];
  start: string;
  fixedMillions: number;
  perPersonMillions: number;
  /** points of mood when a crew has just come, and how many are lost every month */
  fresh: number;
  eachMonth: number;
  least: number;
}

/** Power that is sent as light from one world to all others. */
export interface BeamRules {
  needs: Condition[];
  /** what Earth pays in a month for the first kilowatt that nobody else catches, and how many it can use */
  kwMillions: number;
  kwMost: number;
}

/** A town in the sky. Everything that stands in it has a weight, and balloons carry it. */
export interface FloatRules {
  /** tonnes that the town carries without any balloon */
  lifts: number;
  /** what one person weighs, with everything they own */
  personTonnes: number;
  /** changed by the weather, by ideas, and by nothing else */
  liftTimes: number;
  /** how nice it is to look out of the window, which is what guests pay for */
  view: number;
  /** the level where a new town hangs, counted from 0 at the bottom */
  start: number;
  /** from the bottom to the top */
  levels: FloatLevel[];
  /** how many months ahead the weather is known */
  warnMonths: number;
  /** quiet months between one kind of weather and the next */
  gapLow: number;
  gapHigh: number;
  weather: Weather[];
}
export interface FloatLevel {
  name: string;
  note: string;
  /** kilometres above the ground */
  km: number;
  /** how much balloons carry here, compared with the middle */
  lift: number;
  /** what people think of living here */
  mood: number;
  effects: Effect[];
}
/** Something in the sky that touches some levels and leaves others alone. */
export interface Weather {
  id: string;
  name: string;
  note: string;
  over: string;
  often: number;
  /** true if it is something to enjoy */
  good?: boolean;
  /** the levels it touches */
  from: number;
  to: number;
  monthsLow: number;
  monthsHigh: number;
  effects: Effect[];
}

/** Where people from every town go to rest. */
export interface HolidayRules {
  needs: Condition[];
  /** everybody would like a month of holiday once in so many months */
  everyMonths: number;
  /** points of mood in every other town when everybody has had one */
  cheers: number;
  /** points of rest that come or go in a month, at most */
  restsEachMonth: number;
  forgetsEachMonth: number;
  /** people far from Earth get tired of it: from so many months after the test on, a little more every year */
  tired: { afterMonths: number; eachYear: number; most: number };
  /** what a bed brings in a month if somebody from Earth sleeps in it, and how many of them want to come */
  guestMillions: number;
  guestsTimes: number;
  guestsMost: number;
  /** what it costs in a month if it is one of the player's own people */
  ownMillions: number;
  /** what people in other towns say when they have had a holiday, and when nobody has had one for years */
  words: { rested: string; tired: string };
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
  /** what a building that makes it says about itself, with # for the amount */
  says: string;
  eachPersonNeeds: number;
  whenShort: WhenShort;
  /** the most of any use that goods made on this world can cover */
  localAtMostPercent: number;
  /** how much people like it when all of it is made where they live, in points of mood */
  homeMadeCheers?: number;
  /** the supplies that pack themselves to cover it, if any */
  packWith: string | null;
  /** packs this many times what an average run of luck needs */
  packTimes?: number;
  /** tonnes on top of that for a town that stands already: enough to mend one serious breakdown */
  packPlus?: number;
  /** room that would fly empty is filled with more of it, up to this many times the usual need */
  packUpTo?: number;
}

export interface Cargo {
  id: string;
  name: string;
  plural: string;
  note: string;
  type: 'people' | 'supplies' | 'machine';
  /** guests on a tour sleep here */
  hotel?: boolean;
  tonnes: number;
  priceMillions: number;
  /** ids of the only worlds it can go to; empty means anywhere */
  onlyTo: string[];
  needs: Condition[];
  // supplies
  brings?: Record<string, number>;
  // machines, which are the buildings on the map
  /** only a rocket with a wide nose can carry it */
  big?: boolean;
  beds?: number;
  spots?: SpotRule[];
  /** what is left of its output in a dust storm, unless it is sheltered */
  exposedTimes?: number;
  /** it never makes less than this share of its output, whatever the storm says */
  stormAtLeast?: number;
  /** lower numbers are looked after first: mended first, and staffed first when nobody can be spared for both */
  priority?: number;
  workers?: number;
  powerKw?: number;
  makes?: Record<string, number>;
  /** materials it brings up or makes each month */
  digs?: Record<string, number>;
  /** it digs for whatever lies under the town: how much of it, for how many months on one square, and what is left of it after that */
  digsVein?: { times: number; lastsMonths: number; thenTimes: number };
  /** materials it turns into something else each month. What ships need is left alone */
  usesUp?: Record<string, number>;
  /** materials it needs every month. Without them it stands still */
  burns?: Record<string, number>;
  /** explorers it can look after at the same time */
  docks?: number;
  /** it is a ship that can fly to a new world */
  explores?: boolean;
  /** it can be made out of kits on another world, for no money */
  kit?: boolean;
  /** builds ships that leave from the world where it stands */
  port?: Port;
  /** machines that wear out count as coming from Earth, since only a ship can replace them */
  wearsOutAfterMonths?: number | null;
  partsEachMonth?: number;
  earnsMillions?: number;
  /** what every further one of its kind earns, compared with the one before */
  nextOneTimes?: number;
  /** changes to the rules everywhere, for as long as it stands and works */
  whileRunning?: Effect[];
  /** months after landing before it helps */
  helpsAfterMonths?: number;
  /** changes to the rules of the world it stands on, for as long as it works. A second one of its kind adds nothing */
  helpsHere?: Effect[];
  /** every month it turns materials into goods for the first world in the list, unless ships are held back */
  throws?: { uses: Record<string, number>; brings: Record<string, number> };
  /** the material out of which this world can then make its own buildings */
  builds?: string;
  /** tonnes it carries in a town that hangs from balloons */
  lifts?: number;
  /** what it weighs there, if that is not what it weighs on a ship. Whatever is full of air weighs next to nothing */
  weighs?: number;
  /** beds for people on holiday */
  guestBeds?: number;
  /** kilowatts that it sends away as light. It uses them too, and stands still if there are none to spare */
  beams?: number;
  /** kilowatts of light that it catches. What it "makes" counts only as far as light comes */
  catches?: number;
  /** work that it does on the ice in a month */
  melts?: number;
  /** submarines that it sends out */
  dives?: number;
  /** jars of water from the springs that it studies in a month. Every one gives an answer */
  studies?: number;
  /** it needs a warm spring of its own, which a submarine has found */
  springFed?: boolean;
  /** the only levels of a town in the ice where it can stand, the upper one first */
  levels?: [number, number];
  /** worked out from where it stands: how much of the radiation still gets in */
  shield?: number;
  /** points of warmth that it gives to itself and to everything beside it, in a town on frozen ground. Below zero it cools */
  warms?: number;
  /** it works however cold it is */
  hardy?: boolean;
  /** the only kinds of ground where it can stand, if it cannot stand on all of them */
  standsOn?: string[];
  /** it drinks from a lake, so it needs the right tide */
  tidal?: boolean;
  /** boats that have their home there */
  boats?: number;
  /** tonnes that its tankers take away every month */
  pours?: number;
  /** it turns plastics into what a town needs, so that nothing has to come from Earth */
  moulds?: boolean;
  /** emergencies never start here and never jump here */
  safe?: boolean;
  /** what it does, where the numbers above do not show it */
  says?: string[];
  /** other words on some worlds, where the usual ones are not true */
  noteOn?: Record<string, string>;
  saysOn?: Record<string, string[]>;
  confidenceEachJanuary?: number;
  /** science it brings every month */
  thinks?: number;
  atMost?: number;
  /** 0.5 means it breaks half as often */
  breaksTimes?: number;
  /** how much it lifts the mood, and of how many people */
  cheers?: { points: number; people: number };
  /** teams it can take out to explore */
  scouts?: number;
  /** teams it adds in an emergency */
  teams?: number;
  /** worked out from where it stands: how much the people who live in it like the place */
  homeCheers?: number;
}

/** Something so large that it takes years. It is known once its idea is finished, and paid month by month. */
export interface Project {
  id: string;
  name: string;
  note: string;
  /** what the news says when it is finished */
  done: string;
  /** where it is built, and where its effects work */
  world: string;
  needs: Condition[];
  months: number;
  millionsEachMonth: number;
  /** people who must live there while it is built */
  people: number;
  /** materials of that world used up every month */
  uses?: Record<string, number>;
  effects: Effect[];
  /** true if it changes every town on that world, and not only the one where it was built */
  everyTown?: boolean;
  /** what it changes counts on every world */
  everywhere?: boolean;
  says: string[];
  /** materials it makes every month once it is finished */
  digs?: Record<string, number>;
  /** the material out of which this world can then make its own buildings */
  builds?: string;
  earnsMillions?: number;
  /** a ship of its own, which leaves once at every window of the first world. "carries" is everything on board, people too */
  ship?: { name: string; paint: number; build: Record<string, string>; carries: number; seats: number };
  /** what the investors, the people and the researchers get out of the great day */
  confidence: number;
  cheers: number;
  science: number;
}

/** What a yard needs to build one ship, and what that ship can do. */
export interface Port {
  /** materials for one ship */
  uses: Record<string, number>;
  /** the material that buildings are made of here */
  madeOf: string;
  /** how much more it carries than the same rocket does near Earth, and how many more seats it has */
  carriesTimes: number;
  seatsTimes: number;
  /** what it costs to bring one tonne up from Earth to the ship */
  freightMillions: number;
  /** ships that one yard builds for a window */
  each: number;
}

/** Something dug up or made on a world that nobody eats: metal, fuel, building kits. */
export interface Material {
  id: string;
  name: string;
  note: string;
  /** the most that fits in the store */
  most: number;
  colour?: string;
  /**
   * For metals that Earth buys: the usual price of a tonne, how many tonnes lower it a lot, how fast it comes back
   * every month, and how much it moves by itself
   */
  sells?: { millions: number; depth: number; recoversPercent: number; swing: number };
}

/** The metal under a town, and how many tonnes one mine brings up each month. */
export interface Vein {
  of: string;
  tonnes: number;
}

/** Something that happens on Earth and moves the price of one metal. */
export interface MarketNews {
  id: string;
  /** the metal it is about */
  ore: string;
  /** where the price goes, compared with the usual one */
  times: number;
  months: number;
  needs?: Condition[];
  title: string;
  text: string;
}

/** How metal is sold on Earth. */
export interface MarketRules {
  needs: Condition[];
  payTimes: number;
  depthTimes: number;
  /** what the sales office takes for selling, and from what share of the usual price on it calls a price good */
  office: { commissionPercent: number; goodFrom: number; /** the player hears of metal once it is worth so many millions */ callsFrom: number };
  /** months of old prices that are kept */
  remembers: number;
  /** the most empty ships that wait on one world */
  mostShips: number;
  news: {
    first: number;
    low: number;
    high: number;
    /** the share of a change that comes at once. The rest follows month by month */
    atOnce: number;
    goodTimes: number;
    badTimes: number;
    list: MarketNews[];
  };
}

/** How the sales office sells a metal: not at all, only for a good price, or at once. */
export type SellRule = 'hand' | 'good' | 'always';

export interface Market {
  /** tonnes in the warehouse on Earth */
  stock: Record<string, number>;
  /** the price of each metal, where 1 is the usual one */
  level: Record<string, number>;
  news: { id: string; until: number }[];
  nextNews: number;
  rules: Record<string, SellRule>;
  /** metal on its way to Earth */
  coming: { from: string; lands: number; ships: number; tonnes: Record<string, number> }[];
  /** ships that have been unloaded on a world and wait for the next window */
  empties: Record<string, number>;
  /** the price of each metal in the last months, the newest last */
  past: Record<string, number[]>;
  /** what selling brought in each of the last months */
  sales: { month: number; millions: number }[];
}

/** Something that the people of one place make, and that everybody else would like to have. */
export interface Ware {
  id: string;
  name: string;
  note: string;
  colour: string;
  /** tonnes that one person makes in a month */
  makesEach: number;
  /** what a tonne brings in another town on the same world, and on another world */
  near: number;
  far: number;
  /** what people say who would like to have some. {in} is the place */
  wish: string;
}

/** One size of a trade route. */
export interface RouteSize {
  name: string;
  note: string;
  millions: number;
  /** tonnes a month, both ways together */
  carries: number;
  /** what it costs every month */
  runs: number;
  /** how long it takes to build */
  months: number;
  /** ships that join the fleet while Earth is silent */
  freighters?: number;
}
export interface RouteKind {
  name: string;
  /** the biggest size that is known, counted from 1 */
  most: number;
  carriesTimes: number;
  runsTimes: number;
  sizes: RouteSize[];
}

/** Trade between the player's own towns and worlds. */
export interface TradeRules {
  needs: Condition[];
  payTimes: number;
  makesTimes: number;
  /** tonnes of every ware from elsewhere that one person buys in a month */
  wantsEach: number;
  /** people feel that they have a ware if so much of what they want arrives, from 0 to 1 */
  enough: number;
  /** points of mood for every ware that they have */
  cheers: number;
  /** how much of its trade is left in a town that is completely worn */
  wornTimes: number;
  /** how many routes one place can have */
  routesEach: number;
  /** how much cheaper a ship line gets if a yard on another world builds its next freighter */
  yardSaves: number;
  /** roads join towns on one world, and ship lines join worlds */
  kinds: { road: RouteKind; line: RouteKind };
  /** now and then people somewhere would love to have one ware. Whoever brings it in time gets the prize */
  wishes: { first: number; low: number; high: number; lasts: number; prize: { cash: number; mood: number; confidence: number } };
  wares: Ware[];
}

/** A trade route between two places. Level 0 means that it is still being built for the first time. */
export interface Route {
  id: string;
  ends: [string, string];
  level: number;
  /** the size that is being built now */
  next: { level: number; ready: number } | null;
}
export interface Trade {
  routes: Route[];
  wish: { ware: string; place: string; until: number } | null;
  nextWish: number;
}

/** Something that guests travel far to see. All that is given about the place must be true. */
export interface Wonder {
  id: string;
  name: string;
  note: string;
  points: number;
  /** on this world */
  at?: string;
  /** in a town on this kind of land */
  land?: string;
  /** in the first town of a world */
  first?: boolean;
  /** in a town with this main job */
  job?: string;
  /** where this building stands */
  has?: string;
}
export interface Cabin {
  id: string;
  name: string;
  note: string;
  /** how many guests fit into one liner */
  guests: number;
  /** what one guest pays on a tour with five stars */
  ticket: number;
  /** nobody comes for fewer stars than this, and the liner is full from so many on */
  from: number;
  full: number;
  /** points of mood at every stop, and the reason that people give */
  mood: number;
  words: string;
}
export interface TourRules {
  needs: Condition[];
  payTimes: number;
  guestsTimes: number;
  runsTimes: number;
  /** how many liners one company can have */
  most: number;
  liner: { millions: number; /** each one costs more than the one before */ nextTimes: number; months: number; runs: number; yardSaves: number; sellsFor: number };
  homeMonths: number;
  stopMonths: number;
  mostStops: number;
  /** what it costs to send a liner on another tour */
  changeMillions: number;
  /** points of wonder that make a star */
  starPoints: number;
  /** points for every big project that is finished */
  greatWork: number;
  /** percent that a wonder loses in every month in which one liner shows it, and gets back while nobody does */
  old: { eachMonth: number; backEachMonth: number; most: number };
  /** what every hotel at a stop earns on top */
  hotelMillions: number;
  names: string[];
  cabins: Cabin[];
  wonders: Wonder[];
}
/** A passenger ship. Without stops it waits. */
export interface Liner {
  id: number;
  name: string;
  /** the month from which it flies */
  ready: number;
  stops: string[];
  cabin: string;
}
export interface Tours {
  liners: Liner[];
  nextId: number;
  /** how old each wonder has become, in percent */
  old: Record<string, number>;
  /** guests since the start */
  guests: number;
}

/** One thing that settlers ask for. It has to be true in the town where they live. */
export type Want = { has: string; count?: number } | { mood: number } | { ware: string } | { job: string } | { atMost: number };
/** People who want to live on another world together. */
export interface Group {
  id: string;
  name: string;
  /** "24 beekeepers want to come" */
  one: string;
  note: string;
  /** the name speaks of one thing: the circus wants, the beekeepers want */
  single?: boolean;
  people: number;
  /** what they pay, half now and half when they have everything */
  millions: number;
  /** what they cost every month on top of what everybody costs */
  eachMonth: number;
  colour: string;
  needs: Condition[];
  wants: Want[];
  /** what they bring. It helps their own town, or everybody */
  gives: { words: string; everywhere?: boolean; effects: Effect[] };
  /** a wonder that comes with them */
  sight?: { name: string; points: number };
  /** what is said on the day when nothing is missing any more */
  home: string;
}
export interface NewcomerRules {
  needs: Condition[];
  /** the world where they want to live */
  to: string;
  first: number;
  low: number;
  high: number;
  /** how long they wait for an answer, and after how long those who were sent away may ask again */
  waits: number;
  again: number;
  /** nobody new asks while so many groups still wait for what they were promised */
  mostWaiting: number;
  payTimes: number;
  missing: { mood: number; words: string };
  atHome: { confidence: number; mood: number };
  /** months that the other company wins if they are sent away */
  refusedHelps: number;
  groups: Group[];
}
export interface Newcomers {
  asking: { id: string; until: number } | null;
  /** those who were told yes, and the month in which they land, once they have left */
  coming: { id: string; town: string; lands: number | null }[];
  /** where each group lives, since when, and the month in which they had everything */
  homes: Record<string, { town: string; since: number; happy: number | null }>;
  refused: Record<string, number>;
  next: number;
}

/** What buyers look for in a rocket. Each look is a number of the rocket that is worth nothing at "from" and everything at "to". */
export interface Taste {
  id: string;
  name: string;
  note: string;
  looks: { stat: string; from: number; to: number; weight: number }[];
  can?: string[];
}
export interface ModelPrice {
  id: string;
  name: string;
  note: string;
  /** the price, as a part of what the rocket costs */
  times: number;
  /** nobody buys a model that fits less well than this */
  from: number;
  orders: number;
}
export interface SalesRules {
  needs: Condition[];
  models: {
    payTimes: number;
    /** rockets that are ordered in a month if everything is perfect */
    ordersEach: number;
    /** what it costs to show a new model */
    showMillions: number;
    oldEachMonth: number;
    least: number;
    /** the part of the cost that is saved if the Moon builds it, and what it takes */
    yardSaves: number;
    yardUses: Record<string, number>;
    /** what a crash does: confidence lost, and months by which the model gets older */
    crash: { confidence: number; months: number };
    /** months that the other company wins with every new model */
    helpsThem: number;
    lacksTimes: number;
    tasteLow: number;
    tasteHigh: number;
    prices: ModelPrice[];
    tastes: Taste[];
  };
  ideas: {
    first: number;
    low: number;
    high: number;
    waits: number;
    payTimes: number;
    millionsForPoint: number;
    sell: { confidence: number; helpsThem: number };
    give: { confidence: number; science: number; helpsThem: number };
    buyers: { name: string; says: string }[];
  };
}
export interface Sales {
  /** the rocket in the shop window. "owed" is the part of the next order that has come together */
  model: { name: string; paint: number; build: Record<string, string>; price: string; owed: number; sold: number } | null;
  /** for how many months every rocket has stood there */
  shown: Record<string, number>;
  taste: string | null;
  tasteUntil: number;
  sold: number;
  fromYard: number;
  /** the last ones that were sold, for the screen */
  last: { month: number; name: string; millions: number; yard: boolean }[];
  buyer: { idea: string; who: number; millions: number; until: number } | null;
  nextBuyer: number;
  ideas: Record<string, 'sold' | 'given'>;
}

/** An idea in the tree. */
export interface Tech {
  id: string;
  /** the row of the tree it stands in */
  row: string;
  /** ideas that lead to it. Any one of them is enough, and none means that the row starts here */
  after: string[];
  /** a question that only one idea can answer. Choosing one closes the others with the same question */
  fork?: string;
  name: string;
  note: string;
  /** science points it takes */
  science: number;
  /** answers from the deep that it takes too. Only jars of water from under the ice give any */
  answers?: number;
  /** what else must be true. All of it, unlike "after" */
  needs: Condition[];
  effects: Effect[];
  /** the only world where its effects count */
  on?: string;
  /** a great discovery, which changes a rule of the game: how it was before, and how it is now */
  great?: { before: string; now: string };
  /** changes that go deeper than "effects": they count wherever the data files are read, also for windows and journeys */
  everywhere?: Effect[];
  /** what buildings and worlds say about themselves from then on */
  notes?: Record<string, string>;
}

/** Where science comes from, and the rows of the tree. */
export interface ScienceRules {
  officeEachMonth: number;
  /** the crew changes this */
  times: number;
  /** for every place that a rover team has seen, and every rocket part that flies for the first time */
  placeExplored: number;
  newPart: number;
  /** a row with "opens" is not shown before all of that is true */
  rows: { id: string; name: string; colour: string; opens?: Condition[] }[];
  /** great discoveries: when they are shown, how many more answers each one costs after every other one, and what the day brings */
  great: { opens: Condition[]; more: number; confidence: number; cheers: number };
  /** things nobody has done before */
  firsts: { id: string; name: string; science: number; needs: Condition[] }[];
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
  /** it stops one building of this kind, and each month may jump to others beside it */
  hits?: { cargo: string; spreadPercent: number };
  /** while a satellite with this job works, these effects and words replace the usual ones */
  ifWatched?: { by: string; note: string; effects: Effect[] };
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
  /** they give nothing to a company that already has this much */
  richAtMillions: number;
  askingCosts: number;
  /** every January they take this share of any cash above the limit */
  /** the share of unused cash that investors take each January. Each person living on another world lets the company keep more */
  payout: { cashAboveMillions: number; /** the same while nobody has a home on the first world */ ifNobodyLivesThereMillions: number; sharePercent: number; moreForEachPersonMillions: number; /** how many people count for that, at most */ mostPeople: number; firstYearsFree: number };
  yearlyLetter: { millionsForEachPoint: number; mostUp: number; mostDown: number };
  bad: { smallCrewDied: number; shipLost: number; eachDeath: number; mostForDeathsInAMonth: number; launchFailure: number; launchFailureWithPeople: number; emptyWindow: number; brokenMission: number };
  milestones: Milestone[];
  goals: { firstMonth: number; everyMonths: number; suggest: number; openMonths: number; list: Goal[] };
  /** buying the company back, one part at a time, and what everybody thinks of it */
  buyOut: { needs: Condition[]; shares: number; millions: number; perPerson: number; eachYear: number; nextTimes: number; confidence: number; cheers: number; science: number; /** cash that has to stay before the screen speaks of it */ leaves: number };
}
/** Something investors would like. {n} in the words is the number to reach. */
export interface Goal {
  id: string;
  name: string;
  words: string;
  measure: 'people' | 'fromEarth' | 'satellites' | 'buildings' | 'jobs' | 'losses';
  world?: string;
  good?: string;
  /** so many more than now, or so many percent more if that is higher */
  more?: number;
  morePercent?: number;
  roundTo?: number;
  /** no more than this */
  atMost?: number;
  /** no more than so many on top of what there is now */
  atMostMore?: number;
  needs: Condition[];
  rewardMillions: number;
  up: number;
  down: number;
}
export interface GoalTaken {
  id: string;
  target: number;
  /** the number when it was suggested */
  from: number;
  since: number;
  due: number;
}

/** How hard the game is. */
export interface Level {
  id: string;
  name: string;
  note: string;
  /** numbers in the data files that are different at this level */
  effects: Effect[];
}

export interface GameData {
  /** the level these numbers belong to */
  level: string;
  levels: Level[];
  settings: Settings;
  missions: Mission[];
  contracts: ContractRules;
  specials: SpecialRules;
  rival: RivalRules;
  crises: CrisisRules;
  market: MarketRules;
  trade: TradeRules;
  tours: TourRules;
  newcomers: NewcomerRules;
  sales: SalesRules;
  holidays: HolidayRules;
  beams: BeamRules;
  tankers: TankerRules;
  silence: SilenceRules;
  satelliteParts: SatellitePart[];
  crew: CrewRules;
  choices: Card[];
  worlds: World[];
  goods: Good[];
  materials: Material[];
  cargo: Cargo[];
  projects: Project[];
  technology: Tech[];
  science: ScienceRules;
  investors: InvestorRules;
  events: Trouble[];
  terrain: Terrain[];
  rocketParts: RocketPart[];
  townRules: TownRule[];
  townJobs: TownJob[];
  mayors: MayorRules;
  emergencies: Emergency[];
  exploring: Exploring;
  solarSystem: SolarSystem;
}

/** The last test. Everything about it is in silence.json. */
export interface SilenceRules {
  name: string;
  needs: Condition[];
  /** so many worlds have to be settled, and so many people have to live away from Earth */
  worlds: number;
  people: number;
  /** goods that the home world makes for everybody */
  larder: string[];
  months: number;
  /** the test is passed if so many in a hundred are alive, and somebody on every world */
  aliveOf100: number;
  /** months before it can be tried again */
  again: number;
  /** the month in which it is no longer only a test */
  deadAt: number;
  deadCard: string;
  /** confidence that it costs to call Earth before the time is over */
  callCosts: number;
  /** changes to the rules while it lasts */
  effects: Effect[];
  longing: { words: string; everyMonths: number; most: number; times: number };
  fleet: FleetRules;
  /** filling every store to the top, at these prices */
  stores: { millions: Record<string, number> };
  /** renovating a town takes a material or a good instead of money */
  renovate: { good: string; eachMillion: number };
  /** the buildings whose crew knows an answer to nearly everything, and what that adds to every chance */
  advice: { running: string[]; help: number };
  /** what every world does for the others, in the order of the ring on the screen */
  chain: ChainLink[];
  story: { month: number; card: string }[];
  /** the card that comes when Earth speaks again, if it was no longer only a test */
  after: string;
  troubles: { first: number; low: number; high: number };
  prize: { confidence: number; cheers: number; science: number };
  lost: { confidence: number };
  /** what became of every world, for the last page */
  endings: Record<string, { lived: string; gone: string }>;
}
export interface FleetRules {
  name: string;
  plural: string;
  millions: number;
  /** the most freighters there can be */
  most: number;
  /** how many loads one freighter brings to each world in a month. Far worlds get less, because the way is longer */
  loads: Record<string, number>;
  /** makes all ships faster or slower */
  loadsTimes: number;
  /** how much of each good is one load */
  unit: Record<string, number>;
  /** what each freighter burns in a month, and where the tanks are filled, one place after the other */
  fuel: { of: string; each: number; from: string[] };
  /** how many months those who give keep for themselves */
  keeps: { id: string; name: string; note: string; months: number }[];
  /** they bring enough for so many months, and no more */
  fills: number;
  /** a special trip: how much one ship carries, how many people, and the material that the buildings are made of */
  trip: { carries: number; seats: number; of: string; paint: number };
}
export interface ChainLink {
  world: string;
  gives: string;
  /** how the screen knows whether it works today */
  shows: { good: string } | { material: string } | { running: string[] } | { light: true } | { holidays: true } | { yard: true };
  note: string;
}

/** The map of the solar system, from the sun outwards. */
export interface SolarSystem {
  ways: VoyageWay[];
  places: Place[];
}
export interface Place {
  id: string;
  name: string;
  colour: string;
  /** what it is for, in two or three words, and in a sentence */
  job: string;
  note: string;
  problem: string;
  treasure: string;
  /** the world in the rules, if people can live there */
  world?: string;
  /** it goes around another place, and not around the sun */
  around?: string;
  /** how an explorer gets there. Its card says what can be done on arrival */
  trip?: { months: number; uses: Record<string, number>; millions: number; risk: number; science: number; confidence: number; card: string; postcard: string; arrives: string };
}
/** How explorers fly: robots alone, or with people. */
export interface VoyageWay {
  id: string;
  name: string;
  note: string;
  people: number;
  fuelTimes: number;
  riskTimes: number;
  scienceTimes: number;
  comesBack: boolean;
}

// ---------- the state of one game ----------

export type PadJob =
  /** "contract" is set if it belongs to a long contract */
  | { kind: 'mission'; mission: string; contract?: string; rocket: Painted; risk: number; paid: number; toCome: number; cost: number; signed: number; endsMonth: number }
  | { kind: 'satellite'; satellite: Record<string, string>; rocket: Painted; risk: number; signed: number; endsMonth: number }
  | { kind: 'special'; special: string; way: string; who: number | null; rocket: Painted; risk: number; signed: number; endsMonth: number }
  | { kind: 'launch'; what: string; rocket: Painted; signed: number; endsMonth: number };

/** A rocket as it was when it was built. Changing the design later does not change it. */
export interface Painted {
  name: string;
  paint: number;
  build: Record<string, string>;
}

/** Somebody with a name, a face, a talent and a flaw. */
export interface Person {
  id: number;
  name: string;
  /** decides the face */
  look: number;
  /** by crew job: 2 is great, 1 is fair */
  skills: Record<string, number>;
  flaw: string;
  /** the world they are on, or null for Earth */
  where: string | null;
  flying: boolean;
  job: string | null;
  /** when they started the job they have now */
  since: number;
  joined: number;
}

/** A job that a customer offers now. */
export interface Offer {
  id: string;
  /** offers fill a fixed number of places, so that taking one never changes the others */
  place: number;
  mission: string;
  pay: number;
  /** the last month it can be signed */
  until: number;
}

export interface ContractOffer {
  id: string;
  place: number;
  /** its name in contracts.json */
  kind: string;
  /** for each flight, and at the end */
  pay: number;
  bonus: number;
  until: number;
  /** the month in which the other company signs it */
  wanted?: number;
}
/** What the other company has done so far. */
export interface Rival {
  /** when each race began, and when their ship is ready */
  began: Record<string, number>;
  ready: Record<string, number>;
  /** when they got there */
  there: Record<string, number>;
  /** the races that are over, and who was first */
  over: Record<string, { first: 'you' | 'they'; month: number }>;
  places: string[];
  /** people who once worked for you */
  hired: Person[];
  /** your customers who fly with them, and until when */
  customers: Record<string, number>;
  truce: number;
  bet: { race: string; millions: number } | null;
  /** how often you bought away what they needed, and when you did so last */
  outbids: number;
  lastOutbid: number | null;
  nextCard: number;
  nextLuck: number;
}
/** A long contract that the player has signed. */
export interface Contract {
  id: string;
  kind: string;
  /** the rocket that flies it from now on */
  design: number;
  pay: number;
  bonus: number;
  flown: number;
  signed: number;
  /** the month in which the last rocket must have flown */
  until: number;
}

export interface Pad {
  id: number;
  readyMonth: number;
  job: PadJob | null;
}

export interface Satellite {
  id: number;
  /** one part for each slot */
  build: Record<string, string>;
  worksFrom: number;
  endsMonth: number;
}

/** How many of each cargo item, by id. */
export type Load = Record<string, number>;

/** A rocket the player has drawn. */
export interface Design {
  id: number;
  name: string;
  paint: number;
  /** one part for each slot */
  build: Record<string, string>;
}

/** One ship the player wants to launch. */
export interface ShipPlan {
  design: number;
  load: Load;
  /** those of the people on board who have a name */
  crew?: number[];
  /** the world whose yard builds it. Without this it leaves from Earth */
  from?: string;
}

export interface Ship {
  crew?: number[];
  from?: string;
  name: string;
  paint: number;
  build: Record<string, string>;
  load: Load;
  /** the chance in a hundred that it is lost, fixed on the day it leaves */
  risk: number;
}

export interface Flight {
  id: string;
  world: string;
  launched: number;
  lands: number;
  ships: Ship[];
  /** true for lorries from another town */
  road?: boolean;
  /** settlers who come on a ship of their own */
  group?: string;
  /** a special trip of a freighter, which comes back to the fleet afterwards */
  freighter?: boolean;
}

export interface Machine {
  /** permanent name, such as "mars/greenhouse/3" */
  id: string;
  cargo: string;
  arrived: number;
  /** where it stands on the map, counted row by row. Null while it is still in its crate. */
  spot: number | null;
  /** which of its spot rules hold where it stands, such as "0,2" */
  perks: string;
  /** it does nothing before this month, because it was moved or is sick */
  outUntil: number;
  /** what stopped it, for buildings hit by crop disease and the like */
  hitBy: string | null;
  /** null while it works. "tonnes" is the spare parts the repair still needs before work can start. */
  repair: { tonnes: number; months: number } | null;
  /** what the player wants for it. Missing means as usual. */
  wish?: Wish;
}

/** "first" gets its crew, power and repairs before the others. "rest" gets nobody, and so it never breaks. */
export type Wish = 'first' | 'rest';

/** How warm it is in a town on frozen ground. */
export interface Warm {
  /** the world with the rules */
  at: string;
  month: number;
  /** points of warmth for every building that stands, by its permanent name, without the weather */
  points: Record<string, number>;
  /** months that buildings have been sinking */
  sunk: Record<string, number>;
}

/** A lake, and everything that sails on it. */
export interface Lake {
  /** the kind of water on every square, row by row */
  chart: string[];
  /** where the places are, and how much there is now */
  places: { place: string; spot: number; has: number }[];
  /** the last thing that showed up, and when the next one will */
  blip: { find: string; spot: number; ends: number } | null;
  nextBlip: number;
  found: string[];
  trips: Sailing[];
  /** where every boat goes, again and again, by the building where it lives */
  orders: Record<string, SailOrder>;
  /** the captains choose for themselves */
  auto: boolean;
  /** who gets something from the tankers first. Nobody has chosen yet: the first button */
  first: string | null;
  weather: { id: string; starts: number; ends: number } | null;
  next: number;
  /** tonnes that boats have brought home so far */
  brought: number;
}
export type SailWay = 'quick' | 'careful';
/** "to" is the square on the map of the lake */
export interface SailOrder { to: number; way: SailWay }
export interface Sailing {
  /** the building where the boat lives */
  from: string;
  to: number;
  way: SailWay;
  /** the squares from the harbour to the place */
  path: number[];
  left: number;
  back: number;
  /** tonnes that it will bring, and of what. Nothing if it looks for something */
  of: string | null;
  tonnes: number;
  trouble: boolean;
}

/** Goods in store, kept apart by where they came from. */
export interface Stock {
  earth: number;
  local: number;
}

export interface Colony {
  /** the last ship that landed, still standing on the landing site */
  parked: { build: Record<string, string>; paint: number; landed: number } | null;
  people: number;
  deaths: number;
  stores: Record<string, Stock>;
  /** metal, fuel and kits */
  materials: Record<string, number>;
  /** for how many months a mine has dug on a square */
  dug: Record<string, number>;
  /** what kind of ground every square is, row by row */
  map: string[];
  machines: Machine[];
  /** how many of each machine have ever arrived, used for their names */
  arrivals: Record<string, number>;
  /** months in a row that people have gone short of each good */
  shortMonths: Record<string, number>;
  /** the goods that fell short last month, whatever kind they are */
  shortNow: string[];
  /** the machines that stood idle last month */
  idleNow: string[];
  flightsSent: number;
  /** how people feel, from 0 to 100, and the level that goes with it */
  mood: number;
  level: string;
  /** points of mood lost to sadness, and the deaths that people have already mourned */
  grief: number;
  mourned: number;
  /** the option chosen for each town rule */
  rules: Record<string, string>;
  /** the land around the town, row by row, with the town in the middle. Empty if nobody can explore there */
  land: Land[];
  trips: Trip[];
  /** true if teams choose by themselves where to go next */
  roaming: boolean;
  /** the next month in which unhappy people may stop working */
  nextStrike: number;
  /** goods that came from other towns last month, or went to them if it is below zero */
  shared: Record<string, number>;
  /** for each good that a partner world can send: the share of last month's supplies that came from there */
  freight?: Record<string, number>;
  /** how old the town is, from 0 to 100 */
  worn: number;
  /** wares from other places that people had enough of last month */
  wares: string[];
  /** other things that people talked about last month: guests, and settlers who still wait for what they were promised */
  talk: { words: string; points: number }[];
  /** what freighters brought last month, or took away if it is below zero */
  shipped?: Record<string, number>;
  /** how high it hangs. Only in a town that floats. Always replaced, never changed */
  floats?: Floating;
  /** where the train is. Only in a town on rails. Always replaced, never changed */
  rails?: Rolling;
  /** how long the crew has been there. Only where people take turns. Always replaced, never changed */
  shift?: Shift;
  /** kilowatts of light that reach its power dishes this month */
  beams: number;
  /** kilowatts that come by wire from other towns this month: made there, and by machines that only Earth can replace */
  wire?: Stock;
  /** the share of a child that is on its way, and how many were born this year and ever */
  children?: { part: number; year: number; all: number };
  /** what the drills do, and how much radiation there is. Only in a town in the ice. Always replaced, never changed */
  ice?: Icy;
  /** what is known about the sea below. Always replaced, never changed */
  sea?: Sea;
  /** how warm every building stands. Only on frozen ground. Always replaced, never changed */
  heat?: Warm;
  /** the lake in front of the town, and the boats on it. Always replaced, never changed */
  lake?: Lake;
  /** whether plastics from Titan have ever come here */
  moulded?: boolean;
}

export interface Icy {
  /** squares that wait for the drills, the next one first, and the work that has been done on that one */
  queue: number[];
  done: number;
  /** true if the foreman chooses what comes next when nobody else does */
  auto: boolean;
  /** true if everybody goes below when a radiation storm comes */
  hide: boolean;
  /** while they hide, nobody works on squares before this one */
  above: number;
  /** the radiation that people got last month, and how many of them are ill from it */
  dose: number;
  ill: number;
  storm: { starts: number; ends: number } | null;
  next: number;
}
export interface SeaSpot {
  kind: string;
  /** the month when a submarine first came here */
  seen: number | null;
  /** steps to the nearest warm spring. 0 is the spring itself */
  far: number;
  /** the name of the spring, and when somebody last took water from it */
  name?: string;
  taken?: number;
}
export interface Dive {
  /** the permanent name of the dock */
  from: string;
  spot: number;
  left: number;
  back: number;
  /** decided on the day it leaves, and shown to nobody */
  trouble: boolean;
}
export interface Sea {
  spots: SeaSpot[];
  dives: Dive[];
  /** true if the captains choose by themselves */
  roaming: boolean;
  /** jars studied since the beginning */
  studied: number;
  /** how many steps of the story are over */
  step: number;
}

/** A part of the way: what land it goes through, the crater it is named after, and how many sections are left. */
export interface Leg {
  id: string;
  name: string;
  left: number;
}
export interface Rolling {
  /** how many months the train is in front of the sun, and how many it should be */
  lead: number;
  goal: number;
  /** true if the foreman chooses the way at every junction */
  auto: boolean;
  way: Leg;
  /** the three ways behind the next junction, once it can be seen, and the one that was chosen */
  next: Leg[];
  pick: number | null;
  /** the land in front of the train, one column after the other */
  coming: string[][];
  /** sections laid this month, and since the train was built */
  laid: number;
  total: number;
  /** how many names of craters have been used */
  names: number;
  /** the month since when it has been standing still because there are no rails */
  stood: number | null;
}
export interface Shift {
  id: string;
  since: number;
  /** true if the next crew should have come already, but there was no money */
  late: boolean;
}

export interface Floating {
  /** the level where it is, and the one where the player wants it */
  at: number;
  goal: number;
  /** true if the captain may leave that level: out of bad weather, and down to fill the tanks */
  captain: boolean;
  /** true while the captain is down there because there was too little air */
  filling: boolean;
  /** the last month in which it sank because it was too heavy */
  sank: number | null;
  /** the weather that is coming or there, and when the next one is chosen */
  weather: { id: string; starts: number; ends: number } | null;
  next: number;
}

/** An explorer on its way. Always replaced, never changed. */
export interface Voyage {
  /** the permanent name of the ship, as it was called on the map */
  id: string;
  ship: string;
  to: string;
  way: string;
  /** the world it left from */
  from: string;
  people: number;
  left: number;
  arrives: number;
  /** the month when it comes home, or null if it stays there for ever */
  back: number | null;
  /** fixed on the day it leaves */
  risk: number;
  science: number;
  /** the square where it stood */
  spot: number;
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
  kind: 'bankrupt' | 'colonyDied';
  month: number;
  title: string;
  why: string[];
}

/** A town that the player founded. */
export interface Town {
  /** the name of its own world in the rules */
  id: string;
  of: string;
  name: string;
  /** where it stands on the land around the first town, and what the land is like there */
  spot: number;
  form: string;
  founded: number;
}

/** A world that lived through a whole gap between windows without Earth. */
export interface Passed {
  world: string;
  month: number;
  alive: number;
  of: number;
}

/** Launch pads that the sales office leaves for the player. */
export interface Office {
  now: number;
  window: number;
}

export interface GameState {
  /** how hard this game is */
  level: string;
  luck: string;
  /** true in trial runs, which nobody reads the news of */
  quiet: boolean;
  month: number;
  cash: number;
  monthsBelowZero: number;
  pads: Pad[];
  crew: Person[];
  /** people who want to be hired now */
  applicants: Person[];
  /** what must be decided now */
  /** "world" and "trip" are set if it is about a town or a team that explores */
  card: { id: string; who: number | null; world?: string; trip?: string; /** added to every chance on it */ help?: number } | null;
  cardsSeen: string[];
  /** something is going wrong now, and time stands still */
  alarm: Alarm | null;
  nextAlarm: number;
  nextCard: number;
  /** old decisions that will come back */
  coming: { month: number; card: string | null; who: number | null; says: string; world?: string; help?: number; /** only while this crisis is here */ crisis?: string; /** it waits until Earth speaks again */ waits?: boolean }[];
  /** changes to the rules that came from decisions */
  changes: { key: string; name: string; effects: Effect[]; ends: number | null; on?: string }[];
  fallen: { name: string; look: number; month: number; how: string }[];
  offers: Offer[];
  contracts: Contract[];
  contractOffers: ContractOffer[];
  /** how often each long contract was finished in time */
  contractsDone: Record<string, number>;
  /** the special mission that somebody asks for now, until this month */
  special: { id: string; until: number } | null;
  specialsSeen: string[];
  nextSpecial: number;
  rival: Rival;
  /** the great crisis that everybody waits for, or that is here, and the month in which the next one is announced */
  crisis: CrisisNow | null;
  nextCrisis: number;
  crisesOver: CrisisOver[];
  /** the sales office picks jobs by itself, and keeps this many pads free now and at the next window. null while the player picks every job */
  office: Office | null;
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
    /** parts of the company that the player has bought back */
    bought: number;
    /** why confidence last changed */
    log: { month: number; points: number; why: string }[];
  };
  /** rare metals: the warehouse on Earth, the prices, and what is on its way */
  market: Market;
  /** routes between the player's own towns and worlds */
  trade: Trade;
  /** liners full of guests, settlers who want to come, and rockets and ideas that others buy */
  tours: Tours;
  newcomers: Newcomers;
  sales: Sales;
  /** how many in a hundred holiday beds are for the player's own people, and how rested everybody is, from 0 to 100 */
  holidays: { own: number; rested: number };
  /** goals investors suggest now, and the one the player took */
  suggested: (GoalTaken & { until: number })[];
  goal: GoalTaken | null;
  /** jobs flown for customers and rockets lost, since the start */
  tally: { jobs: number; rocketsLost: number };
  /** set while the player is holding every ship back from a world */
  hold: { world: string; started: number; ends: number; peopleAtStart: number } | null;
  /** ideas that are finished, and those the researchers will work on, in order. The last one is the goal */
  tech: { done: string[]; plan: string[] };
  /** points nobody has used yet, the firsts that have been noticed, answers from the deep that nobody has used yet, and the month of every great discovery */
  science: { points: number; firsts: string[]; answers: number; found: Record<string, number> };
  /** bad things going on now */
  /** the big project that is being built, and the months of work done on each */
  projects: { now: string | null; built: Record<string, number> };
  events: { id: string; ends: number }[];
  designs: Design[];
  /** how many times each rocket part has flown */
  flown: Record<string, number>;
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
  /** worlds that have passed the final test. The game goes on after it */
  passed: Passed[];
  /** towns besides the first one on each world */
  towns: Town[];
  /** the main job of each town, and the month from which it helps */
  townJobs: Record<string, { job: string; from: number }>;
  /** the towns that somebody looks after */
  mayors: Record<string, Mayor>;
  /** explorers on their way, and the month in which each new world was reached */
  voyages: Voyage[];
  reached: Record<string, number>;
  /** the last test while it lasts, how earlier tries ended, and the months in which the clocks on Earth stood still */
  silence: Silence | null;
  silences: SilenceOver[];
  waited: number;
  /** freighters that carry food, air and spare parts between the worlds while Earth is silent */
  fleet: Fleet;
}

/** The last test: Earth neither calls nor answers. */
export interface Silence {
  started: number;
  ends: number;
  /** the worlds on which somebody lived on the first day, and how many people that were */
  worlds: string[];
  people: number;
  nextTrouble: number;
  /** when the clock last stopped because a world runs short, or because people there are in need */
  warned: Record<string, number>;
  /** nobody answers any more, so it can no longer be called off */
  dead: boolean;
}
export interface SilenceOver {
  started: number;
  ended: number;
  won: boolean;
  /** the player called Earth before the time was over */
  called: boolean;
  /** it was no longer only a test */
  real: boolean;
  worlds: string[];
  /** worlds on which nobody is left */
  lost: string[];
  alive: number;
  of: number;
}
export interface Fleet {
  /** freighters besides those of the ship lines */
  ships: number;
  /** how many fly to each world */
  at: Record<string, number>;
  /** the harbour master sends them where they are needed most */
  auto: boolean;
  /** how much those who give keep for themselves */
  keeps: string;
  /** mayors build what all worlds together still lack */
  ready: boolean;
}

// ---------- everything a player can decide ----------

export type Action =
  | { do: 'fly'; offer: string; design: number }
  | { do: 'callOff'; pad: number }
  /** signs a long contract, changes its rocket, sends its next rocket now, or walks away from it */
  | { do: 'contract'; offer: string; design: number }
  | { do: 'contractRocket'; contract: string; design: number }
  | { do: 'contractFly'; contract: string }
  | { do: 'contractEnd'; contract: string }
  /** sends a rocket on the special mission, led by somebody with a name or by nobody. No way means no */
  | { do: 'special'; way: string | null; design: number; who: number | null }
  | { do: 'office'; keep: Office | null }
  | { do: 'choose'; option: number }
  | { do: 'goal'; goal: string }
  | { do: 'hire'; person: number }
  | { do: 'assign'; person: number; job: string | null }
  | { do: 'buildPad' }
  | { do: 'satellite'; build: Record<string, string>; design: number }
  | { do: 'launch'; world: string; ships: ShipPlan[] }
  | { do: 'place'; world: string; machine: string; spot: number }
  | { do: 'pack'; world: string; machine: string }
  /** says who comes first when there are not enough people, and null is as usual */
  | { do: 'staff'; world: string; machine: string; wish: Wish | null }
  /** makes a building on the world itself, out of its own materials */
  | { do: 'make'; world: string; cargo: string }
  /** begins a big project or goes on with it, and null lets the work rest */
  | { do: 'project'; project: string | null }
  | { do: 'design'; id: number; name: string; paint: number; build: Record<string, string> }
  /** "through" answers the questions on the way, and "then" adds it behind what is planned already */
  | { do: 'research'; tech: string; through?: string[]; then?: boolean }
  | { do: 'townRule'; world: string; rule: string; option: string }
  | { do: 'order'; spot: number; order: Order }
  | { do: 'nextHour' }
  | { do: 'explore'; world: string; machine: string; spot: number }
  | { do: 'roam'; world: string; on: boolean }
  | { do: 'handOver' }
  | { do: 'hold'; world: string }
  /** asks Earth to be silent, or calls Earth before the time is over */
  | { do: 'silence'; on: boolean }
  /** buys a freighter, or has a yard on another world build one */
  | { do: 'freighter'; yard?: string }
  | { do: 'fleet'; at: Record<string, number>; auto: boolean; keeps: string }
  /** tells every mayor to get ready for the long silence, or to stop that */
  | { do: 'getReady'; on: boolean }
  /** one freighter brings people, or buildings made from kits */
  | { do: 'ferry'; to: string; load: Load }
  /** fills the stores of every town for the long silence */
  | { do: 'fillUp' }
  /** says how high a floating town should hang, and whether the captain may leave that height when it has to be */
  | { do: 'height'; world: string; level: number; captain: boolean }
  /** how many in a hundred holiday beds are for the player's own people. The others are for guests who pay */
  | { do: 'holidays'; own: number }
  /** how far a town on rails should be in front of the sun, and whether the foreman chooses the ways */
  | { do: 'train'; world: string; goal: number; auto: boolean }
  /** the way at the next junction */
  | { do: 'way'; world: string; pick: number }
  | { do: 'shift'; world: string; option: string }
  /** puts a square of ice on the list of the drills, or takes it off again */
  | { do: 'melt'; world: string; spot: number }
  /** whether the foreman chooses what to melt, and whether everybody goes below in a radiation storm */
  | { do: 'iceRules'; world: string; auto: boolean; hide: boolean }
  /** sends a submarine to a dark place, or to a spring for water */
  | { do: 'dive'; world: string; from: string; spot: number }
  | { do: 'divers'; world: string; on: boolean }
  /** tells a boat where to go again and again, or nowhere, and which way */
  | { do: 'sail'; world: string; from: string; to: number | null; way: SailWay }
  | { do: 'captains'; world: string; auto: boolean }
  /** what the tankers take first */
  | { do: 'tankers'; world: string; first: string }
  /** begins a new town on a place that a rover has seen */
  | { do: 'found'; world: string; spot: number; name: string; job: string | null }
  | { do: 'townJob'; world: string; job: string }
  /** makes an old town as good as new */
  | { do: 'renovate'; world: string }
  /** gives a town a mayor, changes what they may do, or sends them home if there is no style */
  | { do: 'mayor'; world: string; style: string | null; budget: number; calls: boolean; rules: boolean }
  /** sends people and crates by road to another town on the same world */
  | { do: 'convoy'; from: string; to: string; load: Load }
  /** sends an explorer from a dock to a new world */
  | { do: 'voyage'; world: string; to: string; way: string }
  /** buys away what the other company needs, so that it is ready later */
  | { do: 'outbid' }
  /** begins to get ready for the crisis, and says who leads it */
  | { do: 'prepare'; measure: string }
  | { do: 'lead'; person: number | null }
  | { do: 'askInvestors' }
  /** buys back a part of the company from the investors */
  | { do: 'buyPart' }
  /** sells metal out of the warehouse on Earth, or says how the sales office sells it from now on */
  | { do: 'sell'; ore: string; tonnes: number }
  | { do: 'sellRule'; ore: string; rule: SellRule }
  /** opens a trade route between two places, or builds the next size of one that is there. "yard" is the world where the first freighter is built */
  | { do: 'route'; from: string; to: string; yard?: string }
  | { do: 'closeRoute'; route: string }
  /** has a passenger liner built, sends it on a tour, or sells it */
  | { do: 'liner'; name: string; stops: string[]; cabin: string; yard?: string }
  | { do: 'tour'; liner: number; stops: string[]; cabin: string }
  | { do: 'sellLiner'; liner: number }
  /** says yes to the settlers who ask, and in which town they will live. No town means no */
  | { do: 'welcome'; town: string | null }
  /** puts one of the drawings into the shop window, or changes its price. No drawing takes it out */
  | { do: 'model'; design: number | null; price: string }
  /** the answer to whoever wants to buy an idea */
  | { do: 'buyer'; answer: 'sell' | 'give' | 'keep' };

export type Move = { month: number; action: Action };
