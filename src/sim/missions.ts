// Work for customers. Each job says what it asks of a rocket, and the player
// chooses which job to take and which rocket flies it.
import { isJanuary, januariesSoFar, nextWindow, windowOpen } from './calendar';
import { matters, met, settlers } from './conditions';
import { missionOf } from './data';
import { changeConfidence } from './investors';
import { happens, roll, wholeNumber } from './luck';
import { cents, moveMoney } from './money';
import { tell } from './news';
import { noPad, freePads, keptForHelp, padsFreeBy } from './pads';
import { learn } from './science';
import { contractFlown } from './contracts';
import { countFlight, designOf, rocketStats, type RocketStats } from './rockets';
import { rulesFor } from './rules';
import type { Design, Fit, GameData, GameState, Mission, Offer, Pad } from './types';

/** Months a job would take this company. */
export const monthsFor = (data: GameData, s: GameState, kind: Mission) => Math.max(1, Math.round(kind.months * rulesFor(data, s).settings.missions.monthsTimes));

/** What customers pay now, as a percent of what they paid in the first year. Prices fall as more companies
 * learn to fly, but a company with people on another world is famous, and wins some of that back. */
export function payPercent(data: GameData, s: GameState, month = s.month): number {
  const { fullPayYears, payFallsEachJanuaryPercent, lowestPayPercent, fameForEachPersonPercent } = data.settings.missions;
  const people = settlers(data, s);
  const fallen = Math.max(lowestPayPercent, 100 - payFallsEachJanuaryPercent * Math.max(0, januariesSoFar(data, month - s.waited) - fullPayYears));
  return Math.min(100, Math.round(fallen + people * fameForEachPersonPercent));
}

/** The part of the pay that comes at once, and the part that comes when the rocket has flown. */
export function halves(data: GameData, pay: number): { first: number; rest: number } {
  const first = cents((pay * data.settings.missions.paidWhenSignedPercent) / 100);
  return { first, rest: cents(pay - first) };
}

const wellTried = (data: GameData, s: GameState, build: Record<string, string>) =>
  Object.values(build).every(id => (s.flown[id] ?? 0) >= data.settings.rocket.newPartRisk.length);

/** Each thing a job asks for, in plain words, and whether this rocket has it. */
export function checkFit(data: GameData, s: GameState, kind: { fit: Fit }, build: Record<string, string>, stats: RocketStats = rocketStats(data, s, build)): { words: string; ok: boolean }[] {
  const { fit } = kind;
  const { words } = data.settings.rocket;
  const list = [{ words: `carries ${fit.tonnes} t`, ok: stats.carries >= fit.tonnes }];
  if (fit.seats) list.push({ words: `${fit.seats} seats`, ok: stats.seats >= fit.seats });
  for (const x of fit.can ?? []) list.push({ words: words[x] ?? x, ok: stats.can.includes(x) });
  if (fit.mostRisk !== undefined) list.push({ words: `lost ${fit.mostRisk} in 100 at most`, ok: stats.risk <= fit.mostRisk });
  if (fit.wellTried) list.push({ words: 'every part well tried', ok: wellTried(data, s, build) });
  return list;
}

export const fits = (data: GameData, s: GameState, kind: { fit: Fit }, build: Record<string, string>, stats?: RocketStats) => checkFit(data, s, kind, build, stats).every(x => x.ok);

/** What is likely to be left each month once the rocket is paid for and failures are counted. */
export function likelyEachMonth(data: GameData, s: GameState, offer: Offer, stats: RocketStats): number {
  const kind = missionOf(data, offer.mission);
  return cents((offer.pay - (halves(data, offer.pay).rest * stats.risk) / 100 - stats.price) / monthsFor(data, s, kind));
}

/** The rocket that would leave the most money, or null if none can do it. */
export function bestRocket(data: GameData, s: GameState, offer: Offer): { design: Design; each: number } | null {
  const kind = missionOf(data, offer.mission);
  let best: { design: Design; each: number } | null = null;
  for (const design of s.designs) {
    const stats = rocketStats(data, s, design.build);
    if (!fits(data, s, kind, design.build, stats)) continue;
    const each = likelyEachMonth(data, s, offer, stats);
    if (!best || each > best.each) best = { design, each };
  }
  return best;
}

export const endsIfSigned = (data: GameData, s: GameState, offer: Offer) => s.month + monthsFor(data, s, missionOf(data, offer.mission));
/** True if the pad is free again in time for the next window. */
export const freeForWindow = (data: GameData, s: GameState, offer: Offer) => endsIfSigned(data, s, offer) <= nextBigWindow(data, s);
/** The next window of any far world that ships should go to. */
export const nextBigWindow = (data: GameData, s: GameState, month = s.month): number => Math.min(...data.worlds.filter(w => !w.of && w.windows.everyMonths > 1 && matters(s, w)).map(w => nextWindow(w, month + 1)));
/** In the month of a window the free pads are for the player's own ships, unless every ship is held back. */
export const padsAreForShips = (data: GameData, s: GameState, month = s.month): boolean => !s.hold && data.worlds.some(w => !w.of && w.windows.everyMonths > 1 && matters(s, w) && windowOpen(w, month));

export function whyNotFly(data: GameData, s: GameState, offerId: string, designId: number): string | null {
  const offer = s.offers.find(o => o.id === offerId);
  if (!offer) return 'That customer has gone.';
  if (freePads(s).length === 0) return noPad(data, s);
  const design = designOf(s, designId);
  if (!design) return 'That rocket does not exist.';
  const stats = rocketStats(data, s, design.build);
  const lacks = checkFit(data, s, missionOf(data, offer.mission), design.build, stats).filter(x => !x.ok);
  if (lacks.length) return `${design.name} does not fit. It needs: ${lacks.map(x => x.words).join(', ')}.`;
  const { first } = halves(data, offer.pay);
  if (s.cash + first < stats.price) return `The rocket costs $${stats.price}M. You would have $${Math.floor(Math.max(0, s.cash + first))}M.`;
  return null;
}

export function fly(data: GameData, s: GameState, offerId: string, designId: number, feePercent = 0): void {
  const offer = s.offers.find(o => o.id === offerId)!;
  const { name, paint, build } = designOf(s, designId)!;
  const { price, risk } = rocketStats(data, s, build);
  const { first, rest } = halves(data, cents((offer.pay * (100 - feePercent)) / 100));
  moveMoney(s, 'Customers', first, 'income');
  moveMoney(s, 'Rockets for customers', -price, 'cost');
  freePads(s)[0].job = { kind: 'mission', mission: offer.mission, rocket: { name, paint, build }, risk, paid: first, toCome: rest, cost: price, signed: s.month, endsMonth: endsIfSigned(data, s, offer) };
  s.offers = s.offers.filter(o => o !== offer);
}

/** The sales office fills the pads with the best jobs, except those the player keeps, and takes a little of the pay. */
export function officeSigns(data: GameData, s: GameState): void {
  const { officeFeePercent } = data.settings.missions;
  if (!s.office || padsAreForShips(data, s)) return;
  const opens = nextBigWindow(data, s);
  while (freePads(s).length > Math.max(s.office.now, keptForHelp(s))) {
    const mayMiss = padsFreeBy(s, opens) > s.office.window;
    let best: { offer: Offer; design: Design; each: number } | null = null;
    for (const offer of s.offers) {
      if (!mayMiss && !freeForWindow(data, s, offer)) continue;
      const found = bestRocket(data, s, offer);
      if (found && found.each > data.settings.pads.smallJobsMillions && (!best || found.each > best.each)) best = { offer, ...found };
    }
    if (!best || whyNotFly(data, s, best.offer.id, best.design.id)) return;
    fly(data, s, best.offer.id, best.design.id, officeFeePercent);
  }
}

/** The rocket has left the pad: it works, or it does not. */
export function finishMission(data: GameData, s: GameState, pad: Pad): void {
  const { job } = pad;
  if (job?.kind !== 'mission') return;
  const kind = missionOf(data, job.mission);
  const { bad } = data.investors;
  countFlight(data, s, job.rocket.build);
  if (happens(job.risk, s.luck, 'missionFails', s.month, `pad${pad.id}`)) {
    s.tally.rocketsLost += 1;
    const aboard = !!kind.fit.seats;
    changeConfidence(s, -(aboard ? bad.launchFailureWithPeople : bad.launchFailure), aboard ? 'People died on your rocket' : 'A launch failure');
    tell(s, 'bad', `${job.rocket.name} was lost`, `${kind.name}: the rocket failed after ${job.endsMonth - job.signed} months of work. ${aboard ? 'Everyone on board died. ' : ''}The other $${Math.round(job.toCome)}M will not be paid.`, aboard || !s.office);
    return;
  }
  s.tally.jobs += 1;
  moveMoney(s, 'Customers', job.toCome, 'income');
  let extra = '';
  if (kind.done) {
    const { confidence, science, words } = kind.done;
    if (confidence) changeConfidence(s, confidence, kind.name);
    extra = `${words ? ` ${words}` : ''}${science ? ` ${learn(s, science)}` : ''}`;
  }
  const { scandal } = kind;
  const caught = scandal && happens(scandal.percent, s.luck, 'scandal', s.month, `pad${pad.id}`);
  if (caught) {
    changeConfidence(s, -scandal.confidence, kind.name);
    extra = ` ${scandal.words}`;
  }
  if (job.contract) return contractFlown(data, s, job.contract, `${job.rocket.name} flew well, and $${Math.round(job.toCome)}M came in.${extra}`);
  tell(s, caught ? 'bad' : 'good', `${kind.name}: done`, `${job.rocket.name} flew well, and $${Math.round(job.toCome)}M came in.${extra} Pad ${pad.id} is free.`, !s.office);
}

/** Old offers leave and new ones come, so that a few are always open. */
export function refreshOffers(data: GameData, s: GameState): void {
  const { open, openMonthsLow, openMonthsHigh, luckLow, luckHigh } = data.settings.missions;
  const { payTimes } = rulesFor(data, s).settings.missions;
  s.offers = s.offers.filter(o => o.until >= s.month);
  for (let place = 1; place <= open; place++) {
    if (s.offers.some(o => o.place === place)) continue;
    const name = `place${place}`;
    const list = data.missions.filter(m => m.often > 0 && met(s, m.needs) && !s.offers.some(o => o.mission === m.id));
    if (list.length === 0) return;
    let left = roll(s.luck, 'offerKind', s.month, name) * list.reduce((n, m) => n + m.often, 0);
    const kind = list.find(m => (left -= m.often) < 0) ?? list[list.length - 1];
    const luck = luckLow + (luckHigh - luckLow) * roll(s.luck, 'offerPay', s.month, name);
    const months = kind.openMonths ?? wholeNumber(openMonthsLow, openMonthsHigh, s.luck, 'offerOpen', s.month, name);
    const offer: Offer = { id: `m${s.month}p${place}`, place, mission: kind.id, pay: Math.round((kind.payMillions * luck * payTimes * payPercent(data, s)) / 100), until: s.month + months - 1 };
    s.offers = [...s.offers, offer];
    // Only worth stopping for if there is a pad to give it and the pad would be back in time.
    const stop = s.month > 1 && !s.office && freePads(s).length > 0 && freeForWindow(data, s, offer) && bestRocket(data, s, offer) !== null;
    if (stop) tell(s, 'plain', `New customer: ${kind.name}`, `They pay $${offer.pay}M, and you have a free pad.`, true);
  }
}

/** Each January: tells the player when customers pay less than last year. */
export function watchPrices(data: GameData, s: GameState): void {
  if (!isJanuary(data, s.month)) return;
  const now = payPercent(data, s);
  if (now >= payPercent(data, s, s.month - 1)) return;
  tell(s, 'bad', 'Customers pay less from now on', `Everyone can buy rockets now. New jobs pay ${now}% of what they paid at the start. Only a company with people living on another world is famous enough to ask for more.`, false);
}
