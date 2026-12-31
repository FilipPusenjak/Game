// The other company: races, customers, people who change sides, and its cards.
import { describe, expect, test } from 'vitest';
import {
  advance, apply, arrival, atPeace, cardOf, contractOf, copyGame, fliesWithThem, gameData as data, isFlying, leaves, mustStop, needsYou, newGame, nextWindow, openOld, openRaces, outbidPrice, raceOf, racesWon, slack, theirPart, whyNot, worldOf, yourPart,
  type GameData, type GameState, type Result,
} from '../src/sim';
import { slowDown } from '../src/sim/rival';
import { showFor } from '../src/ui/scene/shows';
import { soundsOf } from '../src/ui/sound/listen';
import { calm, change, colony, FULL, go } from './helpers';

/** Rules in which nothing happens by chance, but the other company is there. */
const quiet = change(d => {
  Object.assign(d, structuredClone(calm));
  d.rival = structuredClone(data.rival);
  d.rival.luck = [];
  d.rival.customers.wantsPercent = 0;
});
const rich = (d: GameData = quiet): GameState => ({ ...newGame(d, 'a'), cash: 5000, pads: [], coming: [] });
/** A game a few months after it has appeared. */
const met = (d: GameData = quiet) => go(d, rich(d), 8);
const race = (id: string) => raceOf(quiet, id);
const on = (s: GameState, world: string, people: number): GameState => ({ ...s, colonies: { ...s.colonies, [world]: { ...colony(people, { habitat: 6, waterPlant: 4, reactor: 2 }, FULL), ...(world === 'mars' ? {} : { machines: [] }) } } });

describe('the other company', () => {
  test('comes with its own card, and nobody speaks of it before', () => {
    const start = newGame(data, 'a');
    expect(openRaces(data, start)).toEqual([]);
    expect(whyNot(data, { ...start, cash: 900 }, { do: 'outbid' })).not.toBeNull();
    const there = change(d => { Object.assign(d, structuredClone(quiet)); d.choices = structuredClone(data.choices).map(c => ({ ...c, often: 0 })); });
    const s = go(there, { ...newGame(there, 'a'), cash: 5000 }, data.rival.from - 1);
    expect(s.card?.id).toBe(data.rival.hello);
    expect(openRaces(there, s).length).toBeGreaterThan(2);
  });

  test('waits for a window like everybody else, and then flies', () => {
    const s = met();
    const r = race('raceToMars');
    const mars = worldOf(quiet, 'mars');
    expect(leaves(quiet, s, r)).toBe(nextWindow(mars, s.rival.ready[r.id]));
    expect(arrival(quiet, s, r)).toBe(leaves(quiet, s, r) + mars.travelMonths);
    // A short delay changes nothing. One month more than it can spare costs a whole window.
    const spare = slack(quiet, s, r)!;
    const later = (n: number) => { const x = copyGame(s); slowDown(quiet, x, n); return arrival(quiet, x, r); };
    expect(later(spare)).toBe(arrival(quiet, s, r));
    expect(later(spare + 1)).toBe(arrival(quiet, s, r) + mars.windows.everyMonths);
    // A ship that has left is out of reach.
    const gone = { ...s, month: leaves(quiet, s, r) + 1 };
    expect(isFlying(quiet, gone, r)).toBe(true);
    const x = copyGame(gone);
    slowDown(quiet, x, 30);
    expect(arrival(quiet, x, r)).toBe(arrival(quiet, s, r));
  });

  test('if it is first, investors and customers mind, the clock stops, and it shows', () => {
    const start = met();
    const r = race('raceToMars');
    const comes = arrival(quiet, start, r);
    const idle = go(quiet, start, comes - start.month - 1);
    const before = { ...idle, investors: { ...idle.investors, confidence: 60 } };
    const s = advance(quiet, before);
    expect(s.month).toBe(comes);
    expect(s.rival.over[r.id]).toEqual({ first: 'they', month: comes });
    expect(s.rival.places).toContain('mars');
    expect(s.changes.some(c => c.name === r.lost.name)).toBe(true);
    expect(s.investors.confidence).toBeLessThan(before.investors.confidence);
    expect(mustStop(quiet, before, s)).toBe(true);
    expect(racesWon(s, 'they')).toBeGreaterThan(0);
    const show = showFor(before, s, 'big', false);
    expect(show?.kind === 'landing' && show.theirs).toBe(true);
    expect(soundsOf(before, s)[0]).toBe('taunt');
    expect(theirPart(quiet, s, r)).toBe(1);
  });

  test('if you are first you get the prize once, and its arrival is only small news', () => {
    const s = advance(quiet, on(met(), 'mars', 3));
    const r = race('raceToMars');
    expect(s.rival.over[r.id].first).toBe('you');
    expect(yourPart(quiet, s, r)).toBe(1);
    expect(s.news.filter(n => n.title === `You are first: ${r.name}`)).toHaveLength(1);
    // It is angry, and works faster in every other race.
    const calmer = advance(quiet, met());
    const other = race('raceTown');
    expect(s.rival.ready[other.id]).toBe(calmer.rival.ready[other.id] - quiet.rival.angryMonths);
    const comes = arrival(quiet, s, r);
    const later = go(quiet, { ...s, cash: 50000 }, comes - s.month);
    const news = later.news.find(n => n.title === r.there)!;
    expect(news.month).toBe(comes);
    expect(news.stop).toBe(false);
    expect(later.rival.over[r.id].first).toBe('you');
  });

  test('whoever arrives in the same month as it does was first', () => {
    const start = met();
    const r = race('raceToMars');
    const s = go(quiet, start, arrival(quiet, start, r) - start.month - 1);
    const both = advance(quiet, on(s, 'mars', 2));
    expect(both.rival.over[r.id].first).toBe('you');
    expect(both.news.some(n => n.title === `You are first: ${r.name}` && n.text.includes('a few hours later'))).toBe(true);
  });

  test('its engines can be bought away once a year, and every time they are dearer', () => {
    const s = met();
    const price = outbidPrice(quiet, s);
    const t = apply(quiet, s, { do: 'outbid' });
    expect(t.cash).toBeCloseTo(s.cash - price);
    expect(t.rival.ready.raceTown).toBe(s.rival.ready.raceTown + quiet.rival.outbid.months);
    expect(outbidPrice(quiet, t)).toBe(Math.round(price * quiet.rival.outbid.timesEachTime));
    expect(whyNot(quiet, t, { do: 'outbid' })).toMatch(/Once a year/);
    expect(whyNot(quiet, { ...go(quiet, t, 12), cash: 900 }, { do: 'outbid' })).toBeNull();
    expect(whyNot(quiet, { ...s, cash: price - 1 }, { do: 'outbid' })).not.toBeNull();
  });
});

describe('its customers', () => {
  const eager = change(d => { Object.assign(d, structuredClone(quiet)); d.rival.customers.wantsPercent = 100; });
  test('a contract that waits too long goes to it, with the customer', () => {
    let s = met(eager);
    for (let i = 0; i < 40 && !s.contractOffers.some(o => o.wanted); i++) s = advance(eager, s);
    const offer = s.contractOffers.find(o => o.wanted)!;
    expect(s.contractOffers.filter(o => o.wanted)).toHaveLength(1);
    expect(offer.wanted!).toBeLessThanOrEqual(offer.until);
    expect(needsYou(eager, s).some(n => n.id === 'wanted')).toBe(true);
    const { customer } = contractOf(eager, offer.kind);
    s = go(eager, s, offer.wanted! - s.month);
    expect(fliesWithThem(s, customer)).toBe(true);
    // While the customer is there, nothing new comes from them.
    for (let i = 0; i < 12; i++) {
      s = advance(eager, s);
      expect(s.contractOffers.some(o => contractOf(eager, o.kind).customer === customer)).toBe(false);
    }
  });
  test('a truce keeps it away from customers and people', () => {
    const s = met(eager);
    s.contractOffers = s.contractOffers.map((o, i) => (i === 0 ? { ...o, wanted: s.month + 3 } : o));
    const answer = change(d => { Object.assign(d, structuredClone(eager)); d.choices = structuredClone(data.choices); });
    const tea = cardOf(answer, data.rival.hello).options.findIndex(o => o.now?.truce);
    const t = apply(answer, { ...s, card: { id: data.rival.hello, who: null } }, { do: 'choose', option: tea });
    expect(atPeace(t)).toBe(true);
    expect(t.contractOffers.some(o => o.wanted !== undefined)).toBe(false);
    const later = go(eager, t, 11);
    expect(Object.keys(later.rival.customers)).toEqual([]);
    expect(later.contractOffers.some(o => o.wanted !== undefined)).toBe(false);
  });
});

describe('cards about it', () => {
  const all = change(d => { Object.assign(d, structuredClone(quiet)); d.choices = structuredClone(data.choices).map(c => ({ ...c, often: 0 })); });
  const hires = data.choices.filter(c => c.hires);
  const results = (id: string): Result[] => cardOf(data, id).options.flatMap(o => [o.now, o.chance?.good, o.chance?.bad]).filter((r): r is Result => !!r);

  test('somebody who goes over works for it, makes it faster, and can come home', () => {
    let s = met(all);
    s = apply(all, { ...s, card: null }, { do: 'hire', person: s.applicants[0].id });
    const [p] = s.crew;
    const card = hires[0];
    const go1 = card.options.findIndex(o => o.now?.who === 'crosses');
    const t = apply(all, { ...s, card: { id: card.id, who: p.id } }, { do: 'choose', option: go1 });
    expect(t.crew.some(x => x.id === p.id)).toBe(false);
    expect(t.rival.hired.map(x => x.id)).toEqual([p.id]);
    expect(t.rival.ready.raceTown).toBe(s.rival.ready.raceTown - all.rival.hireMonths);
    const home = cardOf(all, 'rivalReturns');
    const back = apply(all, { ...t, card: { id: home.id, who: p.id } }, { do: 'choose', option: 0 });
    expect(back.rival.hired).toEqual([]);
    expect(back.crew.find(x => x.id === p.id)?.name).toBe(p.name);
    expect(back.news[back.news.length - 1].title).toContain(p.name);
  });
  test('every card that hires somebody away can be refused, for a price or with some luck', () => {
    expect(hires.length).toBeGreaterThan(3);
    for (const c of hires) {
      expect(c.rival && c.who).toBe('earth');
      expect(c.options.some(o => o.now?.who !== 'crosses')).toBe(true);
      expect(c.options[c.options.length - 1].now?.who).toBe('crosses');
      expect(results(c.id).some(r => r.who === 'leaves')).toBe(false);
    }
  });
  test('a bet is paid when the race is over', () => {
    const s = met(all);
    const bet = cardOf(all, data.rival.hello).options.findIndex(o => o.now?.bet);
    const t = apply(all, { ...s, card: { id: data.rival.hello, who: null } }, { do: 'choose', option: bet });
    const { millions } = t.rival.bet!;
    const r = race('raceToMars');
    const without = advance(all, on(s, 'mars', 2));
    const won = advance(all, on(t, 'mars', 2));
    expect(won.rival.bet).toBeNull();
    expect(won.cash - without.cash).toBeCloseTo(millions);
    const month = arrival(all, t, r) - t.month;
    expect(go(all, s, month).cash - go(all, t, month).cash).toBeCloseTo(millions);
  });
  test('they come at their own pace, and take the place of another card', () => {
    const often = change(d => { Object.assign(d, structuredClone(quiet)); d.choices = structuredClone(data.choices); });
    let s: GameState = { ...met(often), card: null };
    let [theirs, others] = [0, 0];
    for (let i = 0; i < 150; i++) {
      s = advance(often, { ...s, cash: 5000, card: null });
      if (!s.card) continue;
      if (cardOf(often, s.card.id).rival) theirs++;
      else others++;
    }
    expect(theirs).toBeGreaterThan(3);
    expect(theirs).toBeLessThan(others + 4);
  });
});

describe('saved games from before', () => {
  const old = (s: GameState): GameState => { const { rival: _, ...rest } = structuredClone(s); return rest as GameState; };
  test('what was done already is no race, and the rest begins now', () => {
    const s = { ...on(rich(data), 'mars', 60), month: 120 };
    const t = openOld(data, old(s));
    expect(racesWon(t, 'you')).toBe(0);
    expect(openRaces(data, t).map(r => r.id)).not.toContain('raceToMars');
    for (const r of openRaces(data, t)) expect(arrival(data, t, r)).toBeGreaterThan(t.month + 20);
    const next = advance(data, t);
    expect(next.news.some(n => n.title.startsWith('You are first'))).toBe(false);
  });
  test('a game that has only begun meets it at the usual time', () => {
    const t = openOld(data, old(newGame(data, 'a')));
    expect(t.coming.filter(c => c.card === data.rival.hello)).toHaveLength(1);
  });
});
