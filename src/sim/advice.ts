// "What now?": what waits for the player, the most important first, and the big goal behind it all.
// It says what is happening, and never what to buy.
import { calendarMonth, monthName, nextWindow, windowOpen } from './calendar';
import { cashAhead } from './cash';
import { buysForTown, matters } from './conditions';
import { contractOf, contractPlan } from './contracts';
import { cargoOf, bodyOf, eventOf, goesTo, goodOf, isOpen, midSentence, onOrIn, onWorld, techOf, townName, worldOf } from './data';
import { beamPlan, beamsOpen, litTowns, spareLight } from './beams';
import { liftAt, skyOf, weightOf } from './floats';
import { heatOf, warmthNow } from './heat';
import { digsAlone, doseNow, freeRooms } from './ice';
import { blipOf, boatsAt, sailsAlone } from './lake';
import { picksAlone, railsLast } from './rails';
import { rulesFor } from './rules';
import { diveSpots, divesAlone, docksAt } from './sea';
import { holidayPlan, tiredNow } from './holidays';
import { crisisAhead, crisisOf, hungryMonths, measuresNow, readiness, whyNotPrepare } from './crisis';
import { bestSpot, crates, standing } from './map';
import { levelOf } from './mood';
import { nextPossibleLanding } from './flights';
import { whyNotHold } from './hold';
import { investorOffer, ownsItself, partPrice, payoutOn, whyNotAsk, whyNotBuyPart } from './investors';
import { isEmpty, marketOpen, metals, metalWaits, tonnesInWords, veinAt } from './market';
import { forecast } from './outlook';
import { freePads, grounded, padsFreeBy } from './pads';
import { refuelsFor, withYards, yardsOn } from './ports';
import { finished, whyNotProject } from './projects';
import { does, groupOf, groupsAtHome, leavesIn, newcomersOpen, wantsIn } from './newcomers';
import { modelPlan, salesOpen } from './sales';
import { linerPrice, tourPlaces, tourPlan, tourRules, toursOpen } from './tours';
import { isFlying, leaves, nextOutbid, openRaces, outbidPrice, slack } from './rival';
import { openIdeas, whyNotResearch } from './science';
import { discoveries } from './great';
import { specialOf } from './specials';
import { mouldedTowns, pourer, sparePlastics, tankerPlan, tankersOpen } from './tankers';
import { routeGives, routeName, routePrice, tradeOpen, tradePlaces, tradePlan, tradeReach, wareOf, whyNotRoute } from './trade';
import { canHaveTowns, priceOfTown, sistersCanHelp, townsOn, whyNotHere } from './towns';
import { docksOn, explorersOn, outbound, whyNotVoyage } from './voyages';
import { renovationParts, renovationPrice, wornHarm, wornNow } from './wear';
import { fleetPlan, runsOut } from './fleet';
import { silenceNeeds, whyNotSilence } from './silence';
import type { GameData, GameState, World } from './types';

export interface Need {
  id: string;
  urgent: boolean;
  /** a few words, for the card beside the map */
  title: string;
  /** the same words without the place, so that several towns with one trouble can share a line */
  about?: string;
  text: string;
  /** the screen where something can be done about it */
  where: 'company' | 'crew' | 'missions' | 'special' | 'world' | 'load' | 'research' | 'town' | 'towns' | 'sky' | 'unpack' | 'explore' | 'rival' | 'crisis' | 'market' | 'trade' | 'tours' | 'shop' | 'settlers' | 'silence';
  /** the world it is about, if that is not the first one */
  world?: string;
}

/** What comes first if two things wait. Anything urgent comes before all of these. */
const ORDER = ['money', 'dry', 'heavy', 'rails', 'radiation', 'sinking', 'short', 'crisis', 'special', 'window', 'crates', 'beds', 'mayorsPads', 'padsBusy', 'late', 'wanted', 'hire', 'race', 'contract', 'goal', 'weather', 'junction', 'melt', 'dive', 'jars', 'refuel', 'frost', 'sail', 'blip', 'cook', 'tanks', 'moulds', 'find', 'settlers', 'buyer', 'ore', 'research', 'pads', 'voyage', 'idle', 'silence', 'tired', 'dark', 'light', 'mood', 'old', 'emptyMine', 'project', 'newTown', 'trade', 'wish', 'waiting', 'tour', 'liner', 'model', 'part', 'freight', 'payout'];
const rank = (n: Need) => (n.urgent ? 0 : 100) + (ORDER.indexOf(n.id.split('/')[0]) + 1 || 50);

type Add = (id: string, urgent: boolean, where: Need['where'], title: string, text: string, world?: string) => void;

export function needsYou(data: GameData, s: GameState): Need[] {
  if (s.outcome) return [];
  const list: Need[] = [];
  const add: Add = (id, urgent, where, title, text, world) => {
    const place = world ? ` ${onOrIn(worldOf(data, world))}` : '';
    list.push({ id, urgent, where, title, text, ...(place && title.includes(place) ? { about: title.replace(place, '') } : {}), ...(world && world !== data.worlds[0].id ? { world } : {}) });
  };

  for (const world of data.worlds) {
    if (!isOpen(world)) continue;
    const c = s.colonies[world.id];
    const { levels } = data.settings.mood;
    const level = levels.indexOf(levelOf(data, c));
    if (c.people > 0 && level < 2) add(`mood/${world.id}`, level === 0, 'town', `People ${onOrIn(world)} are ${levels[level].name}`, `${levels[level].note}.`, world.id);
    const worn = c.people > 0 ? wornNow(data, c) : 0;
    if (worn >= data.settings.wear.asksAt) {
      const bad = worn >= data.settings.wear.badAt;
      add(`old/${world.id}`, bad, 'towns', `${bad ? 'Things are falling apart' : 'Old buildings'} ${onOrIn(world)}`, `The town is ${worn}% worn, so ${Math.round(100 * (1 - wornHarm(data, worn).workTimes))}% less work gets done and things break more often. Renovating it ${s.silence ? `takes ${renovationParts(data, c).tonnes} t of spare parts` : `costs $${renovationPrice(data, c)}M`}.`, world.id);
    }
    const used = s.mayors[world.id] ? 0 : standing(c).filter(m => isEmpty(veinAt(data, c, m))).length;
    if (c.people > 0 && used > 0) add(`emptyMine/${world.id}`, false, 'world', `${used === 1 ? 'A mine is' : `${used} mines are`} empty ${onOrIn(world)}`, 'The vein is used up. Tap the mine and move it to fresh ground.', world.id);
    // Those that came on a ship are unpacked by the mayor, if there is one.
    const packed = c.people > 0 ? crates(c).filter(m => !s.mayors[world.id] || m.outUntil > 0).length : 0;
    if (packed > 0) add(`crates/${world.id}`, false, 'unpack', `Crates to unpack ${onOrIn(world)}`, `${packed === 1 ? 'One building waits in its crate' : `${packed} buildings wait in their crates`}. Choose a square for ${packed === 1 ? 'it' : 'each'}.`, world.id);
    if (!s.silence && world.windows.everyMonths === 1) {
      const until = grounded(s);
      const lasts = until && c.people > 0 ? hungryMonths(data, s, world, until - s.month) : null;
      if (lasts !== null) add(`short/${world.id}`, true, 'world', `Air or food runs out ${onOrIn(world)}`, `No supply ship can come before ${monthName(data, until!)}. What is in store lasts ${lasts === 0 ? 'not even this month' : `${lasts} more ${lasts === 1 ? 'month' : 'months'}`}. Machines that make air and food help.`, world.id);
      else if (c.people > 0 && c.shortNow.length > 0) add(`short/${world.id}`, false, 'world', `Not enough ${goodOf(data, c.shortNow[0]).name.toLowerCase()} ${onOrIn(world)}`, 'Some machines stand still.', world.id);
      continue;
    }
    const flying = s.flights.filter(f => f.world === world.id);
    const passed = s.passed.some(p => p.world === world.id);
    const holding = s.hold?.world === world.id;
    const open = windowOpen(world, s.month);
    const next = nextWindow(world, s.month + 1);
    const free = freePads(s).length;
    /** ids of the first world stay as they are, so that the screens know them */
    const id = (what: string) => (world === data.worlds[0] ? what : `${what}/${world.id}`);
    const counts = matters(s, world);

    if (!s.silence && open && !holding && !world.of && !passed && !flying.some(f => f.launched === s.month)) {
      const canHold = whyNotHold(data, s, world.id) === null;
      const yards = world.independence ? 0 : withYards(data, s).reduce((n, w) => n + yardsOn(data, s, w.id).length, 0);
      add(id('window'), counts && !buysForTown(s, world.id), free + yards > 0 ? 'load' : 'missions', `The ${world.name} window is open`, `This month only. ${free === 0 ? (grounded(s) ? 'Nobody may launch from Earth, but ships from other worlds still can.' : 'Every launch pad is busy.') : `You have ${free} free ${free === 1 ? 'pad' : 'pads'}.`}${canHold ? ' You could also hold every ship back.' : ''}`, world.id);
    }
    if (!s.silence && c.people > 0) {
      const { runsOut } = forecast(data, s, world, { flights: flying });
      // Ships on the way have already been counted, so help means the next one that could still be sent.
      const help = nextPossibleLanding(world, s);
      const short = data.goods.filter(g => runsOut[g.id] !== null && runsOut[g.id]! <= help && !(s.towns.length > 0 && runsOut[g.id]! > s.month && sistersCanHelp(data, s, world.id, g.id))).sort((a, b) => runsOut[a.id]! - runsOut[b.id]!);
      if (short.length > 0) {
        const { id: good } = short[0];
        const now = runsOut[good]! <= s.month;
        const more = short.length > 1 ? ` ${short.length - 1} more will run short too.` : '';
        const when = now ? `${goodOf(data, good).name} ${onOrIn(world)} is running short now.` : `${goodOf(data, good).name} ${onOrIn(world)} should last until ${monthName(data, runsOut[good]!)}.`;
        add(id('short'), true, open && !holding && free > 0 ? 'load' : 'world', `${goodOf(data, good).name} ${now ? 'is short' : 'runs out'} ${onOrIn(world)}`, `${when} The next ship you could send lands in ${monthName(data, help)}.${more}`, world.id);
      }
    }
    if (world.of) continue;
    port(data, s, world.id, add);
    clouds(data, s, world, add);
    train(data, s, world, add);
    if (!s.silence) refuelling(data, s, world, add);
    under(data, s, world, add);
    shore(data, s, world, add);
    if (!s.silence && !open && !holding && !passed && counts && !buysForTown(s, world.id) && padsFreeBy(s, next) === 0) add(id('padsBusy'), !!world.independence && next - s.month <= 6, 'missions', `No free pad for ${world.name}`, `Every launch pad will be busy when the ${world.name} window opens in ${monthName(data, next)}, so no ship could leave.`);
    const shoppers = passed && !s.silence ? data.worlds.filter(w => bodyOf(w) === world.id && buysForTown(s, w.id) && s.colonies[w.id].people > 0).length : 0;
    if (shoppers > 0 && !open && !holding && next - s.month <= 6) {
      const ships = padsFreeBy(s, next) + withYards(data, s).filter(w => bodyOf(w) !== world.id).reduce((n, w) => n + yardsOn(data, s, w.id).length, 0);
      if (ships < shoppers) add('mayorsPads', true, 'missions', 'Too few ships for your mayors', `${shoppers} ${shoppers === 1 ? 'mayor wants a ship' : 'mayors want a ship each'} when the ${world.name} window opens in ${monthName(data, next)}, but ${ships === 0 ? 'no ship' : `only ${ships} ${ships === 1 ? 'ship' : 'ships'}`} could leave then. Your sales office can keep more pads free.`);
    }
    for (const e of s.events) if (eventOf(data, e.id).world === world.id && c.people > 0) add(`event/${e.id}`, false, 'world', `${eventOf(data, e.id).name} on ${world.name}`, `${eventOf(data, e.id).name} on ${world.name} until ${monthName(data, e.ends)}.`);
  }

  if (s.silence) {
    alone(data, s, add);
    ideas(data, s, add);
    darkDishes(data, s, add);
    return list.sort((a, b) => rank(a) - rank(b));
  }
  const coming = crisisAhead(s);
  if (coming) {
    const kind = crisisOf(data, coming.id);
    const ready = readiness(data, s);
    const left = coming.strikes - s.month;
    const can = measuresNow(data, s).filter(m => whyNotPrepare(data, s, m.id) === null).length;
    if (ready < 100 && can > 0) add('crisis', left <= 4 && ready < 50, 'crisis', `Get ready: ${kind.short.toLowerCase()}`, `${kind.name} comes in ${monthName(data, coming.strikes)}. You are ${ready}% ready, and there ${can === 1 ? 'is one more thing' : `are ${can} more things`} you could begin today.`);
  }

  const { eachMonth, nextPay, runsOut } = cashAhead(data, s);
  const offer = whyNotAsk(data, s) === null ? investorOffer(data, s) : 0;
  const ask = offer > 0 ? ` Investors would give you $${Math.round(offer)}M today.` : '';
  const limit = data.settings.company.bankruptAfterMonthsBelowZero;
  if (s.cash < 0) add('money', true, 'company', 'You are overdrawn', `You are overdrawn. After ${limit} months below zero in a row the company is bankrupt.${ask}`);
  else if (runsOut !== null) add('money', true, 'company', 'Your cash runs out', `Your cash runs out in ${monthName(data, runsOut)}.${eachMonth < 0 ? ` Bills take $${Math.round(-eachMonth)}M a month.` : ''}${nextPay ? ` The next rocket brings $${Math.round(nextPay.millions)}M in ${monthName(data, nextPay.month)}.` : ''}${ask}`);

  const payout = payoutOn(data, s);
  if (payout >= 1 && calendarMonth(data, s.month) >= 10) add('payout', false, 'company', `Use $${Math.round(payout)}M before January`, `In January investors take the cash you do not use. With what you have now, that is $${Math.round(payout)}M.`);

  if (s.special) {
    const { name, openMonths } = specialOf(data, s.special.id);
    const last = s.special.until === s.month;
    add('special', last, 'special', name, `${last ? 'This is the last month to say yes.' : `They wait until ${monthName(data, s.special.until)}.`}${openMonths > 1 && freePads(s).length === 0 && !grounded(s) ? ' Every launch pad is busy. The next free one is kept for this.' : ''}`);
  }
  const wanted = s.contractOffers.find(o => o.wanted !== undefined);
  if (wanted && s.contracts.length < data.contracts.most) {
    const { name, flights } = contractOf(data, wanted.kind);
    const last = wanted.wanted! <= s.month + 1;
    add('wanted', last, 'missions', `${data.rival.short} wants “${name}”`, `${last ? `This is the last month to sign it. Next month ${data.rival.short} does.` : `In ${monthName(data, wanted.wanted!)} ${data.rival.short} signs it, if you do not.`} It is ${flights} flights, and the customer then stays with them for years.`);
  }
  // Only when a small push would cost them a whole window, and there is money for it.
  const race = openRaces(data, s).find(r => !isFlying(data, s, r));
  const spare = race ? slack(data, s, race) : null;
  if (race && spare !== null && spare < data.rival.outbid.months && leaves(data, s, race) - s.month <= 12 && nextOutbid(data, s) <= s.month && s.cash > 3 * outbidPrice(data, s)) {
    add('race', false, 'rival', `${data.rival.short} could miss a window`, `If they lose ${spare + 1} more ${spare === 0 ? 'month' : 'months'}, they miss the ${worldOf(data, race.window!).name} window of ${monthName(data, leaves(data, s, race))}, and the race stays open for longer.`);
  }
  if (s.contracts.length > 0) {
    const plan = contractPlan(data, s);
    const late = s.contracts.filter(c => plan[c.id] === null || plan[c.id]! > c.until);
    if (late.length > 0) add('late', false, 'missions', `${contractOf(data, late[0].kind).name}: too slow`, `The last rocket must fly by ${monthName(data, late[0].until)}. As things are, it flies ${plan[late[0].id] === null ? 'far too late' : `in ${monthName(data, plan[late[0].id]!)}`}. More free pads would help.`);
  } else if (s.contractOffers.length > 0 && !wanted) add('contract', false, 'missions', 'Choose a long contract', 'The same customer for years, a bonus at the end, and something that helps you for ever.');

  const free = freePads(s);
  if (free.length > 0) add('pads', false, 'missions', free.length === 1 ? 'A launch pad is empty' : `${free.length} launch pads are empty`, `${free.length === 1 ? `Launch pad ${free[0].id} is` : `Launch pads ${free.slice(0, -1).map(p => p.id).join(', ')} and ${free[free.length - 1].id} are`} empty. Small jobs earn very little.`);
  if (s.suggested.length > 0) add('goal', false, 'company', 'Your investors have a wish', 'They suggest goals that bring money and confidence. You can promise one of them, or none.');
  if (s.applicants.length > 0) add('hire', false, 'crew', `${s.applicants.length} people want to work for you`, 'You can hire one of them.');
  ideas(data, s, add);

  if (metalWaits(data, s)) add('ore', false, 'market', 'Metal to sell', `On Earth wait ${tonnesInWords(data, Object.fromEntries(metals(data).map(m => [m.id, s.market.stock[m.id]])))}, and prices are good.`);
  if (whyNotBuyPart(data, s) === null && runsOut === null && s.cash - partPrice(data, s) > data.investors.buyOut.leaves) add('part', false, 'company', 'You could own more of your company', `Investors would sell you a part of it for $${partPrice(data, s)}M. Then they take less of your cash in January.`);

  // What could be begun, once the company can carry it.
  if (!s.projects.now) {
    const p = data.projects.find(x => !whyNotProject(data, s, x.id) && s.colonies[x.world].people >= x.people && s.cash > x.millionsEachMonth * x.months);
    if (p) add('project', false, 'world', `You could build ${p.name.replace(/^The /, 'the ')}`, p.note, p.world);
  }
  trading(data, s, add);
  guests(data, s, add);
  tiredPeople(data, s, add);
  darkDishes(data, s, add);
  moulds(data, s, add);
  if (silenceNeeds(data, s).every(n => n.ok) && whyNotSilence(data, s, true) === null) add('silence', false, 'silence', 'Could your worlds live alone?', `${data.silence.name}: five years without a word from Earth. You choose when it begins, and you see the odds first.`);
  const home = data.worlds[0];
  if (canHaveTowns(data, s, home.id) && townsOn(data, s, home.id).length < home.towns!.most && s.cash > 2 * priceOfTown(data, home.id) && s.colonies[home.id].land.some((_, i) => !whyNotHere(data, s, home.id, i))) {
    add('newTown', false, 'explore', `Room for a new town on ${home.name}`, `Your rovers have found a good place, and a town costs $${Math.round(priceOfTown(data, home.id))}M.`);
  }
  return list.sort((a, b) => rank(a) - rank(b));
}

function ideas(data: GameData, s: GameState, add: Add): void {
  const open = openIdeas(data, s);
  const finds = open.filter(t => t.great && whyNotResearch(data, s, t.id) === null);
  if (finds.length > 0 && !s.tech.plan.some(id => techOf(data, id).great)) add('find', false, 'research', 'You have answers for a great discovery', `Each one changes a rule of the game. Within reach: ${finds.map(t => t.name.toLowerCase()).join(', ')}.`);
  if (s.tech.plan.length === 0 && open.length > 0 && finds.length === 0) add('research', false, 'research', 'Your researchers need a goal', 'Their science is kept until you choose an idea.');
}

/** What matters while Earth is silent: who runs short although ships fly there, and ships that could do more. */
function alone(data: GameData, s: GameState, add: Add): void {
  const plan = fleetPlan(data, s);
  const { dry, idle } = plan;
  const { fuel: tanks } = data.silence.fleet;
  const { from } = tanks;
  const urgent = runsOut(plan);
  for (const x of urgent) {
    const world = worldOf(data, x.world);
    const gone = x.lasts! <= 0;
    const left = gone ? 'There is not enough of it left for this month' : `It lasts ${x.lasts} more ${x.lasts === 1 ? 'month' : 'months'}`;
    const ships = x.ships === 0 ? 'and no freighter flies there' : `even with the ${x.ships === 1 ? 'freighter that flies' : `${x.ships} freighters that fly`} there`;
    add(`short/${x.world}/${x.short}`, true, 'silence', `${goodOf(data, x.short!).name} ${gone ? 'is short' : 'runs out'} ${onOrIn(world)}`, `${left}, ${ships}. Somebody has to make more of it, or keep less for themselves.`, x.world);
  }
  if (dry > 0) add('dry', true, 'silence', `${dry} ${dry === 1 ? 'freighter has' : 'freighters have'} no fuel`, `The fleet fills its tanks ${from.filter(id => s.colonies[id].people > 0).map(id => onOrIn(worldOf(data, id))).join(', then ')}, and there is none left.`);
  else if (!s.fleet.auto && idle > 0 && urgent.length > 0) add('idle', false, 'silence', `${idle} ${idle === 1 ? 'freighter stands' : 'freighters stand'} still`, 'They could bring something to those who run short.');
}

/** What the whole company is working towards. */
export interface BigGoal {
  title: string;
  now: number;
  of: number;
}
const RESTED = 80;
/** great discoveries that are a goal of their own, before the company thinks of all of them */
const FINDS = 5;
export function bigGoal(data: GameData, s: GameState): BigGoal | null {
  const home = data.worlds.find(w => w.independence)!;
  if (!s.passed.some(p => p.world === home.id)) {
    const { people } = s.colonies[home.id];
    const { peopleToHold } = home.independence!;
    if (s.hold) return { title: `${home.name} lives alone until ${monthName(data, s.hold.ends)}`, now: s.month - s.hold.started, of: s.hold.ends - s.hold.started };
    return people < peopleToHold ? { title: `${peopleToHold} people on ${home.name}`, now: people, of: peopleToHold } : { title: 'The final test: hold every ship back', now: 0, of: 1 };
  }
  if (s.silence) return { title: `Earth is silent until ${monthName(data, s.silence.ends)}`, now: s.month - s.silence.started, of: s.silence.ends - s.silence.started };
  const empty = data.worlds.find(w => w.opens && !w.of && w.peopleLiveHere && isOpen(w) && s.colonies[w.id].people === 0);
  if (empty) return { title: `A first crew ${onWorld(empty)}`, now: 0, of: 1 };
  const trips = data.solarSystem.places.filter(p => p.trip);
  const seen = trips.filter(p => s.reached[p.id] !== undefined).length;
  if (seen < trips.length) return { title: 'Explorers reach every new world', now: seen, of: trips.length };
  const guests = data.worlds.some(w => w.floats && s.colonies[w.id].people > 0);
  if (guests && s.holidays.rested < RESTED) return { title: 'Holidays for everybody', now: Math.round(s.holidays.rested), of: RESTED };
  const { lit, all } = litTowns(data, s);
  if (data.worlds.some(w => w.rolls && s.colonies[w.id].people > 0) && lit < all) return { title: 'Light for every town', now: lit, of: all };
  const ice = data.worlds.find(w => w.sea && s.colonies[w.id].people > 0);
  const step = ice ? s.colonies[ice.id].sea!.step : 0;
  if (ice && step < ice.sea!.story.length) return { title: 'The secret of the dark sea', now: step, of: ice.sea!.story.length };
  const shops = mouldedTowns(data, s);
  if (pourer(data, s) && shops.done < shops.all) return { title: 'Plastics for every town', now: shops.done, of: shops.all };
  if (!s.silences.some(x => x.won) && silenceNeeds(data, s).every(n => n.ok)) return { title: 'Five years without Earth', now: 0, of: 1 };
  const found = Object.keys(s.science.found).length;
  const finds = discoveries(data, s).length;
  if (ice && found < Math.min(FINDS, finds)) return { title: `The first ${FINDS} great discoveries`, now: found, of: FINDS };
  if (marketOpen(data, s) && !ownsItself(data, s)) return { title: 'Buy back your own company', now: s.investors.bought, of: data.investors.buyOut.shares };
  const reach = tradeReach(data, s);
  if (s.trade.routes.length > 0 && reach.has < reach.all) return { title: 'Everybody has every ware', now: reach.has, of: reach.all };
  const { homes, coming } = s.newcomers;
  const groups = data.newcomers.groups.length;
  if (Object.keys(homes).length + coming.length > 0 && groupsAtHome(s) < groups) return { title: 'Every group of settlers is at home', now: groupsAtHome(s), of: groups };
  if (found < finds) return { title: 'Every great discovery', now: found, of: finds };
  const built = finished(data, s).length;
  return built < data.projects.length ? { title: 'Build every big project', now: built, of: data.projects.length } : null;
}

/** A town in the clouds that is too heavy, weather that is coming, and people who would like a holiday. */
function clouds(data: GameData, s: GameState, world: World, add: Add): void {
  const c = s.colonies[world.id];
  const { floats } = world;
  if (!floats || !c.floats || c.people === 0) return;
  const [weight, lift] = [weightOf(data, world, c), liftAt(data, s, world.id)];
  const packed = c.machines.some(m => m.spot === null && cargoOf(data, m.cargo).lifts);
  if (weight > lift) add('heavy', true, 'world', `${world.name} is too heavy`, `The town weighs ${weight} t, and its balloons carry ${lift} t. Every month it sinks a little deeper. ${packed ? 'There are balloons in your crates: hang them up.' : 'Send balloons, mend them, or take something down.'}`, world.id);
  const sky = skyOf(data, s, world.id);
  if (!sky) return;
  const { kind, starts } = sky;
  const touched = (l: number) => l >= kind.from && l <= kind.to;
  const when = starts > s.month ? monthName(data, starts) : 'now';
  if (kind.good && !touched(c.floats.goal) && floats.levels.some((_, l) => touched(l) && weight <= liftAt(data, s, world.id, l))) add(`weather/${kind.id}`, false, 'world', `${kind.name}: ${when}`, kind.note, world.id);
  if (!kind.good && !c.floats.captain && touched(c.floats.goal) && floats.levels.some((_, l) => !touched(l))) add(`weather/${kind.id}`, false, 'world', `${kind.name}: ${when}`, `${kind.note} Your captain may not leave the height you chose.`, world.id);
}

/** A train that runs out of rails, and a junction where somebody has to choose. */
function train(data: GameData, s: GameState, world: World, add: Add): void {
  const c = s.colonies[world.id];
  const { rolls } = world;
  const r = c.rails;
  if (!rolls || !r || c.people === 0) return;
  const last = railsLast(data, s, world.id);
  const metal = midSentence(data, data.materials.find(m => m.id === rolls.of)!.name);
  const help = 'More drills in the outer rows, a way that needs fewer rails, or a smaller lead would help.';
  if (r.lead === 0) add(`rails/${world.id}`, true, 'world', `The sun has caught the train on ${world.name}`, `Things break all the time. Two sections of rails a month would bring it back in front. ${last !== null && last < 6 ? help : ''}`, world.id);
  else if (last !== null && last <= 4) add(`rails/${world.id}`, true, 'world', `${last < 1 ? 'No more rails' : `Rails for ${last} ${last === 1 ? 'month' : 'months'}`} on ${world.name}`, `The rails take more ${metal} than the drills dig, and then the sun comes closer every month. ${help}`, world.id);
  if (r.next.length > 0 && r.pick === null && !picksAlone(s, world.id)) add(`junction/${world.id}`, r.way.left <= 1, 'world', `A junction on ${world.name}`, `The rails split in ${r.way.left} ${r.way.left === 1 ? 'month' : 'months'}. Without an answer the crew chooses the way.`, world.id);
}

/** Ships to far worlds fill their tanks on the way, so there has to be enough in time. */
function refuelling(data: GameData, s: GameState, world: World, add: Add): void {
  const { refuels } = world;
  const next = nextWindow(world, s.month);
  if (!refuels || refuelsFor(s, world) >= 1 || next - s.month > 4) return;
  const fuel = midSentence(data, data.materials.find(m => m.id === refuels.of)!.name);
  add(`refuel/${world.id}`, false, 'world', `No ${fuel} for a ship to ${world.name}`, `Every ship fills its tanks at ${worldOf(data, refuels.world).name}, with ${refuels.tonnes} t. There are ${Math.floor(s.colonies[refuels.world].materials[refuels.of])} t now, and the next window opens in ${monthName(data, next)}.`, refuels.world);
}

/** A town on frozen ground beside a lake: what freezes or sinks, boats without an order, and tanks that nobody empties. */
function shore(data: GameData, s: GameState, world: World, add: Add): void {
  const c = s.colonies[world.id];
  if (!c.heat || c.people === 0) return;
  const mayor = !!s.mayors[world.id];
  const rules = rulesFor(data, s, world.id);
  const heat = heatOf(rules, c)!;
  const now = warmthNow(data, s, world.id);
  const names = (list: typeof now) => [...new Set(list.map(x => midSentence(data, cargoOf(data, x.machine.cargo).name)))].join(', ');
  const sinking = now.filter(x => x.feels === 'melts');
  const soonest = Math.min(...sinking.map(x => heat.sinksIn - x.sunk));
  if (sinking.length > 0 && (!mayor || soonest <= 2)) add(`sinking/${world.id}`, soonest <= 3, 'world', `${sinking.length === 1 ? 'A building sinks' : `${sinking.length} buildings sink`} ${onOrIn(world)}`, `The ground melts under it: ${names(sinking)}. In ${soonest} ${soonest === 1 ? 'month' : 'months'} the first is gone for ever. Move it, or put something cold beside it.`, world.id);
  const frozen = now.filter(x => x.feels === 'frozen' && !x.machine.repair && x.machine.outUntil <= s.month && x.machine.wish !== 'rest');
  const vital = frozen.some(x => cargoOf(data, x.machine.cargo).beds || Object.keys(cargoOf(data, x.machine.cargo).makes ?? {}).length > 0);
  if (frozen.length > 0 && !mayor) add(`frost/${world.id}`, vital, 'world', `${frozen.length === 1 ? 'A building is' : `${frozen.length} buildings are`} frozen ${onOrIn(world)}`, `Too cold: ${names(frozen)}. Put something warm beside it, or move it to something warm.`, world.id);
  const { lake } = c;
  const has = worldOf(rules, world.id).lake;
  if (!lake || !has) return;
  const boats = boatsAt(rules, c, s.month);
  const alone = sailsAlone(s, world.id);
  const idle = alone ? [] : boats.filter(b => b.home > 0 && !lake.orders[b.machine.id]);
  if (idle.length > 0) add(`sail/${world.id}`, false, 'world', idle.length === 1 ? 'A boat has nothing to do' : `${idle.length} boats have nothing to do`, `Say where it should sail on the lake ${onOrIn(world)}. It goes there again and again.`, world.id);
  if (lake.blip && !alone && boats.length > 0 && !lake.trips.some(t => t.to === lake.blip!.spot) && !Object.values(lake.orders).some(o => o.to === lake.blip!.spot)) add(`blip/${world.id}`, false, 'world', blipOf(has, lake.blip.find).name, `${blipOf(has, lake.blip.find).note} A boat could have a look until ${monthName(data, lake.blip.ends - 1)}.`, world.id);
  const { feeds, fills } = data.tankers;
  const maker = data.cargo.find(k => k.digs?.[feeds] && k.usesUp);
  const raw = Object.keys(maker?.usesUp ?? {})[0];
  const nameOf = (id: string) => midSentence(data, data.materials.find(m => m.id === id)!.name);
  // The button leads to the loading screen only while a ship could really leave. In every other month the text says when.
  const leaves = windowOpen(world, s.month) && freePads(s).length > 0;
  const order = leaves ? 'load' : 'world';
  const when = leaves ? '' : ` The next window opens in ${monthName(data, nextWindow(world, s.month + 1))}.`;
  if (maker && raw && c.materials[raw] >= has.holds && !c.machines.some(m => m.cargo === maker.id)) add(`cook/${world.id}`, false, order, `${Math.floor(c.materials[raw])} t of ${nameOf(raw)}, and nobody to cook it`, `A ${midSentence(data, maker.name)} ${onOrIn(world)} would make ${nameOf(feeds)} of it.${when}`, world.id);
  const pours = data.cargo.find(k => k.pours)!;
  const full = [feeds, fills].filter(id => c.materials[id] >= 0.9 * data.materials.find(m => m.id === id)!.most);
  const wanted = tankerPlan(data, s);
  // Full tanks only matter while somebody is still waiting for something.
  if (full.length > 0 && wanted.stops.some(x => full.includes(x.of) && x.gets < x.wants - 1)) add(`tanks/${world.id}`, false, order, `The tanks ${onOrIn(world)} are full`, `There is more ${full.map(nameOf).join(' and ')} than the tankers can take, and somebody is waiting for it. Another ${midSentence(data, pours.name)} would help.${when}`, world.id);
}

/** Towns that still wait for spare parts from Earth, while there are plastics for them. */
function moulds(data: GameData, s: GameState, add: Add): void {
  const shop = data.cargo.find(k => k.moulds);
  if (!shop || !tankersOpen(data, s) || !pourer(data, s) || sparePlastics(data, s) < (shop.burns?.[data.tankers.feeds] ?? 0)) return;
  const town = data.worlds.filter(w => s.colonies[w.id].people > 0 && !buysForTown(s, w.id) && goesTo(shop, w) && !s.colonies[w.id].machines.some(m => m.cargo === shop.id) && !s.flights.some(f => f.world === w.id && f.ships.some(x => x.load[shop.id]))).sort((a, b) => s.colonies[b.id].people - s.colonies[a.id].people)[0];
  if (town) add(`moulds/${town.id}`, false, 'world', `Plastics for ${town.name}`, `There is enough for another ${midSentence(data, shop.name)}. With one ${onOrIn(town)}, no spare part has to come from Earth any more.${bestSpot(data, town, s.colonies[town.id], shop.id) === null ? ' No square is free there, so something else has to make room.' : ''}`, town.id);
}

/** A town in the ice: radiation, drills and submarines without anything to do, and jars that nobody studies. */
function under(data: GameData, s: GameState, world: World, add: Add): void {
  const c = s.colonies[world.id];
  const { ice, sea } = world;
  if (!ice || !c.ice || c.people === 0) return;
  const { ill, queue, storm } = c.ice;
  const now = doseNow(data, s, world.id);
  const worst = storm && !s.mayors[world.id] ? doseNow(data, s, world.id, true) : now;
  const help = 'Move homes and workplaces deeper, or put a wall of water beside them.';
  if (worst.dyingPercent > 0) add(`radiation/${world.id}`, true, 'world', `Deadly radiation ${onOrIn(world)}`, `${now.dyingPercent > 0 ? 'People will die of it.' : `When the storm comes in ${monthName(data, storm!.starts)}, people will die of it if it lasts.`} ${help}`, world.id);
  else if (ill > 0 && !s.mayors[world.id]) add(`radiation/${world.id}`, ill * 4 > c.people, 'world', `${ill} ill ${onOrIn(world)}`, `Radiation makes them ill, and they cannot work. ${help}`, world.id);
  const drills = standing(c).some(m => cargoOf(data, m.cargo).melts && !m.repair);
  if (!digsAlone(s, world.id) && queue.length === 0) {
    const rooms = freeRooms(data, world, c).length;
    add(`melt/${world.id}`, rooms === 0, 'world', drills ? `The drills ${onOrIn(world)} wait` : `No drill ${onOrIn(world)}`, drills ? `Tap the ice beside an open room to say what they should melt. ${rooms === 0 ? 'No room is free.' : `${rooms} ${rooms === 1 ? 'room is' : 'rooms are'} free.`}` : 'Without a drill there will be no new rooms.', world.id);
  }
  if (!sea || !c.sea) return;
  const home = divesAlone(s, world.id) ? [] : docksAt(data, c, s.month).filter(d => d.home > 0 && diveSpots(world, c, d.machine).length > 0);
  if (home.length > 0) add(`dive/${world.id}`, false, 'world', home.length === 1 ? 'A submarine is waiting' : `${home.length} submarines are waiting`, `Tap a dark place in the sea under ${world.name}, and it will go there.`, world.id);
  const jars = Math.floor(c.materials[sea.of]);
  if (jars > 0 && !standing(c).some(m => cargoOf(data, m.cargo).studies)) {
    const lab = data.cargo.find(k => k.studies)!;
    add(`jars/${world.id}`, false, 'world', `${jars} ${jars === 1 ? 'jar' : 'jars'} of sea water, and nobody to study ${jars === 1 ? 'it' : 'them'}`, `A ${midSentence(data, lab.name)} ${onOrIn(world)} would turn every jar into ${sea.answersEach} answers.`, world.id);
  }
}

/** Power dishes without light, and light without a dish. */
function darkDishes(data: GameData, s: GameState, add: Add): void {
  if (!beamsOpen(data, s)) return;
  const { towns, sent } = beamPlan(data, s);
  const lacks = towns.reduce((n, t) => n + t.could - t.gets, 0);
  const from = data.worlds.find(w => s.colonies[w.id].people > 0 && s.colonies[w.id].machines.some(m => cargoOf(data, m.cargo).beams));
  const where = data.worlds.find(w => w.rolls)!;
  if (lacks > 1) {
    add('dark', false, 'world', 'Power dishes in the dark', `${Math.round(lacks)} kW more could be caught than ${sent === 0 ? 'arrive' : `the ${sent} kW that arrive`}. More sun cannons ${onWorld(where)} would help, and the mirrors to feed them.`, where.id);
    return;
  }
  const dish = data.cargo.find(k => k.catches)!;
  const { lit, all } = litTowns(data, s);
  if (from && lit < all && spareLight(data, s) >= dish.catches!) {
    const town = data.worlds.filter(w => s.colonies[w.id].people > 0 && s.colonies[w.id].beams === 0 && goesTo(dish, w)).sort((a, b) => s.colonies[b.id].people - s.colonies[a.id].people)[0];
    add('light', false, 'world', 'Light that nobody catches', `${where.name} sends more light than your towns catch. A ${midSentence(data, dish.name)} ${onOrIn(town)} would turn it into ${dish.catches} kW.`, town.id);
  }
}

/** People who have not had a holiday for years. */
function tiredPeople(data: GameData, s: GameState, add: Add): void {
  const places = data.worlds.filter(w => w.floats);
  const home = places.find(w => s.colonies[w.id].people > 0);
  const tired = tiredNow(data, s);
  if (places.length === 0 || tired < 2 || s.holidays.rested >= 30) return;
  const so = `Nobody far from Earth has had a holiday in years, and it costs every town ${tired} points of mood.`;
  if (!home) {
    const open = places.find(isOpen);
    add('tired', false, open ? 'world' : 'sky', 'People need a holiday', `${so} ${open ? `Hotels ${onWorld(open)} would change that.` : `Hotels ${onWorld(places[0])} would change that, but an explorer has to go there first.`}`, open?.id);
    return;
  }
  const plan = holidayPlan(data, s);
  if (plan.rested >= 50) return;
  const more = Math.ceil(plan.wanted * 0.7) <= plan.beds;
  add('tired', false, 'world', 'People need a holiday', `${so} ${more ? 'Give more of the hotel beds to your own people.' : `There are ${plan.beds} beds ${onWorld(home)}, and ${plan.wanted} would be enough for everybody.`}`, home.id);
}

/** Trade: two places without any route, a route that is too small for what people want, and a wish. */
function trading(data: GameData, s: GameState, add: Add): void {
  if (!tradeOpen(data, s)) return;
  const places = tradePlaces(data, s);
  const { wish, routes } = s.trade;
  if (wish && places.some(p => p.id === wish.place)) {
    const place = worldOf(data, wish.place);
    const ware = wareOf(data, wish.ware).name;
    // Nothing is left to do if it will arrive anyway.
    const coming = routes.some(r => r.next) && tradePlan(data, s, routes.map(r => ({ ...r, level: r.next?.level ?? r.level }))).has[wish.place].includes(wish.ware);
    if (!coming) add('wish', false, 'trade', `A wish ${onOrIn(place)}`, `People ${onOrIn(place)} would love some ${midSentence(data, ware)}. If it arrives before ${monthName(data, wish.until)}, they pay $${data.trade.wishes.prize.cash}M.`);
  }
  // Only once the company could pay for it twice.
  const could = (from: string, to: string) => s.cash > 2 * routePrice(data, s, from, to) && whyNotRoute(data, s, { from, to }) === null && routeGives(data, s, from, to).millions > 0;
  if (routes.length === 0) {
    const pair = places.flatMap((a, i) => places.slice(i + 1).map(b => [a, b])).find(([a, b]) => a.ware !== b.ware && could(a.id, b.id));
    if (pair) add('trade', false, 'trade', 'Your towns could trade', `${townName(pair[0]).replace(/^the /, 'The ')} makes ${midSentence(data, wareOf(data, pair[0].ware!).name)}, and people ${onOrIn(pair[1])} would buy it. A trade route joins them.`);
    return;
  }
  const { used, room } = tradePlan(data, s);
  const full = routes.find(r => r.level > 0 && !r.next && used[r.id] >= room[r.id] - 0.05 && could(...r.ends));
  if (full) add(`trade/${full.id}`, false, 'trade', 'A trade route is full', `${routeName(data, full.ends)} carries all it can, and people would buy more.`);
}

/** Settlers who ask or wait, tours that bore people, and a shop that could sell something. */
function guests(data: GameData, s: GameState, add: Add): void {
  const { asking, coming, homes } = s.newcomers;
  if (asking && newcomersOpen(data, s)) {
    const g = groupOf(data, asking.id);
    add('settlers', false, 'settlers', `${does(g, 'wants', 'want')} to come`, `${g.people} people would like to live on ${worldOf(data, data.newcomers.to).name}. They wait for an answer until ${monthName(data, asking.until)}.`);
  }
  // Everybody needs a bed on the day they land.
  for (const x of coming) {
    const g = groupOf(data, x.id);
    if (wantsIn(data, s, g, x.town)[0].ok) continue;
    const shops = buysForTown(s, x.town);
    if (shops && (x.lands === null || x.lands - s.month > 2)) continue;
    add(`beds/${x.id}`, x.lands !== null, 'settlers', `No beds for ${g.name.replace(/^The /, 'the ').replace(/^A /, 'a ')}`, `${g.people} people ${x.lands === null ? `leave Earth in ${monthName(data, leavesIn(data, s))}` : `land in ${monthName(data, x.lands)}`}, and ${townName(worldOf(data, x.town)).replace(/^the /, 'The ')} has too few beds for them. Whoever has no bed cannot work.`);
  }
  const waits = Object.entries(homes).filter(([, h]) => h.happy === null && s.colonies[h.town].people > 0);
  if (waits.length > 0) {
    const [id, h] = waits[0];
    const g = groupOf(data, id);
    const missing = wantsIn(data, s, g, h.town).filter(w => !w.ok).map(w => w.words[0].toLowerCase() + w.words.slice(1));
    if (missing.length > 0) add(`waiting/${id}`, false, 'settlers', waits.length === 1 ? `${does(g, 'still waits', 'still wait')}` : `${waits.length} groups of settlers still wait`, `${does(g, 'misses', 'miss')} this in ${townName(worldOf(data, h.town))}: ${missing.join(', ')}.`);
  }
  const { buyer, model } = s.sales;
  if (buyer) add('buyer', false, 'shop', 'Somebody wants an idea', `${data.sales.ideas.buyers[buyer.who].name} would pay $${buyer.millions}M. They wait until ${monthName(data, buyer.until)}.`);
  const quiet = !grounded(s) && !(s.crisis && s.crisis.ends !== null);
  if (toursOpen(data, s) && quiet) {
    const bored = s.tours.liners.find(l => l.ready <= s.month && tourPlan(data, s, l.stops, l.cabin).net <= 0);
    if (bored) add('tour', false, 'tours', `${bored.name} flies half empty`, 'It costs more than it brings. Another tour or other cabins would help.');
    else if (s.tours.liners.length === 0 && s.cash > 2 * linerPrice(tourRules(data, s), s)) {
      const stops = tourPlaces(data, s).slice(0, data.tours.mostStops).map(w => w.id);
      if (data.tours.cabins.some(c => tourPlan(data, s, stops, c.id).net > data.tours.liner.runs)) add('liner', false, 'tours', 'People on Earth want to travel', 'A passenger liner could show them your worlds. You choose where it stops.');
    }
  }
  if (salesOpen(data, s) && !model && quiet && s.cash > 5 * data.sales.models.showMillions) {
    if (s.designs.some(d => data.sales.models.prices.some(p => modelPlan(data, s, { build: d.build, price: p.id }).orders > 0.06))) add('model', false, 'shop', 'Others would buy your rockets', 'Put one of your drawings into the shop window.');
  }
}

/** What a port waits for: food that its partner cannot spare, docks without fuel, and explorers that could leave. */
function port(data: GameData, s: GameState, worldId: string, add: Add): void {
  const world = worldOf(data, worldId);
  const c = s.colonies[worldId];
  const partner = world.supplyLine?.partner;
  // A partner that came with a trade route is only a help, and nobody has to hear when it has nothing to spare.
  if (c.people === 0 || !partner || world.supplyLine?.routePartner) return;
  for (const [id, share] of Object.entries(c.freight ?? {})) {
    const good = goodOf(data, id);
    // Only for goods that could come from there completely.
    if (share < 0.5 && good.localAtMostPercent >= 100 && partner.priceMillions[id] !== undefined) add(`freight/${worldId}`, false, 'world', `Dear ${good.name.toLowerCase()} for ${world.name}`, `${worldOf(data, partner.world).name} has no ${good.name.toLowerCase()} to spare for ${world.name}, so it comes from Earth and costs far more.`, worldId);
  }
  if (explorersOn(data, s, worldId).length === 0 || docksOn(data, s, worldId).free === 0) return;
  const ready = data.solarSystem.places.find(p => p.trip && s.reached[p.id] === undefined && !outbound(s).some(v => v.to === p.id) && data.solarSystem.ways.some(w => !whyNotVoyage(data, s, { world: worldId, to: p.id, way: w.id })));
  if (ready) add('voyage', false, 'sky', 'An explorer is ready to leave', `An explorer ship on ${world.name} is ready to leave for a new world.`, worldId);
}
