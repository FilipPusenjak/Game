// Everything a player can decide. The screens, the bots, the tests and the
// replays all come through here, so nobody can do anything the others cannot.
import { launch, whyNotLaunch } from './flights';
import { explore, whyNotExplore } from './exploring';
import { giveOrder, nextHour, whyNotOrder } from './alarms';
import { monthName, nextWindow } from './calendar';
import { goodOf, missionOf, worldOf } from './data';
import { choose, whyNotChoose } from './choices';
import { setHeight, whyNotHeight } from './floats';
import { setIceRules, setMelt, whyNotIceRules, whyNotMelt } from './ice';
import { setDrive, setWay, whyNotDrive, whyNotWay } from './rails';
import { setCaptains, setSail, whyNotCaptains, whyNotSail } from './lake';
import { dive, setDivers, whyNotDive, whyNotDivers } from './sea';
import { setShift, whyNotShift } from './shifts';
import { takeGoal, whyNotGoal } from './goals';
import { whyNotShare } from './holidays';
import { assign, hire, whyNotAssign, whyNotHire } from './crew';
import { beginMeasure } from './crises';
import { lead, whyNotLead, whyNotPrepare } from './crisis';
import { copyGame } from './game';
import { settle, whyNotPlace } from './map';
import { setTownRule, whyNotTownRule } from './mood';
import { handOver, playerRules, setMayor, whyNotMayor } from './mayors';
import { endContract, flyContracts, sendNext, signContract, whyNotContract, whyNotNext, whyNotRocket } from './contracts';
import { fly, officeSigns, whyNotFly } from './missions';
import { nextOutbid, outbid, outbidPrice, rivalIsHere, unfinished } from './rival';
import { designOf, whyNotDesign } from './rockets';
import { buildSatellite, whyNotSatellite } from './satellites';
import { outlookAfter } from './supplies';
import { calmRules } from './rules';
import { askInvestors, buyPart, changeConfidence, whyNotAsk, whyNotBuyPart } from './investors';
import { sellMetal, whyNotRule, whyNotSell } from './market';
import { whyNotStaff } from './colony';
import { startHold, whyNotHold } from './hold';
import { buyFreighter, ferry, setFleet, silenceOpens, whyNotFerry, whyNotFleet, whyNotFreighter } from './fleet';
import { callEarth, fillUp, startSilence, whyNotFill, whyNotSilence, whyNotSilent } from './silence';
import { moveMoney, spend } from './money';
import { makeBuilding, whyNotMake } from './outposts';
import { startProject, whyNotProject } from './projects';
import { startResearch, whyNotResearch } from './science';
import { startSpecial, whyNotSpecial } from './specials';
import { closeRoute, openRoute, whyNotClose, whyNotRoute } from './trade';
import { welcome, whyNotWelcome } from './newcomers';
import { answerBuyer, showModel, whyNotIdea, whyNotModel } from './sales';
import { orderLiner, sellLiner, setTour, whyNotLiner, whyNotSellLiner, whyNotTour } from './tours';
import { convoy, found, setTownJob, whyNotConvoy, whyNotFound, whyNotTownJob, withTowns } from './towns';
import { sendVoyage, whyNotVoyage } from './voyages';
import { renovate, whyNotRenovate } from './wear';
import type { Action, GameData, GameState, ShipPlan } from './types';

/** Says in plain English why a decision is not allowed, or null if it is fine. */
export function whyNot(files: GameData, s: GameState, a: Action): string | null {
  const data = withTowns(files, s);
  if (s.outcome) return 'The game is over.';
  const urgent = a.do === 'order' || a.do === 'nextHour' || a.do === 'handOver';
  if (s.alarm && !urgent) return 'There is an emergency. Deal with it first.';
  if (!s.alarm && urgent) return 'There is no emergency.';
  if (s.silence) {
    const no = whyNotSilent(a);
    if (no) return no;
  }
  const cannotPay = (price: number) => (s.cash < price ? `You need $${price}M and have $${Math.floor(Math.max(0, s.cash))}M.` : null);
  switch (a.do) {
    case 'fly':
      return whyNotFly(data, s, a.offer, a.design);
    case 'callOff': {
      const pad = s.pads.find(p => p.id === a.pad);
      if (pad?.job?.kind !== 'mission') return 'There is no customer on that pad.';
      return cannotPay(pad.job.paid);
    }
    case 'contract':
      return whyNotContract(data, s, a.offer, a.design);
    case 'contractRocket':
      return whyNotRocket(data, s, a.contract, a.design);
    case 'contractFly':
      return whyNotNext(data, s, a.contract);
    case 'contractEnd':
      return s.contracts.some(c => c.id === a.contract) ? null : 'You have no such contract.';
    case 'special':
      return whyNotSpecial(data, s, a.way, a.design, a.who);
    case 'office':
      return a.keep && [a.keep.now, a.keep.window].some(n => !Number.isInteger(n) || n < 0 || n > data.settings.pads.most) ? 'That is not a number of launch pads.' : null;
    case 'choose':
      return whyNotChoose(data, s, a.option);
    case 'goal':
      return whyNotGoal(s, a.goal);
    case 'hire':
      return whyNotHire(s, a.person);
    case 'assign':
      return whyNotAssign(data, s, a.person, a.job);
    case 'buildPad':
      if (s.pads.length >= data.settings.pads.most) return `You already have the most pads allowed (${data.settings.pads.most}).`;
      return cannotPay(data.settings.pads.priceMillions);
    case 'satellite':
      return whyNotSatellite(data, s, a.build, a.design);
    case 'launch':
      return whyNotLaunch(data, s, a.world, a.ships);
    case 'place':
      return s.colonies[a.world] ? whyNotPlace(data, worldOf(data, a.world), s.colonies[a.world], a.machine, a.spot) : 'There is no such place.';
    case 'pack': {
      const c = s.colonies[a.world];
      const m = c?.machines.find(x => x.id === a.machine);
      if (!m || m.spot === null) return 'That building is not standing.';
      if (m.repair) return 'Mend it first.';
      return null;
    }
    case 'project':
      return whyNotProject(data, s, a.project);
    case 'make':
      return whyNotMake(data, s, a.world, a.cargo);
    case 'design':
      return whyNotDesign(data, s, a);
    case 'research':
      return whyNotResearch(data, s, a.tech, a.through, a.then);
    case 'order':
      return whyNotOrder(data, s, a.spot, a.order);
    case 'nextHour':
    case 'handOver':
    case 'roam':
      return null;
    case 'explore':
      return whyNotExplore(data, s, a.world, a.machine, a.spot);
    case 'staff':
      return whyNotStaff(data, s.colonies[a.world], a.machine, a.wish);
    case 'townRule':
      return whyNotTownRule(data, s, a.world, a.rule, a.option);
    case 'height':
      return whyNotHeight(data, s, a);
    case 'holidays':
      return whyNotShare(data, s, a.own);
    case 'train':
      return whyNotDrive(data, s, a);
    case 'way':
      return whyNotWay(data, s, a);
    case 'shift':
      return whyNotShift(data, s, a);
    case 'melt':
      return whyNotMelt(data, s, a);
    case 'iceRules':
      return whyNotIceRules(data, s, a.world);
    case 'dive':
      return whyNotDive(data, s, a);
    case 'divers':
      return whyNotDivers(data, s, a.world);
    case 'sail':
      return whyNotSail(data, s, a);
    case 'captains':
      return whyNotCaptains(data, s, a.world);
    case 'tankers':
      return data.tankers.first.some(f => f.id === a.first) ? whyNotCaptains(data, s, a.world) : 'The tankers cannot do that.';
    case 'found':
      return whyNotFound(data, s, a);
    case 'townJob':
      return whyNotTownJob(data, s, a.world, a.job);
    case 'renovate':
      return whyNotRenovate(data, s, a.world);
    case 'mayor':
      return whyNotMayor(data, s, a);
    case 'convoy':
      return whyNotConvoy(data, s, a.from, a.to, a.load);
    case 'voyage':
      return whyNotVoyage(data, s, a);
    case 'hold':
      return whyNotHold(data, s, a.world);
    case 'silence':
      return whyNotSilence(data, s, a.on);
    case 'freighter':
      return whyNotFreighter(data, s, a.yard);
    case 'fleet':
      return whyNotFleet(data, s, a);
    case 'getReady':
      return !silenceOpens(data, s) ? 'Nobody needs that yet.' : null;
    case 'ferry':
      return whyNotFerry(data, s, a.to, a.load);
    case 'fillUp':
      return whyNotFill(data, s);
    case 'outbid':
      if (!rivalIsHere(data, s) || unfinished(data, s).length === 0) return `${data.rival.short} needs nothing now.`;
      if (nextOutbid(data, s) > s.month) return `Once a year is enough. Again in ${monthName(data, nextOutbid(data, s))}.`;
      return cannotPay(outbidPrice(data, s));
    case 'prepare':
      return whyNotPrepare(data, s, a.measure);
    case 'lead':
      return whyNotLead(data, s, a.person);
    case 'askInvestors':
      return whyNotAsk(data, s);
    case 'buyPart':
      return whyNotBuyPart(data, s);
    case 'sell':
      return whyNotSell(data, s, a.ore, a.tonnes);
    case 'sellRule':
      return whyNotRule(data, s, a.ore, a.rule);
    case 'route':
      return whyNotRoute(data, s, a);
    case 'closeRoute':
      return whyNotClose(s, a.route);
    case 'liner':
      return whyNotLiner(data, s, a);
    case 'tour':
      return whyNotTour(data, s, a);
    case 'sellLiner':
      return whyNotSellLiner(s, a.liner);
    case 'welcome':
      return whyNotWelcome(data, s, a.town);
    case 'model':
      return whyNotModel(data, s, a);
    case 'buyer':
      return whyNotIdea(s, a.answer);
    default:
      return 'There is no such decision.';
  }
}

/** Carries out a decision on a copy of the game and returns the copy. */
export function apply(data: GameData, before: GameState, a: Action): GameState {
  const problem = whyNot(data, before, a);
  if (problem) throw new Error(problem);
  const s = copyGame(before);
  carryOut(data, s, a);
  return s;
}

/** The same decision made directly on a game that is only a trial. True if it was allowed. */
export function tryTo(data: GameData, s: GameState, a: Action): boolean {
  if (whyNot(data, s, a)) return false;
  carryOut(data, s, a);
  return true;
}

function carryOut(files: GameData, s: GameState, a: Action): void {
  const data = withTowns(files, s);
  switch (a.do) {
    case 'fly':
      fly(data, s, a.offer, a.design);
      break;
    case 'callOff': {
      // The customer gets back what they paid, and the rocket that was being built is wasted.
      const pad = s.pads.find(p => p.id === a.pad)!;
      if (pad.job?.kind !== 'mission') break;
      moveMoney(s, `Paid back: ${missionOf(data, pad.job.mission).name}`, -pad.job.paid, 'cost');
      changeConfidence(s, -data.investors.bad.brokenMission, 'You let a customer down');
      pad.job = null;
      break;
    }
    case 'contract':
      signContract(data, s, a.offer, a.design);
      if (s.office) flyContracts(data, s);
      break;
    case 'contractRocket':
      s.contracts.find(c => c.id === a.contract)!.design = a.design;
      if (s.office) flyContracts(data, s);
      break;
    case 'contractFly':
      sendNext(data, s, a.contract);
      break;
    case 'contractEnd':
      endContract(data, s, a.contract);
      break;
    case 'special':
      startSpecial(data, s, a.way, a.design, a.who);
      break;
    case 'office':
      s.office = a.keep;
      if (s.office) flyContracts(data, s);
      officeSigns(data, s);
      break;
    case 'choose':
      choose(data, s, a.option);
      break;
    case 'goal':
      takeGoal(s, a.goal);
      break;
    case 'hire':
      hire(data, s, a.person);
      break;
    case 'assign':
      // Whoever gets a job does not lead the preparations any more.
      if (s.crisis?.leader?.person === a.person) s.crisis = { ...s.crisis, leader: null };
      assign(s, a.person, a.job);
      break;
    case 'buildPad':
      spend(s, 'New launch pads', data.settings.pads.priceMillions, 'investment');
      s.pads.push({ id: s.pads.length + 1, readyMonth: s.month + data.settings.pads.buildMonths, job: null });
      break;
    case 'satellite':
      buildSatellite(data, s, a.build, a.design);
      break;
    case 'launch':
      if (!s.quiet) noteWarning(data, s, a.world, a.ships);
      launch(data, s, a.world, a.ships);
      break;
    case 'place': {
      const world = worldOf(data, a.world);
      const c = s.colonies[a.world];
      const m = c.machines.find(x => x.id === a.machine)!;
      const moved = m.spot !== null;
      m.spot = a.spot;
      if (moved) m.outUntil = Math.max(m.outUntil, s.month + data.settings.moving.monthsOut);
      settle(data, world, c);
      break;
    }
    case 'pack': {
      const c = s.colonies[a.world];
      const m = c.machines.find(x => x.id === a.machine)!;
      m.spot = null;
      m.outUntil = Math.max(m.outUntil, s.month + data.settings.moving.monthsOut);
      settle(data, worldOf(data, a.world), c);
      break;
    }
    case 'project':
      startProject(s, a.project);
      break;
    case 'make':
      makeBuilding(data, s, a.world, a.cargo);
      break;
    case 'design': {
      const { slots } = data.settings.rocket;
      const next = { id: a.id, name: a.name.trim().slice(0, 18), paint: a.paint, build: Object.fromEntries(slots.map(x => [x, a.build[x]])) };
      s.designs = designOf(s, a.id) ? s.designs.map(d => (d.id === a.id ? next : d)) : [...s.designs, next];
      break;
    }
    case 'research':
      startResearch(data, s, a.tech, a.through, a.then);
      break;
    case 'order':
      giveOrder(data, s, a.spot, a.order);
      break;
    case 'explore':
      explore(data, s, a.world, a.machine, a.spot);
      break;
    case 'roam':
      s.colonies[a.world].roaming = a.on;
      break;
    case 'nextHour':
      nextHour(data, s);
      break;
    case 'handOver':
      handOver(data, s);
      break;
    case 'staff': {
      const m = s.colonies[a.world].machines.find(x => x.id === a.machine)!;
      if (a.wish) m.wish = a.wish;
      else delete m.wish;
      settle(data, worldOf(data, a.world), s.colonies[a.world]);
      break;
    }
    case 'townRule':
      setTownRule(s, a.world, a.rule, a.option);
      playerRules(s, a.world);
      break;
    case 'height':
      setHeight(s, a);
      break;
    case 'holidays':
      s.holidays = { ...s.holidays, own: a.own };
      break;
    case 'train':
      setDrive(s, a);
      break;
    case 'way':
      setWay(data, s, a);
      break;
    case 'shift':
      setShift(s, a);
      break;
    case 'melt':
      setMelt(data, s, a);
      break;
    case 'iceRules':
      setIceRules(data, s, a);
      break;
    case 'dive':
      dive(data, s, a);
      break;
    case 'divers':
      setDivers(s, a);
      break;
    case 'sail':
      setSail(files, s, a);
      break;
    case 'captains':
      setCaptains(s, a);
      break;
    case 'tankers':
      s.colonies[a.world].lake = { ...s.colonies[a.world].lake!, first: a.first };
      break;
    case 'found':
      found(data, s, a);
      break;
    case 'townJob':
      setTownJob(data, s, a.world, a.job);
      break;
    case 'voyage':
      sendVoyage(data, s, a);
      break;
    case 'renovate':
      renovate(data, s, worldOf(data, a.world));
      break;
    case 'mayor':
      setMayor(files, s, a);
      break;
    case 'convoy':
      convoy(data, s, a.from, a.to, a.load);
      break;
    case 'hold':
      startHold(data, s, a.world);
      break;
    case 'silence':
      if (a.on) startSilence(data, s);
      else callEarth(data, s);
      break;
    case 'freighter':
      buyFreighter(data, s, a.yard);
      break;
    case 'fleet':
      setFleet(s, a);
      break;
    case 'getReady':
      s.fleet = { ...s.fleet, ready: a.on };
      break;
    case 'ferry':
      ferry(data, s, a.to, a.load);
      break;
    case 'fillUp':
      fillUp(data, s);
      break;
    case 'outbid':
      outbid(data, s);
      break;
    case 'prepare':
      beginMeasure(data, s, a.measure);
      break;
    case 'lead':
      lead(s, a.person);
      break;
    case 'askInvestors':
      askInvestors(data, s);
      break;
    case 'buyPart':
      buyPart(data, s);
      break;
    case 'sell':
      sellMetal(data, s, a.ore, a.tonnes);
      break;
    case 'sellRule':
      s.market.rules = { ...s.market.rules, [a.ore]: a.rule };
      break;
    case 'route':
      openRoute(data, s, a);
      break;
    case 'closeRoute':
      closeRoute(s, a.route);
      break;
    case 'liner':
      orderLiner(data, s, a);
      break;
    case 'tour':
      setTour(data, s, a);
      break;
    case 'sellLiner':
      sellLiner(data, s, a.liner);
      break;
    case 'welcome':
      welcome(data, s, a.town);
      break;
    case 'model':
      showModel(data, s, a);
      break;
    case 'buyer':
      answerBuyer(data, s, a.answer);
      break;
  }
}

/** Remembers if the player launched although something would run out before help could land. */
function noteWarning(files: GameData, s: GameState, worldId: string, ships: ShipPlan[]): void {
  const data = calmRules(files, s, worldId);
  const world = worldOf(data, worldId);
  if (!world.peopleLiveHere) return;
  const help = nextWindow(world, s.month + 1) + world.travelMonths;
  const { runsOut } = outlookAfter(files, s, world, ships);
  const first = data.goods.filter(g => runsOut[g.id] !== null && runsOut[g.id]! < help).sort((a, b) => runsOut[a.id]! - runsOut[b.id]!)[0];
  if (first) s.warnings.push({ month: s.month, text: `the launch check said that ${goodOf(data, first.id).name.toLowerCase()} would run out in ${monthName(data, runsOut[first.id]!)}, before help could land in ${monthName(data, help)}.` });
}
