// The other company month by month: races begin and are won, luck comes and goes, and customers who wait too long sign with it.
import { monthName } from './calendar';
import { carry } from './choices';
import { met } from './conditions';
import { contractOf, customerOf } from './contracts';
import { roll, wholeNumber } from './luck';
import { moveMoney } from './money';
import { tell } from './news';
import { arrival, openRaces, rivalIsHere, slowDown, takeCustomer, wantsCustomers } from './rival';
import type { GameData, GameState, Race } from './types';

export function rivalMonth(data: GameData, s: GameState): void {
  if (!rivalIsHere(data, s)) return;
  begin(data, s);
  for (const race of data.rival.races) {
    if (s.rival.ready[race.id] === undefined) continue;
    // Whoever arrives in the same month as they do was there a few hours before them.
    if (!s.rival.over[race.id] && met(s, race.needs)) finish(data, s, race, 'you');
    if (s.rival.there[race.id] === undefined && arrival(data, s, race) <= s.month) arrive(data, s, race);
  }
  signCustomers(data, s);
  luck(data, s);
}

/** Races whose time has come. */
export function begin(data: GameData, s: GameState): void {
  for (const race of data.rival.races) {
    if (s.rival.ready[race.id] !== undefined || !met(s, race.starts)) continue;
    const ready = s.month + Math.round(race.months / data.rival.speedTimes);
    s.rival = { ...s.rival, began: { ...s.rival.began, [race.id]: s.month }, ready: { ...s.rival.ready, [race.id]: ready } };
  }
}

function finish(data: GameData, s: GameState, race: Race, first: 'you' | 'they'): void {
  const { short } = data.rival;
  const close = first === 'you' && arrival(data, s, race) <= s.month ? ` ${short} came only a few hours later.` : '';
  s.rival = { ...s.rival, over: { ...s.rival.over, [race.id]: { first, month: s.month } } };
  const result = first === 'you' ? race.won : race.lost;
  carry(data, s, result, `${race.id}${first}`, null, undefined, first === 'you' ? `First: ${race.name}` : `${short} was first: ${race.name}`);
  // Losing makes them work harder, and winning makes them lazy.
  const { angryMonths, proudMonths } = data.rival;
  slowDown(data, s, first === 'you' ? -angryMonths : proudMonths);
  let bet = '';
  if (s.rival.bet?.race === race.id) {
    const { millions } = s.rival.bet;
    moveMoney(s, 'Bets', first === 'you' ? millions : -millions, first === 'you' ? 'income' : 'cost');
    bet = first === 'you' ? ` ${data.rival.boss} pays you $${millions}M.` : ` You pay ${data.rival.boss} $${millions}M.`;
    s.rival = { ...s.rival, bet: null };
  }
  tell(s, first === 'you' ? 'good' : 'bad', first === 'you' ? `You are first: ${race.name}` : `${short} is first: ${race.name}`, `${result.says}${close}${bet} ${first === 'you' ? `${data.rival.boss} is angry, and ${short} works ${angryMonths} months faster now` : `${short} takes a long holiday, and loses ${proudMonths} months`}.`, true);
}

function arrive(data: GameData, s: GameState, race: Race): void {
  s.rival = { ...s.rival, there: { ...s.rival.there, [race.id]: s.month }, places: race.place ? [...s.rival.places, race.place] : s.rival.places };
  if (!s.rival.over[race.id]) finish(data, s, race, 'they');
  else {
    const { month } = s.rival.over[race.id];
    tell(s, 'plain', race.there, month > 0 ? `You were first, in ${monthName(data, month)}.` : 'You were there long before them.', false);
  }
}

/** Contracts that the player has left lying for too long. */
function signCustomers(data: GameData, s: GameState): void {
  const { short, customers } = data.rival;
  for (const offer of s.contractOffers.filter(o => o.wanted !== undefined && o.wanted <= s.month)) {
    s.contractOffers = s.contractOffers.filter(o => o !== offer);
    if (!wantsCustomers(data, s)) continue;
    const kind = contractOf(data, offer.kind);
    takeCustomer(data, s, kind.customer);
    tell(s, 'bad', `${short} has signed “${kind.name}”`, `${customerOf(data, kind.customer).name} will fly with ${short} until ${monthName(data, s.month + customers.keepMonths)}. That makes ${short} ${customers.months} months faster.`, false);
  }
}

/** Now and then something goes wrong at the other company, or very well. */
function luck(data: GameData, s: GameState): void {
  const { luckLow, luckHigh, luck: list, short } = data.rival;
  if (s.month < s.rival.nextLuck) return;
  s.rival = { ...s.rival, nextLuck: s.month + wholeNumber(luckLow, luckHigh, s.luck, 'rivalGap', s.month, 'gap') };
  const [race] = openRaces(data, s);
  if (!race || list.length === 0) return;
  let left = roll(s.luck, 'rivalLuck', s.month, 'pick') * list.reduce((n, x) => n + x.often, 0);
  const what = list.find(x => (left -= x.often) < 0) ?? list[list.length - 1];
  const before = arrival(data, s, race);
  slowDown(data, s, what.months);
  const now = arrival(data, s, race);
  tell(s, 'plain', what.name, `${what.says} ${now === before ? `${short} still plans to ${race.plan} in ${monthName(data, now)}.` : `${short} now plans to ${race.plan} in ${monthName(data, now)}, ${now > before ? 'later' : 'earlier'} than before.`}`, false);
}
