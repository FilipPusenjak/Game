import { describe, expect, test } from 'vitest';
import {
  advance, apply, bestRocket, freeForWindow, freePads, gameData as data, monthName, newGame, replay, researchMonths, rocketStats, rulesFor, satelliteIncome, satelliteStats, skip, whyNot, windowOpen,
  type GameState, type Move,
} from '../src/sim';
import { byHand, calm, change } from './helpers';

const wait = (s: GameState, months: number) => {
  for (let i = 0; i < months; i++) s = advance(data, s);
  return s;
};

describe('the calendar', () => {
  test('starts in May 2030 and opens a Mars window every 26 months', () => {
    expect(monthName(data, 1)).toBe('May 2030');
    const open = Array.from({ length: 100 }, (_, i) => i + 1).filter(m => windowOpen(data.worlds[0], m));
    expect(open).toEqual([10, 36, 62, 88]);
    expect(open.map(m => monthName(data, m))).toEqual(['February 2031', 'April 2033', 'June 2035', 'August 2037']);
  });
});

/** A game with these offers open and nothing else, so that a check knows what it signs. */
const offering = (missions: string[], pay = 100): GameState => ({ ...newGame(byHand, 'a'), offers: missions.map((mission, i) => ({ id: `o${i}`, place: i + 1, mission, pay, until: 99 })) });
const LIGHT = { nose: 'slimNose', tank: 'shortTank', engines: 'kerosene', shield: 'noShield', legs: 'noLegs' };

describe('missions', () => {
  test('pay half at once and half when the rocket has flown, and then the pad is free', () => {
    let s = offering(['phoneSatellites']);
    const { price } = rocketStats(calm, s, s.designs[2].build);
    s = apply(calm, s, { do: 'fly', offer: 'o0', design: 3 });
    expect(s.cash).toBe(250 + 50 - price);
    expect(s.pads[1].job).toMatchObject({ kind: 'mission', toCome: 50, endsMonth: 13 });
    expect(s.offers).toHaveLength(0);
    s = { ...s, month: 12 };
    s = advance(calm, s);
    expect(s.pads[1].job).toBeNull();
    expect(s.money.find(l => l.label === 'Customers')!.amount).toBe(90); // this job and the one from the start
  });
  test('fly only on a rocket that has everything they ask for', () => {
    let s = offering(['stationRoom', 'moonTourists', 'governmentAstronauts', 'moonLander']);
    const no = (offer: string, design: number) => whyNot(data, s, { do: 'fly', offer, design });
    expect(no('o0', 3)).toMatch(/Sparrow does not fit\. It needs: a wide nose/);
    expect(no('o0', 2)).toBeNull();
    expect(no('o1', 2)).toMatch(/8 seats/);
    expect(no('o1', 1)).toBeNull();
    expect(no('o3', 3)).toMatch(/carries 45 t, landing legs/);
    s = apply(data, s, { do: 'design', id: 4, name: 'New', paint: 0, build: { ...s.designs[0].build, tank: 'shortTank' } });
    expect(no('o2', 4)).toMatch(/every part well tried/);
  });
  test('a lost rocket costs the second half and some confidence, and more if people were on board', () => {
    const doomed = change(d => { d.rocketParts.forEach(p => (p.risk = 100)); d.missions.forEach(m => delete m.fit.mostRisk); });
    for (const [mission, design, points] of [['phoneSatellites', 3, 5], ['moonTourists', 1, 15]] as const) {
      let s = apply(doomed, offering([mission]), { do: 'fly', offer: 'o0', design });
      const cash = s.cash;
      s.month = s.pads[1].job!.endsMonth - 1;
      s = advance(doomed, s);
      expect(s.investors.log.some(l => l.points === -points)).toBe(true);
      expect(s.money.find(l => l.label === 'Customers')?.amount ?? 0).toBe(s.pads[0].job ? 0 : 40);
      expect(s.cash).toBeLessThan(cash + 41);
      expect(s.flown.kerosene).toBeGreaterThanOrEqual(3);
    }
  });
  test('calling one off means giving the money back', () => {
    let s = apply(data, offering(['phoneSatellites']), { do: 'fly', offer: 'o0', design: 3 });
    const before = s.cash;
    s = apply(data, s, { do: 'callOff', pad: 2 });
    expect(before - s.cash).toBe(50);
    expect(s.pads[1].job).toBeNull();
    expect(s.investors.confidence).toBe(57);
  });
  test('three offers are always open, all different, and each says honestly if the pad is back for the window', () => {
    let s: GameState = { ...newGame(byHand, 'q'), cash: 1e6 };
    for (let i = 0; i < 60; i++) {
      expect(new Set(s.offers.map(o => o.mission)).size).toBe(3);
      for (const o of s.offers) expect(o.until).toBeGreaterThanOrEqual(s.month);
      s = advance(data, s);
    }
    s = { ...offering(['spaceTelescope', 'rushJob']), month: 11 };
    expect(s.offers.map(o => freeForWindow(data, s, o))).toEqual([true, true]);
    s.month = 20;
    expect(s.offers.map(o => freeForWindow(data, s, o))).toEqual([false, true]);
  });
  test('the best rocket is the one that leaves the most money', () => {
    const s = apply(data, offering(['phoneSatellites']), { do: 'design', id: 4, name: 'Light', paint: 0, build: LIGHT });
    expect(bestRocket(data, s, s.offers[0])!.design.name).toBe('Light');
  });
  test('flying a new part makes it safer', () => {
    let s = apply(calm, offering(['phoneSatellites']), { do: 'design', id: 4, name: 'Light', paint: 0, build: LIGHT });
    const before = rocketStats(data, s, LIGHT).risk;
    s = apply(calm, s, { do: 'fly', offer: 'o0', design: 4 });
    s.month = 12;
    s = advance(calm, s);
    expect(rocketStats(data, s, LIGHT).risk).toBeLessThan(before);
  });
});

describe('satellites', () => {
  const phones = { job: 'phoneDish', power: 'bigPanels', orbit: 'lowOrbit' };
  test('take a pad for three months, then earn until they wear out', () => {
    let s = apply(calm, newGame(calm, 'a'), { do: 'satellite', build: phones, design: 3 });
    expect(s.pads[1].job?.kind).toBe('satellite');
    s = wait(s, 3);
    expect(satelliteIncome(data, s)).toBe(satelliteStats(data, phones).earns);
    s = wait({ ...s, cash: 1e5 }, 48);
    expect(s.satellites).toHaveLength(0);
  });
  test('the second of a kind earns less, and a different one does not', () => {
    const at = (id: number, job: string) => ({ id, build: { ...phones, job }, worksFrom: 1, endsMonth: 99 });
    const s = { ...newGame(data, 'a'), satellites: [at(1, 'phoneDish'), at(2, 'phoneDish'), at(3, 'earthCamera')] };
    const one = satelliteStats(data, phones).earns;
    expect(satelliteIncome(data, s)).toBeCloseTo(one + one * 0.75 + satelliteStats(data, { ...phones, job: 'earthCamera' }).earns, 1);
  });
  test('a high orbit takes a stronger rocket', () => {
    const s = { ...newGame(data, 'a'), cash: 1000 };
    const high = { job: 'phoneDish', power: 'tinyReactor', orbit: 'highOrbit' };
    expect(whyNot(data, s, { do: 'satellite', build: high, design: 3 })).toMatch(/Sparrow carries 40 t\. This satellite needs 53 t/);
    expect(whyNot(data, s, { do: 'satellite', build: high, design: 2 })).toBeNull();
  });
  test('a telescope speeds up research, and a weather watch softens dust storms', () => {
    const with_ = (job: string) => ({ ...newGame(data, 'a'), satellites: [{ id: 1, build: { ...phones, job }, worksFrom: 1, endsMonth: 99 }] });
    const tech = data.technology[0];
    expect(researchMonths(data, with_('bigMirror'), tech)).toBeLessThan(tech.months);
    const storm = (s: GameState) => rulesFor(data, { ...s, events: [{ id: 'dustStorm', ends: 9 }] }, 'mars').cargo.find(c => c.id === 'solarField')!.exposedTimes;
    expect(storm(newGame(data, 'a'))).toBe(0.2);
    expect(storm(with_('marsWeather'))).toBe(0.5);
  });
});

describe('bankruptcy', () => {
  const broke = () => ({ ...newGame(data, 'a'), cash: -1, pads: [] });
  test('two months below zero is a warning, three is the end', () => {
    let s = wait(broke(), 2);
    expect(s.outcome).toBeNull();
    s = advance(data, s);
    expect(s.outcome?.kind).toBe('bankrupt');
    expect(whyNot(data, s, { do: 'buildPad' })).toBe('The game is over.');
  });
  test('you can never buy something you cannot pay for', () => {
    expect(whyNot(data, { ...newGame(data, 'a'), cash: 59 }, { do: 'buildPad' })).toMatch(/You need \$60M/);
  });
});

describe('luck and replays', () => {
  const phones = { job: 'phoneDish', power: 'bigPanels', orbit: 'lowOrbit' };
  const moves: Move[] = [
    { month: 1, action: { do: 'satellite', build: phones, design: 3 } },
    { month: 1, action: { do: 'buildPad' } },
  ];
  test('the same luck number and decisions give exactly the same game', () => {
    expect(replay(data, '77', moves, 40)).toEqual(replay(data, '77', moves, 40));
    expect(replay(data, '78', moves, 40)).not.toEqual(replay(data, '77', moves, 40));
  });
  test('one decision does not change unrelated luck', () => {
    const a = replay(byHand, '77', moves, 20);
    const b = replay(byHand, '77', moves.slice(0, 1), 20);
    expect(a.offers).toEqual(b.offers);
  });
  test('trying something never changes the game it was tried on', () => {
    const s = newGame(data, 'a');
    const copy = JSON.stringify(s);
    apply(data, s, { do: 'satellite', build: phones, design: 3 });
    advance(data, s);
    expect(JSON.stringify(s)).toBe(copy);
  });
});

describe('the sales office', () => {
  const months = (s: GameState, n: number) => {
    const free: number[] = [];
    for (let i = 0; i < n; i++) {
      s = advance(calm, s);
      free.push(freePads(s).length);
    }
    return { s, free };
  };
  const start = (): GameState => ({ ...newGame(calm, 'o'), cash: 900, pads: [1, 2, 3, 4].map(id => ({ id, readyMonth: 1, job: null })) });
  test('fills the pads by itself, leaves the ones you keep, and takes a little of the pay', () => {
    const s = apply(calm, start(), { do: 'office', keep: { now: 1, window: 2 } });
    expect(freePads(s).length).toBeGreaterThanOrEqual(1);
    const job = s.pads[0].job;
    if (job?.kind !== 'mission') throw new Error('It took no job.');
    const pay = start().offers.find(o => o.mission === job.mission)!.pay;
    expect(job.paid + job.toCome).toBeCloseTo(pay * (1 - calm.settings.missions.officeFeePercent / 100), 0);
    const { free } = months(s, 60);
    expect(Math.min(...free)).toBeGreaterThanOrEqual(1);
  });
  test('has the pads you asked for free in the month of the window', () => {
    for (const luck of ['a', 'b', 'c', 'd']) {
      const s = months(apply(calm, { ...start(), luck }, { do: 'office', keep: { now: 0, window: 3 } }), 35).s;
      expect(windowOpen(data.worlds[0], s.month)).toBe(true);
      expect(freePads(s).length).toBeGreaterThanOrEqual(3);
    }
  });
  test('lets the clock run on, because no job needs you', () => {
    const s = apply(calm, start(), { do: 'office', keep: { now: 0, window: 2 } });
    const { news } = months(s, 30).s;
    expect(news.filter(n => n.stop && /New customer|done$/.test(n.title))).toEqual([]);
    expect(news.some(n => /done$/.test(n.title))).toBe(true);
  });
});

test('skip stops when a job is done, long before anything else', () => {
  const s = skip(data, newGame(data, 'a'));
  expect(s.month).toBeLessThanOrEqual(9);
  expect(s.news.length).toBeGreaterThan(0);
});
