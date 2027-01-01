// The last test: for five years Earth neither calls nor answers. Earth was the bank, so money stands
// still, and everything that waits for an answer from there waits. Only the player's own worlds go on.
import { monthName } from './calendar';
import { cardOf } from './choices';
import { met, stillNeeds } from './conditions';
import { isCrewed } from './colony';
import { crisisHere } from './crisis';
import { bodyOf, cargoOf, onOrIn, townName, worldOf } from './data';
import { spend } from './money';
import { finishMonth } from './month';
import { cheerUp } from './mood';
import { changeConfidence } from './investors';
import { copyGame } from './game';
import { fleetPlan, runsOut, type FleetStop } from './fleet';
import { roll, wholeNumber } from './luck';
import { standing } from './map';
import { learn } from './science';
import { rulesFor } from './rules';
import { tell } from './news';
import type { Action, GameData, GameState, World } from './types';

/** Worlds away from Earth on which somebody lives, each of them once. */
export const settled = (files: GameData, s: GameState): World[] => files.worlds.filter(w => !w.of && files.worlds.some(x => bodyOf(x) === w.id && s.colonies[x.id].people > 0));
export const everybody = (s: GameState): number => Object.values(s.colonies).reduce((n, c) => n + c.people, 0);
/** People alive on the last day who are enough. */
export const aliveNeeded = (files: GameData, people: number): number => Math.ceil((people * files.silence.aliveOf100) / 100);

/** What is still missing before the player can ask Earth to be silent, one line for each. */
export function silenceNeeds(files: GameData, s: GameState): { words: string; ok: boolean }[] {
  const { needs, worlds, people } = files.silence;
  const here = settled(files, s).length;
  const all = everybody(s);
  return [
    ...needs.map(n => ({ words: met(s, [n]) ? 'The first test is passed' : `Needs ${stillNeeds(files, s, [n])}`, ok: met(s, [n]) })),
    { words: here >= worlds ? `People live on ${here} worlds` : `People live on ${here} of ${worlds} worlds`, ok: here >= worlds },
    { words: all >= people ? `${all} people live away from Earth` : `${all} of ${people} people live away from Earth`, ok: all >= people },
  ];
}

export function whyNotSilence(files: GameData, s: GameState, on: boolean): string | null {
  const now = s.silence;
  if (!on) {
    if (!now) return 'Earth is listening.';
    return now.dead ? 'Nobody answers any more.' : null;
  }
  if (now) return `Earth is silent until ${monthName(files, now.ends)}.`;
  const missing = silenceNeeds(files, s).find(n => !n.ok);
  if (missing) return `${missing.words}. That is not enough yet.`;
  const last = s.silences[s.silences.length - 1];
  if (s.silences.some(x => x.won)) return 'You have shown already that your worlds can live without Earth.';
  if (last && s.month < last.ended + files.silence.again) return `Earth wants a year to get used to you again. Ask in ${monthName(files, last.ended + files.silence.again)}.`;
  if (s.hold) return `Every ship is held back until ${monthName(files, s.hold.ends)}.`;
  const here = crisisHere(s);
  if (here) return `Not in the middle of a crisis. It is over in ${monthName(files, here.ends!)}.`;
  if (s.voyages.length > 0) return 'An explorer is still on its way. Somebody has to listen for it.';
  if (s.card) return 'Decide first what is on the table.';
  if (s.cash < 0) return 'You owe money on Earth. Nobody lets you hang up before you have paid.';
  return null;
}

/** Decisions that need somebody on Earth, and those that need people who have time. */
const NEEDS_EARTH: Action['do'][] = ['fly', 'callOff', 'contract', 'contractRocket', 'contractFly', 'contractEnd', 'special', 'office', 'goal', 'hire', 'buildPad', 'satellite', 'project', 'hold', 'outbid', 'prepare', 'lead', 'askInvestors', 'buyPart', 'sell', 'route', 'liner', 'tour', 'sellLiner', 'welcome', 'model', 'buyer'];
const NEEDS_TIME: Action['do'][] = ['found', 'voyage'];
/** Why a decision has to wait until Earth speaks again, or null. */
export function whyNotSilent(a: Action): string | null {
  if (a.do === 'launch') return 'No rocket leaves Earth now. A freighter can make a special trip instead.';
  if (NEEDS_TIME.includes(a.do)) return 'Everybody is needed at home while Earth is silent.';
  return NEEDS_EARTH.includes(a.do) ? 'Earth does not answer.' : null;
}

export function startSilence(files: GameData, s: GameState): void {
  const { months, story, troubles, deadAt, deadCard, fleet } = files.silence;
  const ends = s.month + months;
  // What Earth owes an answer to has to wait.
  s.coming = s.coming.map(x => ({ ...x, waits: true }));
  s.silence = { started: s.month, ends, worlds: settled(files, s).map(w => w.id), people: everybody(s), nextTrouble: s.month + troubles.first, warned: {}, dead: false };
  for (const { month, card } of story) {
    if (month === 0) s.card = { id: card, who: null };
    else if (met(s, cardOf(files, card).needs)) s.coming = [...s.coming, { month: s.month + month, card, who: null, says: '' }];
  }
  // It turns real only once.
  if (!s.silences.some(x => x.real)) s.coming = [...s.coming, { month: s.month + deadAt, card: deadCard, who: null, says: '' }];
  if (!s.fleet.keeps) s.fleet = { ...s.fleet, keeps: fleet.keeps[0].id };
  // Everybody who is out exploring comes home.
  for (const w of files.worlds) s.colonies[w.id].trips = [];
  tell(s, 'plain', 'Earth is silent', `Nobody on Earth calls or answers until ${monthName(files, ends)}. ${settled(files, s).length} worlds look after each other now.`, false);
}

/** The player calls Earth before the time is over. */
export function callEarth(files: GameData, s: GameState): void {
  changeBack(s);
  finish(files, s, true);
  changeConfidence(s, -files.silence.callCosts, 'You called Earth before the time was over');
  tell(s, 'plain', 'Earth picks up at once', 'They had been sitting beside the telephone the whole time. You can try again in a year. Your freighters fly on.', false);
}

/** Missing ships of the trade routes are replaced, and old decisions come back again. */
function changeBack(s: GameState): void {
  s.coming = s.coming.map(({ waits: _, ...x }) => x);
  if (s.fleet.ships < 0) s.fleet = { ...s.fleet, ships: 0 };
}

function finish(files: GameData, s: GameState, called: boolean): void {
  const now = s.silence!;
  const alive = everybody(s);
  const lost = now.worlds.filter(id => !settled(files, s).some(w => w.id === id));
  const won = !called && lost.length === 0 && alive >= aliveNeeded(files, now.people);
  // Cards that belong to the silence have no meaning after it.
  s.coming = s.coming.filter(x => !x.card || !cardOf(files, x.card).silent);
  s.silence = null;
  s.silences = [...s.silences, { started: now.started, ended: s.month, won, called, real: now.dead, worlds: now.worlds, lost, alive, of: now.people }];
  s.investors.deathsCounted = Object.values(s.colonies).reduce((n, c) => n + c.deaths, 0);
}

/** In the morning: the line goes dead, or Earth speaks again. */
export function silenceMonth(files: GameData, s: GameState): void {
  if (!s.silence) return;
  earthWaits(s);
  if (!s.silence.dead && s.month - s.silence.started >= files.silence.deadAt && !s.silences.some(x => x.real)) s.silence = { ...s.silence, dead: true };
  if (s.month < s.silence.ends) return;
  const { dead } = s.silence;
  changeBack(s);
  finish(files, s, false);
  const over = s.silences[s.silences.length - 1];
  const { prize, lost } = files.silence;
  if (over.won) {
    changeConfidence(s, prize.confidence, 'Your worlds lived without Earth');
    for (const w of files.worlds) cheerUp(files, s, w, prize.cheers);
    tell(s, 'good', 'Your worlds can live without Earth', `${over.alive} of ${over.of} people are alive, and somebody lives on each of your ${over.worlds.length} worlds. ${learn(s, prize.science)}`, true);
  } else {
    changeConfidence(s, lost.confidence, 'Your worlds still need Earth');
    const names = over.lost.map(id => townName(worldOf(files, id)));
    const why = names.length > 0 ? `Nobody is left ${over.lost.map(id => onOrIn(worldOf(files, id))).join(' and ')}.` : `Only ${over.alive} of ${over.of} people lived through it. ${aliveNeeded(files, over.of)} were needed.`;
    tell(s, 'bad', 'Your worlds still need Earth', `${why} You can try again in ${monthName(files, s.month + files.silence.again)}.`, true);
  }
  if (dead) s.card = { id: files.silence.after, who: null };
}

/** Everything that waits for an answer from Earth waits one month longer. */
function earthWaits(s: GameState): void {
  const later = (n: number) => (n >= s.month - 1 ? n + 1 : n);
  const all = (list: Record<string, number>) => Object.fromEntries(Object.entries(list).map(([id, n]) => [id, later(n)]));
  s.waited += 1;
  s.pads = s.pads.map(p => ({ ...p, readyMonth: later(p.readyMonth), job: p.job && { ...p.job, signed: p.job.signed + 1, endsMonth: p.job.endsMonth + 1 } }));
  s.satellites = s.satellites.map(x => ({ ...x, worksFrom: x.worksFrom + 1, endsMonth: x.endsMonth + 1 }));
  s.offers = s.offers.map(x => ({ ...x, until: x.until + 1 }));
  s.contracts = s.contracts.map(x => ({ ...x, signed: x.signed + 1, until: x.until + 1 }));
  s.contractOffers = s.contractOffers.map(x => ({ ...x, until: x.until + 1, ...(x.wanted !== undefined ? { wanted: x.wanted + 1 } : {}) }));
  if (s.special) s.special = { ...s.special, until: s.special.until + 1 };
  s.nextSpecial += 1;
  s.nextCard += 1;
  s.nextCrisis += 1;
  const { crisis } = s;
  if (crisis) s.crisis = { ...crisis, warned: crisis.warned + 1, strikes: crisis.strikes + 1, twist: crisis.twist + 1, done: Object.fromEntries(Object.entries(crisis.done).map(([id, x]) => [id, { ...x, ready: later(x.ready) }])), leader: crisis.leader && { ...crisis.leader, since: crisis.leader.since + 1 } };
  s.rival = { ...s.rival, ready: all(s.rival.ready), customers: all(s.rival.customers), truce: later(s.rival.truce), lastOutbid: s.rival.lastOutbid && s.rival.lastOutbid + 1, nextCard: s.rival.nextCard + 1, nextLuck: s.rival.nextLuck + 1 };
  s.market = { ...s.market, news: s.market.news.map(x => ({ ...x, until: x.until + 1 })), nextNews: s.market.nextNews + 1, coming: s.market.coming.map(x => ({ ...x, lands: x.lands + 1 })) };
  s.trade = { ...s.trade, nextWish: s.trade.nextWish + 1, wish: s.trade.wish && { ...s.trade.wish, until: s.trade.wish.until + 1 } };
  s.newcomers = { ...s.newcomers, next: s.newcomers.next + 1, asking: s.newcomers.asking && { ...s.newcomers.asking, until: s.newcomers.asking.until + 1 } };
  s.sales = { ...s.sales, tasteUntil: s.sales.tasteUntil + 1, nextBuyer: s.sales.nextBuyer + 1, buyer: s.sales.buyer && { ...s.sales.buyer, until: s.sales.buyer.until + 1 } };
  s.tours = { ...s.tours, liners: s.tours.liners.map(l => ({ ...l, ready: later(l.ready) })) };
  s.suggested = s.suggested.map(g => ({ ...g, since: g.since + 1, due: g.due + 1, until: g.until + 1 }));
  if (s.goal) s.goal = { ...s.goal, since: s.goal.since + 1, due: s.goal.due + 1 };
  if (s.investors.lastAsked !== null) s.investors.lastAsked += 1;
  s.crew = s.crew.map(p => (p.where === null ? { ...p, joined: p.joined + 1 } : p));
  s.coming = s.coming.map(x => (x.waits ? { ...x, month: x.month + 1 } : x));
}

/** At the end of a month: nobody gets letters from home. A holiday helps a little. */
export function homesick(files: GameData, s: GameState): void {
  const { words } = files.silence.longing;
  const points = homesickNow(files, s);
  if (points === 0) return;
  for (const c of Object.values(s.colonies)) if (c.people > 0) c.talk = [...c.talk, { words, points: -points }];
}
export function homesickNow(files: GameData, s: GameState): number {
  if (!s.silence) return 0;
  const { everyMonths, most, times } = rulesFor(files, s).silence.longing;
  return Math.round(Math.min(most, Math.floor((s.month - s.silence.started) / everyMonths)) * times);
}

/** Whether somebody on one of the worlds knows an answer to nearly everything. */
export const hasAdvice = (files: GameData, s: GameState): boolean =>
  files.worlds.some(w => {
    const c = s.colonies[w.id];
    return c.people > 0 && standing(c).some(m => files.silence.advice.running.includes(m.cargo) && !m.repair && isCrewed(cargoOf(files, m.cargo), c, m));
  });

/** Stops the clock when a world begins to run short. Not every month: whoever knows it already has a year to mend it. */
export function warnOfShort(files: GameData, s: GameState): void {
  const now = s.silence;
  if (!now || s.quiet || s.card) return;
  const thin = runsOut(fleetPlan(files, s));
  const key = (x: FleetStop) => `${x.world}/${x.short}${x.lasts! <= 0 ? '!' : ''}`;
  const fresh = thin.filter(x => (now.warned[key(x)] ?? -Infinity) < s.month - 12);
  if (fresh.length === 0 || Object.values(now.warned).some(m => m > s.month - 4)) return;
  s.silence = { ...now, warned: { ...now.warned, ...Object.fromEntries(thin.map(x => [key(x), s.month])) } };
  const worst = fresh.reduce((a, b) => (b.lasts! < a.lasts! ? b : a));
  const places = fresh.filter(x => x.short === worst.short).map(x => onOrIn(worldOf(files, x.world)));
  const where = places.length === 1 ? places[0] : `${places.slice(0, -1).join(', ')} and ${places[places.length - 1]}`;
  const { name } = files.goods.find(g => g.id === worst.short)!;
  tell(s, 'bad', `${name} ${worst.lasts! <= 0 ? 'is short' : 'runs out'} ${where}`, `${worst.lasts! <= 0 ? 'There is not enough left for this month.' : `It lasts ${worst.lasts} more ${worst.lasts === 1 ? 'month' : 'months'} ${onOrIn(worldOf(files, worst.world))}.`} Somebody has to make more of it, or keep less for themselves.`, true);
}

/** Now and then something goes wrong between the worlds. */
export function drawTrouble(files: GameData, s: GameState): void {
  const now = s.silence;
  if (!now || s.card || s.month < now.nextTrouble) return;
  const { low, high } = files.silence.troubles;
  s.silence = { ...now, nextTrouble: s.month + wholeNumber(low, high, s.luck, 'silenceGap', s.month, 'gap') };
  // Somebody has to be there to call Earth on the last day.
  if (s.month >= now.ends - 2) return;
  const open = files.choices.filter(c => c.silent && c.often > 0 && !s.cardsSeen.includes(c.id) && met(s, c.needs));
  if (open.length === 0) return;
  let left = roll(s.luck, 'silenceCard', s.month, 'pick') * open.reduce((n, c) => n + c.often, 0);
  const card = open.find(c => (left -= c.often) < 0) ?? open[open.length - 1];
  s.card = { id: card.id, who: null, ...(card.about ? { world: card.about } : {}) };
  s.cardsSeen = [...s.cardsSeen, card.id];
}

// ---------- getting ready ----------

/** What it costs to fill every store in every town to the top. */
export function fillPrice(files: GameData, s: GameState): number {
  const { millions } = files.silence.stores;
  let price = 0;
  for (const w of files.worlds) {
    const c = s.colonies[w.id];
    if (c.people === 0) continue;
    const { stores } = worldOf(rulesFor(files, s, w.id), w.id);
    for (const [good, each] of Object.entries(millions)) price += Math.max(0, (stores[good] ?? 0) - c.stores[good].earth - c.stores[good].local) * each;
  }
  return Math.round(price);
}
export function whyNotFill(files: GameData, s: GameState): string | null {
  if (!files.silence.needs.every(n => met(s, [n]))) return 'Nobody needs that yet.';
  if (s.silence) return 'Earth does not answer, so nothing can be bought.';
  if (rulesFor(files, s).settings.pads.open === 0) return 'Nobody may launch from Earth now.';
  const price = fillPrice(files, s);
  if (price === 0) return 'Every store is full.';
  return s.cash < price ? `It costs $${price}M and you have $${Math.floor(Math.max(0, s.cash))}M.` : null;
}
export function fillUp(files: GameData, s: GameState): void {
  spend(s, 'Filling every store', fillPrice(files, s), 'investment');
  for (const w of files.worlds) {
    const c = s.colonies[w.id];
    if (c.people === 0) continue;
    const { stores } = worldOf(rulesFor(files, s, w.id), w.id);
    for (const good of Object.keys(files.silence.stores.millions)) c.stores[good].earth = Math.max(c.stores[good].earth, (stores[good] ?? 0) - c.stores[good].local);
  }
}

// ---------- the odds ----------

export interface SilenceTrial {
  won: boolean;
  alive: number;
  of: number;
  /** worlds on which nobody was left, and what they ran out of first */
  lost: { world: string; good: string | null }[];
}

/**
 * Plays the five years once with other luck. The harbour master sends the ships, and nobody decides
 * anything well: the last answer on every card. The game's real luck is never used.
 * It stops after every month, so that a screen can go on moving meanwhile.
 */
export function* silenceTrial(files: GameData, s: GameState, i: number): Generator<number, SilenceTrial> {
  const t = copyGame(s);
  t.quiet = true;
  t.history = [];
  t.news = [];
  t.luck = `silence ${i} of ${s.month}`;
  if (!t.silence) {
    t.card = null;
    startSilence(files, t);
  }
  t.fleet = { ...t.fleet, auto: true };
  const { worlds, people } = t.silence!;
  const first: Record<string, string> = {};
  const gone: string[] = [];
  const count = t.silences.length;
  for (let m = 0; m < files.silence.months && t.silences.length === count && !t.outcome; m++) {
    finishMonth(files, t);
    yield m;
    for (const id of worlds) {
      const c = t.colonies[id];
      if (c.people === 0) {
        if (!gone.includes(id)) gone.push(id);
        continue;
      }
      const hit = files.goods.find(g => g.whenShort.rule === 'peopleDie' && (c.shortMonths[g.id] ?? 0) > 0);
      if (hit) first[id] = hit.id;
    }
  }
  const over = t.silences[count];
  return { won: !!over?.won, alive: everybody(t), of: people, lost: gone.map(world => ({ world, good: first[world] ?? null })) };
}
/** The same in one go. */
export function trySilence(files: GameData, s: GameState, i: number): SilenceTrial {
  const trial = silenceTrial(files, s, i);
  for (;;) {
    const { done, value } = trial.next();
    if (done) return value;
  }
}
