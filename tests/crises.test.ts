// Great crises: the warning, the year to get ready, the day they come, and what is left afterwards.
import { describe, expect, it } from 'vitest';
import {
  advance, apply, cardOf, cashAhead, checkData, crisisAhead, crisisHere, crisisOf, freePads, harmAt, hitAt, hungryWords, leaderPoints, needsYou, newGame, openOld, readiness, rulesFor, supplyBill, tryTo, whyNot, worldOf, atLevel,
  type CrisisNow, type GameData, type GameState,
} from '../src/sim';
import { calm, change, colony, go, town } from './helpers';

/** Only one kind of crisis, always, and nothing else that could change the numbers. */
const only = (id: string, edit: (d: GameData) => void = () => {}): GameData => {
  const d = structuredClone(calm);
  d.crises.first = 10;
  d.crises.list = d.crises.list.filter(c => c.id === id);
  d.crises.list[0].needs = [];
  d.crises.twists = [];
  edit(d);
  return d;
};
const now = (d: GameData, s: GameState, more: Partial<CrisisNow> = {}): CrisisNow => ({ id: d.crises.list[0].id, warned: s.month - 11, strikes: s.month + 1, twist: 0, force: 100, done: {}, leader: null, ends: null, hit: 0, ready: 0, grounds: false, closes: false, harm: null, worst: null, ...more });
const people = (s: GameState) => Object.values(s.colonies).reduce((n, c) => n + c.people, 0);
const moonCrew = (d: GameData, s: GameState, n = 20) => {
  s.colonies.moon = { ...s.colonies.moon, people: n, machines: [{ id: 'moon/habitat/1', cargo: 'habitat', arrived: 1, spot: 1, perks: '', outUntil: 0, hitBy: null, repair: null }, { id: 'moon/habitat/2', cargo: 'habitat', arrived: 1, spot: 2, perks: '', outUntil: 0, hitBy: null, repair: null }], stores: Object.fromEntries(d.goods.map(g => [g.id, { earth: g.id === 'parts' ? 10 : 3 * n, local: 0 }])) };
  return s;
};

describe('great crises', () => {
  it('warns a year before, and says when it comes', () => {
    const d = only('solarStorm');
    const before = go(d, newGame(d, 'a'), 8);
    expect(before.crisis).toBeNull();
    const s = advance(d, before);
    expect(s.month).toBe(10);
    expect(crisisAhead(s)?.strikes).toBe(22);
    expect(s.news.some(n => n.month === 10 && n.stop && n.title.includes('solar storm'))).toBe(true);
    expect(needsYou(d, s).some(n => n.where === 'crisis')).toBe(true);
    const later = go(d, s, 12);
    expect(crisisHere(later)).not.toBeNull();
    // The decision comes on the same day, so the clock stops once and not twice.
    expect(later.card?.id).toBe(crisisOf(d, 'solarStorm').card);
  });

  for (const kind of calm.crises.list) {
    it(`does what the screen has promised: ${kind.name}`, () => {
      const d = only(kind.id);
      // The first month of a ready-made town brings many firsts, and they move the confidence.
      const s = moonCrew(d, advance(d, town(110, 'a', d)));
      s.satellites = [1, 2, 3].map(i => ({ id: `s${i}`, build: {'job': 'phoneDish', 'power': 'smallPanels', 'orbit': 'lowOrbit'}, worksFrom: 1, endsMonth: 400 })) as unknown as GameState['satellites'];
      const plain = advance(d, s);
      s.crisis = now(d, s);
      const said = harmAt(d, plain, d.crises.list[0], hitAt(100, readiness(d, { ...plain, crisis: s.crisis })));
      const hit = advance(d, s);
      expect(hit.crisis!.harm).toEqual(said);
      expect(people(plain) - people(hit)).toBe(said.dead);
      expect(plain.satellites.length - hit.satellites.length).toBe(said.satellites);
      expect(Math.round(plain.cash - hit.cash)).toBe(said.cash);
      const stand = (x: GameState) => Object.values(x.colonies).flatMap(c => c.machines).length;
      expect(stand(plain) - stand(hit)).toBe(said.loses);
      const broken = (x: GameState) => Object.values(x.colonies).flatMap(c => c.machines).filter(m => m.repair).length;
      expect(broken(hit) - broken(plain)).toBe(said.breaks);
      expect(hit.crisis!.ends).toBe(hit.month + said.months);
    });

    it(`can be half met with money, science and a good leader alone: ${kind.name}`, () => {
      const begin = kind.measures.filter(m => !m.have).reduce((n, m) => n + m.points, 0);
      expect(begin + calm.crises.leaderPoints[2]).toBeGreaterThanOrEqual(60);
    });
  }

  it('does nothing to a company that is ready, and everybody is impressed', () => {
    const d = only('solarStorm');
    const s = town(110, 'a', d);
    s.investors = { ...s.investors, confidence: 40 };
    s.crisis = now(d, s, { done: Object.fromEntries(d.crises.list[0].measures.map(m => [m.id, { ready: s.month, paid: 0 }])) });
    d.crises.list[0].measures.forEach(m => delete m.have);
    const plain = advance(d, { ...s, crisis: null, nextCrisis: 1e9 });
    const after = advance(d, s);
    expect(after.crisis).toBeNull();
    expect(people(after)).toBe(people(plain));
    expect(after.crisesOver).toHaveLength(1);
    expect(after.investors.confidence).toBeGreaterThan(plain.investors.confidence);
    expect(after.card).toBeNull();
  });

  it('never kills everybody in a town', () => {
    const d = only('greatFever', x => { x.crises.list[0].blow.dead = 100; });
    const s = town(20, 'a', d);
    s.crisis = now(d, s, { force: 150 });
    expect(advance(d, s).colonies.mars.people).toBe(1);
  });

  it('counts what is begun only when it is finished, and not when it is too late', () => {
    const d = only('solarStorm');
    const s = town(110, 'a', d);
    s.crisis = now(d, s, { strikes: s.month + 6 });
    const cellar = d.crises.list[0].measures[0];
    const { cash } = s;
    const begun = apply(d, s, { do: 'prepare', measure: cellar.id });
    expect(begun.cash).toBeLessThan(cash);
    expect(readiness(d, begun)).toBe(readiness(d, s));
    expect(whyNot(d, begun, { do: 'prepare', measure: cellar.id })).toMatch(/already/);
    const done = go(d, begun, cellar.months!);
    expect(readiness(d, done)).toBeGreaterThanOrEqual(readiness(d, go(d, s, cellar.months!)) + cellar.points);
    expect(whyNot(d, { ...s, month: s.month + 3 }, { do: 'prepare', measure: cellar.id })).toMatch(/Too late/);
  });

  it('is led by somebody who leaves their job and gets it back', () => {
    const d = only('solarStorm');
    let s = town(110, 'a', d);
    s.crew = [{ id: 7, name: 'Ada', look: 1, skills: { engineer: 2 }, job: 'engineer', since: 1, flaw: d.crew.flaws[0].id, flying: false }] as unknown as GameState['crew'];
    s.crisis = now(d, s, { strikes: s.month + 7 });
    s = apply(d, s, { do: 'lead', person: 7 });
    expect(s.crew[0].job).toBeNull();
    expect(leaderPoints(d, s)).toBe(0);
    s = go(d, s, 3);
    expect(leaderPoints(d, s)).toBe(d.crises.leaderPoints[2] / 2);
    s = go(d, s, 4);
    expect(crisisHere(s)).not.toBeNull();
    expect(s.crew[0].job).toBe('engineer');
  });

  it('waits while Mars is alone, and nothing new is announced then', () => {
    const d = only('solarStorm');
    const s = town(110, 'a', d);
    const held = apply(d, { ...s, crisis: now(d, s, { strikes: s.month + 5 }) }, { do: 'hold', world: 'mars' });
    const later = go(d, held, 8);
    expect(later.crisis!.strikes - later.month).toBe(5);
    const quiet = go(d, apply(d, { ...s, nextCrisis: s.month + 2 }, { do: 'hold', world: 'mars' }), 8);
    expect(quiet.crisis).toBeNull();
  });

  it('gives the gold back when it is over, for more than it cost', () => {
    const d = only('moneyCrash');
    const s = town(110, 'a', d);
    s.crisis = now(d, s, { strikes: s.month + 1 });
    const gold = d.crises.list[0].measures.find(m => m.returns)!;
    const bought = apply(d, s, { do: 'prepare', measure: gold.id });
    const { paid } = bought.crisis!.done[gold.id];
    let x = advance(d, bought);
    expect(whyNot(d, x, { do: 'askInvestors' })).toMatch(/banks are shut/);
    tryTo(d, x, { do: 'choose', option: cardOf(d, x.card!.id).options.length - 1 });
    x = go(d, x, d.crises.list[0].months - 1);
    const end = advance(d, x);
    expect(end.crisis).toBeNull();
    expect(end.money.some(l => l.label.startsWith(gold.name) && l.amount === Math.round(paid * gold.returns! * 100) / 100)).toBe(true);
  });

  it('forgets a decision about a crisis that is over', () => {
    const d = only('solarStorm');
    const s = town(110, 'a', d);
    s.coming = [{ month: s.month + 1, card: d.crises.list[0].card, who: null, says: '', crisis: 'solarStorm' }];
    s.nextCrisis = 1e9;
    expect(advance(d, s).card).toBeNull();
  });
});

describe('a year on the ground', () => {
  const d = only('yearOnGround');
  const start = () => moonCrew(d, { ...town(110, 'a', d), pads: newGame(d, 'a').pads.map(p => ({ ...p, readyMonth: 1 })) });

  it('keeps every rocket on Earth, and lets the ships of other worlds fly', () => {
    const s = start();
    s.crisis = now(d, s);
    const x = advance(d, s);
    expect(x.crisis!.grounds).toBe(true);
    expect(freePads(x)).toHaveLength(0);
    expect(rulesFor(d, x, 'moon').settings.pads.open).toBe(0);
    const design = x.designs.find(y => y.build.legs !== 'noLegs')!.id;
    const launch = (from?: string) => whyNot(d, x, { do: 'launch', world: 'moon', ships: [{ design, load: { solarField: 1 }, ...(from ? { from } : {}) }] });
    expect(launch()).toMatch(/Nobody may launch/);
    // A ship from another world is not stopped by it, but by the yard that it does not have.
    expect(launch('moon')).not.toMatch(/Nobody may launch/);
    expect(freePads(go(d, x, 30)).length).toBeGreaterThan(0);
  });

  it('gives everybody who waits for a rocket more time', () => {
    const s = start();
    s.pads[0].job = { kind: 'mission', mission: d.missions[0].id, rocket: { name: 'A', paint: 1, build: newGame(d, 'a').designs[0].build }, risk: 0, paid: 1, toCome: 5, cost: 1, signed: s.month - 2, endsMonth: s.month + 1 } as GameState['pads'][number]['job'];
    s.goal = { id: d.investors.goals.list[0].id, target: 1e6, from: 0, since: s.month, due: s.month + 5 };
    s.crisis = now(d, s);
    const x = advance(d, s);
    expect(x.pads[0].job!.endsMonth).toBe(x.crisis!.ends);
    expect(x.goal!.due).toBe(s.month + 5 + x.crisis!.harm!.months);
  });

  it('is part of what the screen says about the coming year', () => {
    const s = start();
    s.crisis = now(d, s);
    let x = advance(d, s);
    tryTo(d, x, { do: 'choose', option: 2 });
    // Every crew has enough in store, so that nothing changes but the ships.
    x.colonies.moon.stores = Object.fromEntries(d.goods.map(g => [g.id, { earth: 5000, local: 0 }]));
    const first = cashAhead(d, x).eachMonth;
    const { cash } = x;
    x = advance(d, x);
    expect(x.lastMoney.some(l => l.label === 'Small jobs on empty pads' && l.amount > 0)).toBe(false);
    expect(Math.abs(x.cash - cash - first)).toBeLessThan(0.05);
  });

  it('stops the supply ship, and full stores keep the crew alive', () => {
    const s = start();
    s.crisis = now(d, s);
    const alone = advance(d, s);
    expect(supplyBill(rulesFor(d, alone, 'moon'), worldOf(rulesFor(d, alone, 'moon'), 'moon'), alone.colonies.moon, alone.month)).toBe(0);
    expect(hungryWords(d, alone, alone.crisis!.ends! - alone.month)).toHaveLength(1);
    expect(needsYou(d, alone).some(n => n.urgent && n.world === 'moon' && n.id.startsWith('short'))).toBe(true);
    const wait = (x: GameState) => {
      tryTo(d, x, { do: 'choose', option: 2 });
      return go(d, x, d.crises.list[0].months - 1);
    };
    expect(wait(alone).colonies.moon.people).toBe(0);
    const stores = d.crises.list[0].measures.find(m => m.fills)!;
    const ready = advance(d, { ...start(), crisis: { ...now(d, s), done: { [stores.id]: { ready: s.month, paid: 1 } } } });
    expect(hungryWords(d, ready, ready.crisis!.ends! - ready.month)).toHaveLength(0);
    expect(wait(ready).colonies.moon.people).toBe(20);
  });
});

describe('crises and the rest of the game', () => {
  it('are weaker on Easy and stronger on Hard', () => {
    const times = ['easy', 'normal', 'hard'].map(l => atLevel(calm, l).crises.force.times);
    expect(times[0]).toBeLessThan(times[1]);
    expect(times[2]).toBeGreaterThan(times[1]);
  });

  it('come to a game that was saved before there were any, but not at once', () => {
    const s = newGame(calm, 'a') as unknown as Record<string, unknown>;
    for (const k of ['crisis', 'nextCrisis', 'crisesOver']) delete s[k];
    const d = change(() => {});
    const opened = openOld(d, { ...(s as unknown as GameState), month: 200 });
    expect(opened.crisis).toBeNull();
    expect(opened.crisesOver).toEqual([]);
    expect(opened.nextCrisis).toBeGreaterThan(205);
  });

  it('are checked for mistakes in the data file', () => {
    const wrong = change(d => { d.crises.list[0].card = 'nothing'; d.crises.list[1].measures = d.crises.list[1].measures.slice(0, 2); });
    expect(checkData(wrong).filter(x => x.startsWith('crises.json'))).toHaveLength(2);
    expect(colony(1, {})).toBeTruthy();
  });
});
