// The last test, the long silence: Earth does not answer for five years, money stands still, and the worlds keep each other alive.
import { describe, expect, test } from 'vitest';
import {
  advance, aliveNeeded, allFreighters, apply, bigGoal, bodyOf, cargoOf, chainNow, chanceOf, copyGame, everybody, fillPrice, fleetFlies, fleetPlan, freightersHome, gameData as data, homesickNow, lineShips, loadsNow, mustStop, needsYou, newGame, openOld,
  placeAll, renovationPrice, rulesFor, settled, silenceNeeds, sureCash, trySilence, tryTo, wearsOutSoon, whyNot, whyNotSilence, withTowns, worldOf, worldWorks, wouldHelp,
  type Action, type GameData, type GameState, type Machine,
} from '../src/sim';
import { forOthers } from '../src/sim/chain';
import { hasPicture } from '../src/ui/scene/Picture';
import { showFor } from '../src/ui/scene/shows';
import { moodOf } from '../src/ui/sound/listen';
import { change, go, town } from './helpers';

const { silence } = data;
const quiet = (d: GameData) => {
  d.settings.missions.officeAtStart = null;
  d.settings.breakdowns.percentEachMonth = 0;
  d.events.forEach(e => (e.percentEachGap = 0));
  d.choices.forEach(c => (c.often = 0));
  d.emergencies.forEach(e => (e.often = 0));
  d.rocketParts.forEach(p => { p.risk = 0; p.landRisk = 0; });
  d.specials.first = 1e9;
  d.rival.from = 1e9;
  d.crises.first = 1e9;
  d.newcomers.first = 1e9;
  d.sales.ideas.first = 1e9;
  for (const w of d.worlds) if (w.lake) w.lake.riskTimes = 0;
};
/** Nothing by chance, and no cards. */
const still = change(quiet);
/** The same, without the cards of the story, so that time runs by itself. */
const mute = change(d => {
  quiet(d);
  d.silence.story = [];
  d.silence.deadAt = 30;
});

const built = (id: string, list: Record<string, number>): Machine[] =>
  Object.entries(list).flatMap(([cargo, n]) => Array.from({ length: n }, (_, i) => ({ id: `${id}/${cargo}/${i + 1}`, cargo, arrived: 300, spot: null, perks: '', outUntil: 0, hitBy: null, repair: null })));
const LARDER = { habitat: 13, waterPlant: 7, greenhouse: 20, solarField: 14, reactor: 5, workshop: 4 };
const AWAY: Record<string, { people: number; list: Record<string, number> }> = {
  moon: { people: 20, list: { habitat: 2, reactor: 1, waterPlant: 2, fuelWorks: 1, rocketYard: 1, moonMine: 1, moonFactory: 1 } },
  ceres: { people: 20, list: { habitat: 2, waterPlant: 2, iceWorks: 2, gravityWheel: 1, reactor: 2 } },
  venusSky: { people: 12, list: { habitat: 1, balloon: 4, cloudStill: 1, solarField: 2 } },
  kraken: { people: 12, list: { habitat: 1, reactor: 1, iceMelter: 1, glowStove: 1, refinery: 1, boatHouse: 1, fillingStation: 1 } },
};
/** A company with people on five worlds, and a Mars that grows food for all of them. */
const worlds = (d: GameData = mute, larder: Record<string, number> = LARDER, month = 300): GameState => {
  const s = town(120, 'a', d, larder);
  s.passed = [{ world: 'mars', month: 190, alive: 110, of: 112 }];
  s.reached = Object.fromEntries(data.solarSystem.places.map(p => [p.id, 200]));
  s.month = month;
  s.fleet = { ...s.fleet, ships: 8 };
  for (const [id, { people, list }] of Object.entries(AWAY)) {
    const c = s.colonies[id];
    const room = worldOf(d, id).stores;
    s.colonies[id] = {
      ...c, people, mood: 70, machines: built(id, list), flightsSent: 1,
      stores: { ...c.stores, air: { earth: 0, local: room.air }, food: { earth: 0, local: 40 }, parts: { earth: 20, local: 0 } },
      materials: { ...c.materials, fuel: 300 },
      ...(c.lake ? { lake: { ...c.lake, next: 1e6, nextBlip: 1e6 } } : {}),
    };
    const rules = withTowns(d, s);
    placeAll(rules, worldOf(rules, id), s.colonies[id]);
  }
  for (const m of Object.values(s.colonies).flatMap(c => c.machines)) m.arrived = month - 5;
  return s;
};
const START: Action = { do: 'silence', on: true };
const silent = (d: GameData = mute, s = worlds(d)) => apply(d, s, START);
const food = (s: GameState, id: string) => s.colonies[id].stores.food.earth + s.colonies[id].stores.food.local;

describe('before Earth falls silent', () => {
  test('it needs the first test, five worlds and enough people', () => {
    const s = worlds();
    expect(silenceNeeds(mute, s).map(n => n.ok)).toEqual([true, true, true]);
    expect(whyNot(mute, s, START)).toBeNull();
    const nobody = copyGame(s);
    nobody.colonies.kraken.people = 0;
    expect(settled(mute, nobody)).toHaveLength(4);
    expect(whyNot(mute, nobody, START)).toMatch(/4 of 5 worlds/);
    expect(whyNot(mute, { ...s, passed: [] }, START)).toBeTruthy();
    expect(whyNot(mute, { ...s, colonies: { ...s.colonies, mars: { ...s.colonies.mars, people: 30 } } }, START)).toMatch(/of 150 people/);
  });
  test('not with debts, with a card on the table or with an explorer on the way', () => {
    const s = worlds();
    expect(whyNotSilence(mute, { ...s, cash: -1 }, true)).toMatch(/owe/);
    expect(whyNotSilence(mute, { ...s, card: { id: silence.after, who: null } }, true)).toMatch(/Decide/);
    expect(whyNotSilence(mute, { ...s, voyages: [{} as never] }, true)).toMatch(/explorer/);
  });
  test('the balance sheet counts every town, and knows that supply ships will not come', () => {
    const s = worlds();
    const rows = chainNow(mute, s);
    expect(rows.map(r => r.good)).toEqual(Object.keys(silence.fleet.unit));
    const meals = rows.find(r => r.good === 'food')!;
    expect(meals.places.map(p => p.id).sort()).toEqual(['ceres', 'kraken', 'mars', 'moon', 'venusSky']);
    expect(meals.places.filter(p => p.makes > 0).map(p => p.id)).toEqual(['mars']);
    expect(meals.need).toBeCloseTo(meals.places.reduce((n, p) => n + p.need, 0), 0);
    expect(meals.makes).toBeGreaterThan(meals.need);
  });
  test('filling every store does just that, for the price it says', () => {
    const s = worlds();
    const price = fillPrice(mute, s);
    expect(price).toBeGreaterThan(5);
    const full = apply(mute, s, { do: 'fillUp' });
    expect(full.cash).toBeCloseTo(s.cash - price, 1);
    expect(fillPrice(mute, full)).toBe(0);
    for (const id of Object.keys(AWAY)) expect(food(full, id)).toBeCloseTo(worldOf(rulesFor(mute, full, id), id).stores.food, 3);
  });
  test('mayors who get ready grow food on the home world for everybody else, and nobody does without the switch', () => {
    const s = worlds(mute, { ...LARDER, greenhouse: 6 });
    s.mayors = { mars: { ...newGame(mute, 'a').mayors.mars, style: data.mayors.styles[0].id, budget: 200 } as never };
    expect(forOthers(mute, s, 'mars')).toEqual({});
    const ready = apply(mute, s, { do: 'getReady', on: true });
    const share = forOthers(mute, ready, 'mars').food;
    const others = chainNow(mute, ready).find(r => r.good === 'food')!.places.filter(p => p.id !== 'mars').reduce((n, p) => n + p.need, 0);
    expect(share).toBeCloseTo(others, 0);
    expect(forOthers(mute, ready, 'moon')).toEqual({});
  });
  test('"What now?" speaks of it, and it is a big goal', () => {
    const s = worlds();
    expect(needsYou(mute, s).some(n => n.id === 'silence')).toBe(true);
    expect(needsYou(mute, { ...s, silences: [{ won: true } as never] }).some(n => n.id === 'silence')).toBe(false);
  });
});

describe('while Earth is silent', () => {
  test('money and confidence stand still, and nobody goes bankrupt', () => {
    let s = silent();
    const { cash } = s;
    const { confidence } = s.investors;
    s = go(mute, s, 20);
    expect([s.cash, s.investors.confidence, s.outcome]).toEqual([cash, confidence, null]);
  });
  test('Earth answers no decision, and everything in the towns goes on', () => {
    const s = silent();
    const no: Action[] = [{ do: 'buildPad' }, { do: 'askInvestors' }, { do: 'launch', world: 'mars', ships: [{ design: s.designs[0].id, load: { settler: 2 } }] }, { do: 'fillUp' }, { do: 'freighter' }];
    for (const a of no) expect(whyNot(mute, s, a), a.do).toMatch(/Earth/);
    expect(whyNot(mute, s, { do: 'townRule', world: 'mars', rule: data.townRules[0].id, option: data.townRules[0].options.find(o => o.id !== s.colonies.mars.rules[data.townRules[0].id])!.id })).toBeNull();
  });
  test('whatever waits for Earth waits exactly as long as the silence', () => {
    const d = change(x => { quiet(x); x.silence.story = []; x.silence.months = 12; x.silence.deadAt = 11; x.silence.deadCard = x.silence.after; });
    const s = worlds(d);
    s.pads = [{ id: 1, readyMonth: s.month + 7, job: null }, { id: 2, readyMonth: 0, job: null }];
    s.nextCrisis = s.month + 9;
    const after = go(d, silent(d, s), 12);
    expect(after.silence).toBeNull();
    expect(after.pads[0].readyMonth).toBe(s.pads[0].readyMonth + 12);
    expect(after.nextCrisis).toBe(s.nextCrisis + 12);
    expect(after.waited).toBe(12);
  });
  test('the fleet does exactly what the screen says', () => {
    let s = silent();
    let moved = 0;
    for (let i = 0; i < 12; i++) {
      const now = copyGame(s);
      // The rules run a month first, and then the fleet flies. So look at the stores just before it does.
      s = advance(mute, s);
      const sent = Object.values(s.colonies).reduce((n, c) => n + Object.values(c.shipped ?? {}).filter(x => x > 0).reduce((a, b) => a + b, 0), 0);
      const given = Object.values(s.colonies).reduce((n, c) => n - Object.values(c.shipped ?? {}).filter(x => x < 0).reduce((a, b) => a + b, 0), 0);
      expect(sent).toBeCloseTo(given, 1);
      moved += sent;
      expect(now.silence).not.toBeNull();
    }
    expect(moved).toBeGreaterThan(200);
  });
  test('a plan never brings more than its ships carry, and burns fuel for every ship that flies', () => {
    const s = silent();
    const orders: Record<string, number>[] = [{ moon: 1 }, { ceres: 2, kraken: 1 }, { venusSky: 3, moon: 2 }];
    for (const at of orders) {
      const now = { ...s, fleet: { ...s.fleet, auto: false, at } };
      const plan = fleetPlan(mute, now);
      const loads = loadsNow(mute, now);
      for (const stop of plan.stops) {
        const used = Object.entries(stop.brings).reduce((n, [g, x]) => n + x / silence.fleet.unit[g], 0);
        expect(used).toBeLessThanOrEqual((at[stop.world] ?? 0) * loads[stop.world] + 0.02);
      }
      const flying = plan.stops.reduce((n, x) => n + x.busy, 0);
      expect(Object.values(plan.burns).reduce((a, b) => a + b, 0)).toBeCloseTo(flying * silence.fleet.fuel.each, 3);
    }
  });
  test('without fuel nobody flies', () => {
    const s = silent();
    for (const c of Object.values(s.colonies)) c.materials = { ...c.materials, fuel: 0 };
    const plan = fleetPlan(mute, s);
    expect(plan.moves).toEqual([]);
    expect(plan.dry).toBeGreaterThan(0);
    expect(needsYou(mute, s)[0].id).toBe('dry');
  });
  test('nobody gives away what the rule says they keep', () => {
    for (const k of silence.fleet.keeps) {
      const s = silent();
      s.fleet = { ...s.fleet, keeps: k.id };
      const plan = fleetPlan(mute, s);
      const given = plan.moves.filter(m => m.from === 'mars' && m.good === 'food').reduce((n, m) => n + m.amount, 0);
      const need = chainNow(mute, s).find(r => r.good === 'food')!.places.find(p => p.id === 'mars')!.need;
      expect(given).toBeLessThanOrEqual(Math.max(0, food(s, 'mars') - need * k.months) + 0.01);
    }
  });
  test('a world that grows enough for everybody keeps everybody alive', () => {
    const s = silent();
    const people = everybody(s);
    const over = go(mute, s, silence.months);
    expect(over.silence).toBeNull();
    expect(over.silences[0]).toMatchObject({ won: true, lost: [], of: people, called: false });
    expect(over.silences[0].alive).toBeGreaterThanOrEqual(aliveNeeded(mute, people));
  });
  test('without freighters the far worlds starve, and the test is not passed', () => {
    const s = worlds();
    s.fleet = { ...s.fleet, ships: 0 };
    expect(lineShips(mute, s)).toBe(0);
    const over = go(mute, silent(mute, s), silence.months);
    expect(over.silences[0].won).toBe(false);
    expect(over.silences[0].lost.length).toBeGreaterThan(0);
    expect(over.outcome).toBeNull();
    expect(whyNot(mute, over, START)).toBeTruthy();
  });
  test('people miss Earth a little more every few months, up to a limit', () => {
    const s = silent();
    const at = (n: number) => homesickNow(mute, { ...s, month: s.month + n });
    expect(at(0)).toBe(0);
    expect(at(silence.longing.everyMonths)).toBe(1);
    expect(at(59)).toBeLessThanOrEqual(silence.longing.most);
  });
  test('old walls are mended with spare parts, not with money', () => {
    const s = silent();
    s.colonies.mars.worn = 60;
    const parts = (x: GameState) => x.colonies.mars.stores.parts.earth + x.colonies.mars.stores.parts.local;
    const tonnes = Math.max(1, Math.round(renovationPrice(mute, s.colonies.mars) * silence.renovate.eachMillion));
    const done = apply(mute, s, { do: 'renovate', world: 'mars' });
    expect(parts(s) - parts(done)).toBeCloseTo(tonnes, 3);
    expect(done.cash).toBe(s.cash);
  });
  test('a special trip brings a building made from kits, and the ship is away meanwhile', () => {
    const s = silent();
    s.colonies.moon.materials = { ...s.colonies.moon.materials, [silence.fleet.trip.of]: 60 };
    const kit = data.cargo.find(c => c.id === 'iceMelter')!;
    const ship: Action = { do: 'ferry', to: 'kraken', load: { [kit.id]: 1 } };
    expect(whyNot(mute, s, ship)).toBeNull();
    const away = apply(mute, s, ship);
    expect(freightersHome(mute, away)).toBe(freightersHome(mute, s) - 1);
    expect(away.colonies.moon.materials[silence.fleet.trip.of]).toBe(60 - kit.tonnes);
    const there = go(mute, away, worldOf(mute, 'kraken').travelMonths);
    expect(there.colonies.kraken.machines.filter(m => m.cargo === kit.id)).toHaveLength(2);
    expect(freightersHome(mute, there)).toBe(freightersHome(mute, s));
    expect(whyNot(mute, s, { do: 'ferry', to: 'kraken', load: { reactor: 1 } })).toBeTruthy();
  });
});

describe('the story of the silence', () => {
  test('the line goes dead once, and then nobody can call the test off', () => {
    let s = silent(still);
    expect(s.card?.id).toBe(silence.story[0].card);
    s = apply(still, s, { do: 'choose', option: 0 });
    expect(whyNot(still, s, { do: 'silence', on: false })).toBeNull();
    const called = apply(still, s, { do: 'silence', on: false });
    expect(called.silence).toBeNull();
    expect(called.silences[0]).toMatchObject({ called: true, won: false });
    expect(called.investors.confidence).toBe(Math.max(0, s.investors.confidence - silence.callCosts));
    s = go(still, s, silence.deadAt);
    expect(s.silence!.dead).toBe(true);
    expect(s.card?.id).toBe(silence.deadCard);
    expect(whyNot(still, s, { do: 'silence', on: false })).toMatch(/Nobody answers/);
  });
  test('when it is over Earth calls, and its card changes something for ever', () => {
    let s = silent();
    for (let i = 0; i < silence.months; i++) {
      if (s.card) s = apply(mute, s, { do: 'choose', option: 1 });
      s = advance(mute, s);
    }
    expect(s.silence).toBeNull();
    expect(s.card?.id).toBe(silence.after);
    const { options } = data.choices.find(c => c.id === silence.after)!;
    options.forEach((o, i) => {
      expect(o.now?.effects?.length, o.label).toBeGreaterThan(0);
      expect(o.now?.months, o.label).toBeUndefined();
      const problem = whyNot(mute, s, { do: 'choose', option: i });
      if (!o.needs) expect(problem).toBeNull();
    });
  });
  test('its cards come only now, cost no money, and the last answer is always possible', () => {
    const cards = data.choices.filter(c => c.silent);
    expect(cards.length).toBeGreaterThan(12);
    for (const c of cards) {
      expect(hasPicture(c.art), c.id).toBe(true);
      for (const o of c.options) expect(sureCash(o), c.id).toBe(0);
      expect(c.options[c.options.length - 1].needs, c.id).toBeUndefined();
    }
    const loud = change(d => d.choices.forEach(c => { if (!c.silent) c.often = 0; }));
    expect(go(loud, { ...newGame(loud, 'b'), nextCard: 2, coming: [] }, 30).card).toBeNull();
  });
  test('a laboratory gives good advice', () => {
    const s = silent();
    const card = data.choices.find(c => c.id === 'freighterQuiet')!;
    const o = card.options[0];
    const there = { ...s, card: { id: card.id, who: null } };
    expect(chanceOf(mute, there, o)).toBe(o.chance!.percent);
    there.colonies = { ...there.colonies, mars: { ...there.colonies.mars, machines: [...there.colonies.mars.machines, { ...there.colonies.mars.machines[0], id: 'mars/lab/1', cargo: 'lab', perks: '' }] } };
    expect(chanceOf(mute, there, o)).toBe(Math.min(97, o.chance!.percent + silence.advice.help));
  });
  test('freighters that are lost on a route come back when it is over', () => {
    const s = silent();
    s.trade = { ...s.trade, routes: [{ id: 1, ends: ['mars', 'moon'], level: 1, ready: 0 } as never] };
    s.fleet = { ...s.fleet, ships: 0 };
    const line = lineShips(mute, s);
    expect(line).toBeGreaterThan(0);
    const less = { ...s, fleet: { ...s.fleet, ships: -1 } };
    expect(allFreighters(mute, less)).toBe(line - 1);
    expect(apply(mute, less, { do: 'silence', on: false }).fleet.ships).toBe(0);
  });
});

describe('after the silence', () => {
  test('the freighters fly on, so a world that lives on them does not die when Earth calls', () => {
    // Ceres makes no air of its own any more, as if its machines had worn out in these years.
    const s = worlds();
    s.colonies.ceres.machines = s.colonies.ceres.machines.filter(m => cargoOf(mute, m.cargo).makes?.air === undefined);
    s.cash = 5000;
    expect(fleetFlies(s)).toBe(false);
    const over = { started: 240, ended: 300, won: true, called: false, real: true, worlds: [], lost: [], alive: 184, of: 184 };
    const people = s.colonies.ceres.people;
    const later = go(mute, { ...s, silences: [over] }, 14);
    expect(later.colonies.ceres.shipped?.air).toBeGreaterThan(0);
    expect(later.colonies.ceres.people).toBe(people);
    // Without them nobody there would live through these months.
    expect(go(mute, s, 14).colonies.ceres.people).toBe(0);
  });
  test('whoever calls Earth early keeps the freighters in the air too, and before the first silence none of them fly', () => {
    const s = worlds();
    expect(go(mute, s, 2).colonies.ceres.shipped).toBeUndefined();
    const called = apply(mute, go(mute, apply(mute, s, { do: 'silence', on: true }), 3), { do: 'silence', on: false });
    expect(fleetFlies(called)).toBe(true);
    expect(Object.values(go(mute, called, 1).colonies).some(c => c.shipped)).toBe(true);
  });
});

describe('the odds', () => {
  test('come from rehearsals that change nothing in the real game', () => {
    const s = worlds();
    const before = JSON.stringify(s);
    const r = trySilence(mute, s, 0);
    expect(JSON.stringify(s)).toBe(before);
    expect(r).toMatchObject({ won: true, lost: [], of: everybody(s) });
    expect(trySilence(mute, s, 0)).toEqual(r);
  });
  test('say which world was lost, and what it ran out of', () => {
    const s = worlds(mute, { ...LARDER, greenhouse: 5 });
    s.fleet = { ...s.fleet, ships: 0 };
    const r = trySilence(mute, s, 0);
    expect(r.won).toBe(false);
    expect(r.lost.some(l => l.good === 'food')).toBe(true);
  });
});

describe('the data, and old games', () => {
  test('every world gives something else to the others', () => {
    const { chain } = silence;
    expect(chain.map(x => x.world).sort()).toEqual(data.worlds.map(w => w.id).sort());
    expect(new Set(chain.map(x => x.gives)).size).toBe(chain.length);
    for (const x of chain) if ('running' in x.shows) for (const k of x.shows.running) expect(cargoOf(data, k).onlyTo ?? [x.world]).toContain(x.world);
  });
  test('a game from before the silence opens, with an empty fleet', () => {
    const { silence: _a, silences: _b, waited: _c, fleet: _d, ...old } = worlds(data);
    const s = openOld(data, old as unknown as GameState);
    expect([s.silence, s.silences, s.waited, s.fleet.ships]).toEqual([null, [], 0, 0]);
    expect(tryTo(data, s, START)).toBeTruthy();
  });
  test('a company that never falls silent plays as before', () => {
    const s = go(data, newGame(data, 'quiet'), 30);
    expect([s.silence, s.silences.length, s.waited]).toEqual([null, 0, 0]);
    expect(whyNot(data, s, START)).toBeTruthy();
    expect(bigGoal(data, s)?.title).not.toMatch(/Earth/);
    expect(bodyOf(worldOf(data, 'mars'))).toBe('mars');
  });
});

describe('what the screen says', () => {
  const link = (world: string) => silence.chain.find(x => x.world === world)!;
  const state = (s: GameState, world: string) => worldWorks(withTowns(mute, s), s, link(world), chainNow(mute, s));

  test('which worlds do their job today', () => {
    const s = worlds();
    expect(state(s, 'mars')).toBe('works');
    expect(state(s, 'ceres')).toBe('works');
    expect(state(s, 'europa')).toBe('nobody');
    // Venus is there for holidays, and has no hotel yet.
    expect(state(s, 'venusSky')).toBe('rests');
    const poor = worlds(mute, { ...LARDER, greenhouse: 2 });
    expect(state(poor, 'mars')).toBe('rests');
  });

  test('so many more greenhouses as it says really are enough', () => {
    const few = { ...LARDER, greenhouse: 4, habitat: 16, solarField: 24, workshop: 1 };
    const s = worlds(mute, few);
    const food = chainNow(mute, s).find(r => r.good === 'food')!;
    const more = wouldHelp(withTowns(mute, s), s, food)!;
    expect(more).toMatchObject({ cargo: 'greenhouse', world: 'mars' });
    expect(more.more).toBeGreaterThan(0);
    const then = worlds(mute, { ...few, greenhouse: 4 + more.more });
    const after = chainNow(mute, then).find(r => r.good === 'food')!;
    expect(after.makes).toBeGreaterThan(0.95 * after.need);
    // Whoever makes enough gets no advice.
    expect(wouldHelp(withTowns(mute, then), then, { ...after, makes: after.need })).toBeNull();
  });

  test('which machines will not live to the end, and nothing that lasts', () => {
    const s = worlds();
    const reactor = cargoOf(data, 'reactor').wearsOutAfterMonths!;
    for (const c of Object.values(s.colonies)) c.machines = c.machines.map(m => ({ ...m, arrived: s.month }));
    expect(reactor).toBeGreaterThan(silence.months);
    expect(wearsOutSoon(mute, s)).toEqual([]);
    const old = s.colonies.ceres.machines.find(m => m.cargo === 'reactor')!;
    old.arrived = s.month - reactor + silence.months - 1;
    expect(wearsOutSoon(mute, s)).toEqual([{ world: 'ceres', cargo: 'reactor', n: 1 }]);
    // It is gone before Earth speaks again, and not before its time.
    const gone = go(mute, apply(mute, s, { do: 'silence', on: true }), silence.months);
    expect(gone.colonies.ceres.machines.some(m => m.id === old.id)).toBe(false);
  });

  test('three big scenes: Earth hangs up, the line goes dead, and every telephone rings', () => {
    const s = worlds();
    const begun = apply(mute, s, { do: 'silence', on: true });
    expect(showFor(s, begun, 'big', false)).toMatchObject({ kind: 'silence', art: 'begins' });
    let now = begun;
    const seen: string[] = [];
    for (let m = 0; m < silence.months; m++) {
      const next = advance(mute, now);
      const show = showFor(now, next, 'big', false);
      if (show?.kind === 'silence') seen.push(`${m + 1} ${show.art}`);
      now = next.card ? apply(mute, next, { do: 'choose', option: mute.choices.find(c => c.id === next.card!.id)!.options.length - 1 }) : next;
    }
    expect(seen).toEqual([`${mute.silence.deadAt} dead`, `${silence.months} calls`]);
    // Whoever calls Earth themselves hears no telephone ring.
    expect(showFor(begun, apply(mute, begun, { do: 'silence', on: false }), 'big', false)).toBeNull();
  });

  test('the clock stops when something runs out, but not every month', () => {
    const poor = { ...worlds(), fleet: { ...worlds().fleet, ships: 0 } };
    let s = apply(mute, poor, { do: 'silence', on: true });
    const stops: number[] = [];
    const told: string[] = [];
    for (let m = 1; m <= silence.months - 1; m++) {
      const next = advance(mute, s);
      if (mustStop(mute, s, next)) stops.push(m);
      const seen = new Set(s.news);
      told.push(...next.news.filter(n => !seen.has(n)).map(n => n.title));
      s = next;
    }
    // Food is missing on the far worlds, and people die there. The player hears of it early, and then now and then.
    expect(told.some(x => x.startsWith('Food runs out'))).toBe(true);
    expect(told.some(x => x.includes('died'))).toBe(true);
    expect(stops.length).toBeGreaterThan(3);
    expect(stops.length).toBeLessThan(silence.months / 2);
    // Whoever has enough of everything hears nothing about it.
    const fine = go(mute, apply(mute, worlds(), { do: 'silence', on: true }), 20);
    expect(fine.news.filter(n => n.stop && /runs out|is short|died/.test(n.title))).toEqual([]);
  });

  test('the music changes only when nobody could call any more', () => {
    const s = apply(mute, worlds(), { do: 'silence', on: true });
    expect(moodOf(s, 'mars')).toBe('mars');
    expect(moodOf({ ...s, silence: { ...s.silence!, dead: true } }, 'mars')).toBe('unheard');
  });
});
