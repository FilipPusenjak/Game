// Decides what to hear: it compares the game before and after, and names the sounds that belong to what changed.
import { monthsBuilt, windowOpen, type GameState } from '../../sim';
import { data } from '../data';
import type { SoundName } from './effects';
import type { MoodName } from './tunes';

const missions = (s: GameState) => s.pads.filter(p => p.job).length + s.contracts.length;
const contracts = (s: GameState) => Object.values(s.contractsDone).reduce((n, x) => n + x, 0);
const standing = (s: GameState) => Object.values(s.colonies).reduce((n, c) => n + c.machines.filter(m => m.spot !== null).length, 0);
const earned = (s: GameState) => s.market.sales.reduce((n, x) => n + x.millions, 0);
const deaths = (s: GameState) => Object.values(s.colonies).reduce((n, c) => n + c.deaths, 0);
const found = (s: GameState) => Object.keys(s.science.found ?? {}).length;
const built = (s: GameState) => data.projects.filter(p => monthsBuilt(s, p.id) >= p.months).length;

/** What a decision sounds like. The month is still the same. */
function decided(a: GameState, b: GameState): SoundName[] {
  if (a.alarm && !b.alarm) return [b.news[b.news.length - 1]?.tone === 'bad' ? 'loss' : 'calm'];
  if (a.alarm && b.alarm) return b.alarm.hour > a.alarm.hour ? ['hour'] : b.alarm.teams < a.alarm.teams ? ['team'] : [];
  if (b.hold && !a.hold) return ['hold'];
  if (b.silence && !a.silence) return ['hold'];
  if (a.silence && !b.silence) return ['ding'];
  if (b.fleet.ships > a.fleet.ships) return ['whistle'];
  if (b.fleet !== a.fleet) return ['choose'];
  if (b.investors.bought > a.investors.bought) return [b.investors.bought >= data.investors.buyOut.shares ? 'triumph' : 'sign'];
  if (b.tours.liners.length > a.tours.liners.length || (b.sales.model && b.sales.model !== a.sales.model)) return ['sign'];
  if (b.tours.liners.length < a.tours.liners.length) return ['coins'];
  if (b.tours.liners !== a.tours.liners) return ['choose'];
  if (b.newcomers.coming.length > a.newcomers.coming.length) return ['join'];
  if (a.sales.buyer && !b.sales.buyer) return [b.sales.ideas[a.sales.buyer.idea] === 'sold' ? 'coins' : b.sales.ideas[a.sales.buyer.idea] ? 'idea' : 'choose'];
  if (b.trade.routes !== a.trade.routes) return [b.trade.routes.length < a.trade.routes.length ? 'crate' : 'sign'];
  if (earned(b) > earned(a)) return ['coins'];
  if (Object.keys(b.colonies).some(w => b.colonies[w].lake && Object.keys(b.colonies[w].lake!.orders).length + b.colonies[w].lake!.trips.length > Object.keys(a.colonies[w]?.lake?.orders ?? {}).length + (a.colonies[w]?.lake?.trips.length ?? 0))) return ['splash'];
  if (b.flights.length > a.flights.length) return [b.flights[b.flights.length - 1].road ? 'drive' : 'launch'];
  if (b.voyages.length > a.voyages.length) return ['launch'];
  if (b.towns.length > a.towns.length) return ['drive'];
  if (Object.keys(b.colonies).some(w => b.colonies[w].worn < (a.colonies[w]?.worn ?? 0))) return ['build'];
  if (standing(b) > standing(a) || b.pads.length > a.pads.length || (b.projects.now && b.projects.now !== a.projects.now)) return ['build'];
  if (standing(b) < standing(a)) return ['crate'];
  if (missions(b) > missions(a) || (b.goal && !a.goal) || (b.office && !a.office)) return ['sign'];
  if (b.crew.length > a.crew.length || Object.keys(b.mayors).length > Object.keys(a.mayors).length) return ['join'];
  if (Object.keys(b.colonies).some(w => b.colonies[w].trips.length > (a.colonies[w]?.trips.length ?? 0))) return ['drive'];
  if (b.crisis && a.crisis && Object.keys(b.crisis.done).length > Object.keys(a.crisis.done).length) return ['sign'];
  if (b.crisis?.leader && b.crisis.leader !== a.crisis?.leader) return ['join'];
  if ((a.card && !b.card) || b.tech.plan.join() !== a.tech.plan.join() || b.designs !== a.designs) return ['choose'];
  return [];
}

/** What a month sounds like, the most important first. */
function passed(a: GameState, b: GameState): SoundName[] {
  if (b.outcome && !a.outcome) return ['loss'];
  if (b.crisis?.ends && a.crisis?.ends === null) return ['bigCrisis'];
  if (b.alarm && !a.alarm) return ['alarm'];
  if (b.silence?.dead && !a.silence?.dead) return ['loss'];
  if (b.silences.length > a.silences.length) return [b.silences[b.silences.length - 1].won ? 'triumph' : 'loss'];
  const all: SoundName[] = [];
  if (b.passed.length > a.passed.length || found(b) > found(a) || built(b) > built(a) || Object.keys(b.reached).length > Object.keys(a.reached).length || contracts(b) > contracts(a)) all.push('triumph');
  else if (b.tally.rocketsLost > a.tally.rocketsLost || deaths(b) > deaths(a)) all.push('loss');
  const over = Object.keys(b.rival.over).filter(id => !a.rival.over[id] && b.rival.over[id].month === b.month);
  if (over.some(id => b.rival.over[id].first === 'they')) all.unshift('taunt');
  else if (over.length > 0 && !all.includes('triumph')) all.unshift('triumph');
  if (b.crisis && !a.crisis) all.unshift('warning');
  if (b.crisesOver.length > a.crisesOver.length) all.unshift('relief');
  if (Object.keys(b.colonies).some(w => b.colonies[w].parked?.landed === b.month && a.colonies[w]?.parked?.landed !== b.month)) all.push('land');
  if (b.trade.routes.some(r => r.level > (a.trade.routes.find(x => x.id === r.id)?.level ?? 0))) all.push('whistle');
  if (b.tours.liners.some(l => l.ready === b.month)) all.push('horn');
  if (Object.values(b.newcomers.homes).some(h => h.happy === b.month)) all.push('join');
  if (b.tech.done.length > a.tech.done.length) all.push('idea');
  if (windowOpen(data.worlds[0], b.month) && !windowOpen(data.worlds[0], a.month)) all.push('window');
  if ((b.card && !a.card) || (b.special && b.special.id !== a.special?.id)) all.push('question');
  if (a.pads.some(p => p.job && p.job.endsMonth <= b.month)) all.push('launch');
  if (b.tally.jobs > a.tally.jobs || b.sales.sold > a.sales.sold) all.push('coins');
  return all;
}

/** At most three sounds, so that a busy month is not a noise. "stopped" is true when the clock has just stopped. */
export function soundsOf(a: GameState, b: GameState, stopped = false): SoundName[] {
  if (a === b || a.luck !== b.luck || a.level !== b.level || b.month < a.month || b.month > a.month + 1) return [];
  const all = b.month === a.month ? decided(a, b) : passed(a, b);
  const calls = all.some(x => x !== 'launch' && x !== 'coins');
  return [...all, ...(stopped && !calls ? ['ding' as const] : [])].slice(0, 3);
}

const PLACES: Record<string, MoodName> = { earth: 'earth', moon: 'moon', mars: 'mars', ceres: 'ceres', venusSky: 'venus', dawnTrain: 'mercury', europa: 'deep', kraken: 'lake', sky: 'sky' };

/** Which music belongs to this moment. "place" is a world (not a town), "earth" for the launch site, or "sky" for the map of all worlds. */
export function moodOf(s: GameState, place: string): MoodName {
  if (s.outcome) return 'over';
  if (s.alarm) return 'danger';
  if (s.hold) return 'quiet';
  // As long as somebody on Earth could still pick up, every place keeps its own music.
  if (s.silence?.dead) return 'unheard';
  return PLACES[place] ?? 'sky';
}
