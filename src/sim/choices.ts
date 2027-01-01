// Things that happen and ask for a decision. What they say and do is in choices.json.
// A decision can change the rules for a while or for ever, and can come back later.
import { stillNeeds, met, placesOn } from './conditions';
import { crewAt, crewDeaths } from './crew';
import { fillStores } from './crisis';
import { shorten } from './crises';
import { addToStore } from './colony';
import { goodOf, onOrIn, worldOf } from './data';
import { loseFreighters } from './fleet';
import { drawTrouble, hasAdvice } from './silence';
import { endTrouble } from './exploring';
import { changeConfidence } from './investors';
import { happens, roll, wholeNumber } from './luck';
import { learn } from './science';
import { settle, standing } from './map';
import { moveMoney } from './money';
import { cheerUp } from './mood';
import { atPeace, comeBack, crossOver, makeBet, makePeace, rivalIsHere, slowDown } from './rival';
import { tell } from './news';
import type { Card, CardOption, GameData, GameState, Result } from './types';

export const cardOf = (data: GameData, id: string): Card => {
  const card = data.choices.find(c => c.id === id);
  if (!card) throw new Error(`There is no choice called "${id}".`);
  return card;
};

const peopleFor = (s: GameState, card: Card) => (!card.who ? [] : card.who === 'earth' ? crewAt(s, null) : card.who === 'rival' ? s.rival.hired : placesOn(s, card.who).flatMap(id => crewAt(s, id)));

/** Puts the name of the person it is about into the words. */
export function withName(s: GameState, words: string, who = s.card?.who ?? null): string {
  const name = [...s.crew, ...s.rival.hired].find(p => p.id === who)?.name ?? 'Somebody';
  return words.replaceAll('{who}', name).replaceAll('{first}', name.split(' ')[0]);
}

/** How likely an option is to go well, in a hundred. A good crew at the place helps. */
export const chanceOf = (data: GameData, s: GameState, o: CardOption): number => (o.chance ? Math.min(97, o.chance.percent + (s.card?.help ?? 0) + adviceFor(data, s)) : 100);
/** While Earth is silent, somebody in a laboratory knows an answer to nearly everything. */
export const adviceFor = (data: GameData, s: GameState): number => (s.silence && s.card && cardOf(data, s.card.id).silent && hasAdvice(data, s) ? data.silence.advice.help : 0);

/** The money that a choice brings or costs whatever the luck. */
export const sureCash = (o: CardOption): number => (o.now?.cash ?? 0) + (o.chance && o.chance.good.cash === o.chance.bad.cash ? o.chance.good.cash ?? 0 : 0);

export function whyNotChoose(data: GameData, s: GameState, i: number): string | null {
  if (!s.card) return 'There is nothing to decide.';
  const option = cardOf(data, s.card.id).options[i];
  if (!option) return 'There is no such choice.';
  const missing = stillNeeds(data, s, option.needs ?? []);
  if (missing) return `You need ${missing}.`;
  const price = -sureCash(option);
  return price > 0 && s.cash < price ? `It costs $${price}M and you have $${Math.floor(Math.max(0, s.cash))}M.` : null;
}

export function choose(data: GameData, s: GameState, i: number): void {
  const { id, who, world, trip } = s.card!;
  const card = cardOf(data, id);
  const option: CardOption = card.options[i];
  const { chance, now } = option;
  const lucky = !chance || happens(chanceOf(data, s, option), s.luck, 'choice', s.month, `${id}${i}`);
  const results = [now, chance && (lucky ? chance.good : chance.bad)].filter((r): r is Result => !!r);
  const words = results.map(r => r.says).filter(Boolean).join(' ');
  tell(s, lucky ? 'plain' : 'bad', withName(s, card.title), withName(s, words), false);
  results.forEach((r, n) => carry(data, s, r, `${id}${i}${lucky}${n}`, who, world));
  for (const r of results) if (r.scouts && world && trip) endTrouble(data, s, world, trip, r.scouts);
  s.card = null;
}

/** Does what a result says. Without a world it is about the first one where people live. "why" is what the investors remember. */
export function carry(data: GameData, s: GameState, r: Result, name: string, who: number | null, worldId?: string, why = 'What you decided'): void {
  const world = worldId ? worldOf(data, worldId) : data.worlds.find(w => w.peopleLiveHere)!;
  const c = s.colonies[world.id];
  if (r.moodEverywhere) for (const w of data.worlds) cheerUp(data, s, w, r.moodEverywhere);
  if (r.freighters) loseFreighters(data, s, r.freighters);
  for (const [good, n] of Object.entries(r.forAll ?? {})) shareOut(data, s, good, n);
  if (r.cash) moveMoney(s, 'Decisions', r.cash, r.cash > 0 ? 'income' : 'cost');
  if (r.confidence) changeConfidence(s, r.confidence, why);
  if (r.mood) cheerUp(data, s, world, r.mood);
  if (r.science) learn(s, r.science);
  for (const [good, n] of Object.entries(r.goods ?? {})) {
    const store = c.stores[good];
    const room = world.stores[good] ?? 0;
    if (n > 0) store.local = Math.max(store.local, Math.min(room, store.earth + store.local + n) - store.earth);
    else {
      const local = Math.min(store.local, -n);
      store.local -= local;
      store.earth = Math.max(0, store.earth + n + local);
    }
  }
  for (const [good, times] of Object.entries(r.goodsTimes ?? {})) c.stores[good] = { earth: c.stores[good].earth * times, local: c.stores[good].local * times };
  if (r.effects) s.changes = [...s.changes.filter(x => x.name !== r.name), { key: name, name: r.name ?? '', effects: r.effects, ends: r.months ? s.month + r.months : null, ...(r.on ? { on: r.on } : {}) }];
  if (r.ends) s.changes = s.changes.filter(x => x.name !== r.ends);
  if (r.stops) {
    const { cargo, count, months } = r.stops;
    const list = standing(c).filter(m => (!cargo || m.cargo === cargo) && m.outUntil <= s.month && !m.repair);
    for (let i = 0; i < count && list.length > 0; i++) list.splice(Math.floor(roll(s.luck, 'choiceStops', s.month, `${name}${i}`) * list.length), 1)[0].outUntil = s.month + months;
  }
  if (r.destroys) {
    const lost = standing(c).find(m => m.cargo === r.destroys!.cargo);
    c.machines = c.machines.filter(m => m !== lost);
    settle(data, world, c);
  }
  if (r.dead) {
    const dead = Math.min(r.dead, c.people - 1);
    c.people -= dead;
    c.deaths += dead;
    crewDeaths(data, s, world.id, dead, c.people, `A trip ${onOrIn(world)} went wrong.`);
  }
  if (r.shortens) shorten(s, r.shortens);
  if (r.fills) fillStores(data, s, r.fills);
  for (const [id, list] of Object.entries(r.materials ?? {})) for (const [m, n] of Object.entries(list)) s.colonies[id].materials[m] = Math.max(0, s.colonies[id].materials[m] + n);
  if (r.people) c.people += r.people;
  if (r.who === 'leaves') s.crew = s.crew.filter(p => p.id !== who);
  if (r.who === 'crosses') crossOver(data, s, who);
  if (r.who === 'returns') comeBack(data, s, who);
  if (r.slows) slowDown(data, s, r.slows);
  if (r.truce) makePeace(s, r.truce);
  if (r.bet) makeBet(data, s, r.bet.millions, r.bet.race);
  if (r.later) {
    const { card, percent, low, high, otherwise } = r.later;
    const comes = happens(percent, s.luck, 'later', s.month, name);
    if (comes || otherwise) s.coming = [...s.coming, { month: s.month + wholeNumber(low, high, s.luck, 'laterMonth', s.month, name), card: comes ? card : null, who, says: otherwise ?? '', ...(world.of ? { world: world.id } : {}) }];
  }
}

/** The same for every town: so many months of food or air, or so many tonnes of spare parts. Below zero it is taken away. */
function shareOut(data: GameData, s: GameState, good: string, n: number): void {
  const each = goodOf(data, good).eachPersonNeeds;
  for (const w of data.worlds) {
    const c = s.colonies[w.id];
    if (c.people === 0) continue;
    const store = c.stores[good];
    const amount = each > 0 ? n * each * c.people : n;
    if (amount > 0) addToStore(store, worldOf(data, w.id).stores[good] ?? 0, 'earth', amount);
    else {
      const local = Math.min(store.local, -amount);
      store.local -= local;
      store.earth = Math.max(0, store.earth + amount + local);
    }
  }
}

/** If time goes on without an answer, the last choice on the card is taken. It never costs anything. */
export function answerForThem(data: GameData, s: GameState): void {
  if (s.card) choose(data, s, cardOf(data, s.card.id).options.length - 1);
}

/** A card about a building belongs to the town where that building stands. Nothing means the first town. */
function whereItStands(data: GameData, s: GameState, card: Card): string | undefined {
  const kinds = card.needs.flatMap(n => ('running' in n ? [n.running] : []));
  const home = data.worlds.find(w => w.peopleLiveHere)!.id;
  const has = (id: string) => kinds.every(k => standing(s.colonies[id]).some(m => m.cargo === k));
  return kinds.length === 0 || has(home) ? undefined : placesOn(s, home).find(has);
}

/** At the start of a month: old changes end, old decisions come back, and now and then something new happens. */
export function drawCard(data: GameData, s: GameState): void {
  for (const x of s.changes) if (x.ends !== null && x.ends <= s.month) tell(s, 'plain', `${x.name}: over`, 'Things are back to normal.', false);
  s.changes = s.changes.filter(x => x.ends === null || x.ends > s.month);

  // Nobody on Earth can help during the months alone, so nothing asks for a decision.
  if (s.hold) return;
  // What a crisis asks is only asked while it is here.
  s.coming = s.coming.filter(x => !x.crisis || x.crisis === s.crisis?.id);
  const due = s.coming.find(x => x.month <= s.month && !x.waits);
  if (due) {
    s.coming = s.coming.filter(x => x !== due);
    if (due.card) s.card = { id: due.card, who: due.who, ...(due.world ? { world: due.world } : {}), ...(due.help ? { help: due.help } : {}) };
    else tell(s, 'plain', 'An answer at last', withName(s, due.says, due.who), false);
    return;
  }
  if (s.silence) {
    drawTrouble(data, s);
    return;
  }
  if (s.month < s.nextCard) return;
  const { gapLow, gapHigh } = data.settings.choices;
  s.nextCard = s.month + wholeNumber(gapLow, gapHigh, s.luck, 'cardGap', s.month, 'gap');
  const open = data.choices.filter(c => c.often > 0 && !c.silent && !s.cardsSeen.includes(c.id) && met(s, c.needs) && (!c.who || peopleFor(s, c).length > 0));
  // The other company has its own pace. Its cards take the place of another one, so there are not more of them.
  const theirs = rivalIsHere(data, s) && s.month >= s.rival.nextCard ? open.filter(c => c.rival && !(c.hires && atPeace(s))) : [];
  if (theirs.length > 0) s.rival = { ...s.rival, nextCard: s.month + wholeNumber(data.rival.gapLow, data.rival.gapHigh, s.luck, 'cardGap', s.month, 'rival') };
  const list = theirs.length > 0 ? theirs : open.filter(c => !c.rival);
  if (list.length === 0) return;
  let left = roll(s.luck, 'card', s.month, 'pick') * list.reduce((n, c) => n + c.often, 0);
  const card = list.find(c => (left -= c.often) < 0) ?? list[list.length - 1];
  const people = peopleFor(s, card);
  const world = card.about ?? whereItStands(data, s, card);
  s.card = { id: card.id, who: people.length ? people[Math.floor(roll(s.luck, 'cardWho', s.month, 'pick') * people.length)].id : null, ...(world ? { world } : {}) };
  s.cardsSeen = [...s.cardsSeen, card.id];
}
