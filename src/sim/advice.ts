// "Needs you now": facts that a player might miss. It says what is happening,
// and never what to buy.
import { calendarMonth, monthName, nextWindow, windowOpen } from './calendar';
import { cashAhead } from './cash';
import { buysForTown } from './conditions';
import { bodyOf, eventOf, goodOf, onOrIn } from './data';
import { levelOf } from './mood';
import { nextPossibleLanding } from './flights';
import { whyNotHold } from './hold';
import { investorOffer, payoutOn, whyNotAsk } from './investors';
import { forecast } from './outlook';
import { freePads, padsFreeBy } from './pads';
import { withYards, yardsOn } from './ports';
import { openIdeas } from './science';
import { sistersCanHelp } from './towns';
import type { GameData, GameState } from './types';

export interface Need {
  id: string;
  urgent: boolean;
  text: string;
  /** the screen where something can be done about it */
  where: 'company' | 'crew' | 'missions' | 'world' | 'load' | 'research' | 'town';
}

export function needsYou(data: GameData, s: GameState): Need[] {
  if (s.outcome) return [];
  const list: Need[] = [];
  const add = (id: string, urgent: boolean, where: Need['where'], text: string) => list.push({ id, urgent, where, text });

  for (const world of data.worlds) {
    const c = s.colonies[world.id];
    const { levels } = data.settings.mood;
    const level = levels.indexOf(levelOf(data, c));
    if (c.people > 0 && level < 2) add(`mood/${world.id}`, level === 0, 'town', `People ${onOrIn(world)} are ${levels[level].name}. ${levels[level].note}.`);
    if (world.windows.everyMonths === 1) {
      if (c.people > 0 && c.shortNow.length > 0) add('short', false, 'world', `${goodOf(data, c.shortNow[0]).name} ${onOrIn(world)} is running short, so some machines stand still.`);
      continue;
    }
    const flying = s.flights.filter(f => f.world === world.id);
    const passed = s.passed.some(p => p.world === world.id);
    const holding = s.hold?.world === world.id;
    const open = windowOpen(world, s.month);
    const next = nextWindow(world, s.month + 1);
    const free = freePads(s).length;

    if (open && !holding && !world.of && !passed && !flying.some(f => f.launched === s.month)) {
      const canHold = whyNotHold(data, s, world.id) === null;
      add('window', true, free > 0 ? 'load' : 'missions', `The ${world.name} window is open this month only. ${free === 0 ? 'Every launch pad is busy.' : `You have ${free} free ${free === 1 ? 'pad' : 'pads'}.`}${canHold ? ' You could also hold every ship back.' : ''}`);
    }
    if (c.people > 0) {
      const { runsOut } = forecast(data, s, world, { flights: flying });
      // Ships on the way have already been counted, so help means the next one that could still be sent.
      const help = nextPossibleLanding(world, s);
      const short = data.goods.filter(g => runsOut[g.id] !== null && runsOut[g.id]! <= help && !(s.towns.length > 0 && runsOut[g.id]! > s.month && sistersCanHelp(data, s, world.id, g.id))).sort((a, b) => runsOut[a.id]! - runsOut[b.id]!);
      if (short.length > 0) {
        const { id } = short[0];
        const now = runsOut[id]! <= s.month;
        const more = short.length > 1 ? ` ${short.length - 1} more will run short too.` : '';
        const when = now ? `${goodOf(data, id).name} ${onOrIn(world)} is running short now.` : `${goodOf(data, id).name} ${onOrIn(world)} should last until ${monthName(data, runsOut[id]!)}.`;
        add(world.of ? `short/${world.id}` : 'short', true, open && !holding && free > 0 ? 'load' : 'world', `${when} The next ship you could send lands in ${monthName(data, help)}.${more}`);
      }
    }
    if (world.of) continue;
    if (!open && !holding && !passed && padsFreeBy(s, next) === 0) add('padsBusy', next - s.month <= 6, 'missions', `Every launch pad will be busy when the ${world.name} window opens in ${monthName(data, next)}, so no ship could leave.`);
    const shoppers = passed ? data.worlds.filter(w => bodyOf(w) === world.id && buysForTown(s, w.id) && s.colonies[w.id].people > 0).length : 0;
    if (shoppers > 0 && !open && !holding && next - s.month <= 6) {
      const ships = padsFreeBy(s, next) + withYards(data, s).filter(w => bodyOf(w) !== world.id).reduce((n, w) => n + yardsOn(data, s, w.id).length, 0);
      if (ships < shoppers) add('mayorsPads', true, 'missions', `${shoppers} ${shoppers === 1 ? 'mayor wants a ship' : 'mayors want a ship each'} when the ${world.name} window opens in ${monthName(data, next)}, but ${ships === 0 ? 'no ship' : `only ${ships} ${ships === 1 ? 'ship' : 'ships'}`} could leave then. Your sales office can keep more pads free.`);
    }
    for (const e of s.events) if (eventOf(data, e.id).world === world.id && c.people > 0) add(e.id, false, 'world', `${eventOf(data, e.id).name} on ${world.name} until ${monthName(data, e.ends)}.`);
  }

  const { eachMonth, nextPay, runsOut } = cashAhead(data, s);
  const offer = whyNotAsk(data, s) === null ? investorOffer(data, s) : 0;
  const ask = offer > 0 ? ` Investors would give you $${Math.round(offer)}M today.` : '';
  const limit = data.settings.company.bankruptAfterMonthsBelowZero;
  if (s.cash < 0) add('money', true, 'company', `You are overdrawn. After ${limit} months below zero in a row the company is bankrupt.${ask}`);
  else if (runsOut !== null) add('money', true, 'company', `Your cash runs out in ${monthName(data, runsOut)}.${eachMonth < 0 ? ` Bills take $${Math.round(-eachMonth)}M a month.` : ''}${nextPay ? ` The next rocket brings $${Math.round(nextPay.millions)}M in ${monthName(data, nextPay.month)}.` : ''}${ask}`);

  const payout = payoutOn(data, s);
  if (payout >= 1 && calendarMonth(data, s.month) >= 10) add('payout', false, 'company', `In January investors take the cash you do not use. With what you have now, that is $${Math.round(payout)}M.`);

  const free = freePads(s);
  if (free.length > 0) add('pads', false, 'missions', `${free.length === 1 ? `Launch pad ${free[0].id} is` : `Launch pads ${free.slice(0, -1).map(p => p.id).join(', ')} and ${free[free.length - 1].id} are`} empty. Small jobs earn very little.`);
  if (s.suggested.length > 0) add('goal', false, 'company', 'Your investors suggest a goal.');
  if (s.applicants.length > 0) add('hire', false, 'crew', `${s.applicants.length} people want to work for you.`);
  if (s.tech.plan.length === 0 && openIdeas(data, s).length > 0) add('research', false, 'research', 'Your researchers have no goal.');
  return list;
}
