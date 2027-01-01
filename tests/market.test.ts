// Rare metals: digging them, bringing them home, selling them, and buying the company back from its investors.
import { describe, expect, test } from 'vitest';
import {
  advance, apply, cashAhead, freightPlan, gameData as data, investorOffer, marketOpen, metals, mayKeep, needsYou, newGame, openOld, ownsItself, partPrice, payoutOn, priceNow, rulesFor, sale, usualPrice, veinAt, whyNot, windowOpen, withTowns, worldOf,
  type Action, type GameData, type GameState,
} from '../src/sim';
import { calm, change, crate, go, town } from './helpers';

/** No news, and prices that only move when somebody sells. */
const quiet: GameData = structuredClone(calm);
quiet.market.news.first = 1e9;
for (const m of metals(quiet)) m.sells!.swing = 0;
const { buyOut } = quiet.investors;
const VEIN = worldOf(quiet, 'mars').vein!.of;

const passed = (cash = 3000, d: GameData = quiet): GameState => {
  const s = town(110, 'a', d);
  s.cash = cash;
  s.passed = [{ world: 'mars', month: 180, alive: 110, of: 112 }];
  return s;
};
/** A passed town with a mine on a plain square and enough people to run it. */
const mining = (d: GameData = quiet): GameState => {
  const s = passed(3000, d);
  const c = s.colonies.mars;
  const spot = c.map.findIndex((g, i) => g === d.terrain[0].id && !c.machines.some(m => m.spot === i));
  c.machines = [...c.machines, { ...crate('rareMine', 1, spot), arrived: 170 }];
  return s;
};
const stocked = (list: Record<string, number>, d: GameData = quiet): GameState => {
  const s = passed(3000, d);
  s.market.stock = { ...s.market.stock, ...list };
  return s;
};
const sell = (ore: string, tonnes: number): Action => ({ do: 'sell', ore, tonnes });
const rule = (ore: string, r: 'hand' | 'good' | 'always'): Action => ({ do: 'sellRule', ore, rule: r });

describe('digging', () => {
  test('nobody hears of metal before the Mars test', () => {
    const s = town();
    expect(marketOpen(quiet, s)).toBe(false);
    expect(whyNot(quiet, s, sell('gold', 1))).toMatch(/not open/);
    expect(whyNot(quiet, s, { do: 'buyPart' })).toMatch(/Needs/);
    const later = go(quiet, s, 6);
    expect(later.market.past).toEqual({});
  });
  test('a mine brings up the metal of its town, until its vein is empty', () => {
    const s = mining();
    const m = s.colonies.mars.machines.find(x => x.cargo === 'rareMine')!;
    const after = go(quiet, s, 1);
    expect(after.colonies.mars.materials[VEIN]).toBeGreaterThan(0);
    expect(after.colonies.mars.dug[m.spot!]).toBe(1);
    expect(s.colonies.mars.dug[m.spot!]).toBeUndefined();
    const vein = veinAt(quiet, after.colonies.mars, m)!;
    after.colonies.mars.dug = { [m.spot!]: vein.of };
    after.colonies.mars.materials[VEIN] = 0;
    const empty = go(quiet, after, 1).colonies.mars.materials[VEIN];
    const { thenTimes } = quiet.cargo.find(k => k.id === 'rareMine')!.digsVein!;
    expect(empty / after.colonies.mars.dug[m.spot!]).toBeLessThan(1);
    expect(empty).toBeCloseTo((go(quiet, s, 1).colonies.mars.materials[VEIN] - s.colonies.mars.materials[VEIN]) * thenTimes, 1);
  });
  test('every kind of land has a metal of its own, and no two have the same', () => {
    const veins = data.exploring.landforms.filter(f => f.town).map(f => f.town!.vein!.of);
    expect(new Set(veins).size).toBe(veins.length);
  });
  test('a new town gets the metal of the land it stands on', () => {
    const s = passed();
    const c = s.colonies.mars;
    c.land = c.land.map(x => ({ ...x, seen: true }));
    const formAt = (i: number) => quiet.exploring.landforms.find(f => f.id === c.land[i].form)!;
    const begin = (spot: number): Action => ({ do: 'found', world: 'mars', spot, name: 'Far Hill', job: null });
    const spot = c.land.findIndex((_, i) => !whyNot(quiet, s, begin(i)) && formAt(i).town!.vein!.of !== VEIN);
    const after = apply(quiet, s, begin(spot));
    expect(worldOf(withTowns(quiet, after), after.towns[0].id).vein).toEqual(formAt(spot).town!.vein);
  });
});

describe('the way home', () => {
  /** 60 t lie ready, in the month of a window */
  const ready = (ships: number): GameState => {
    const s = passed();
    s.colonies.mars.materials[VEIN] = 200;
    s.market.empties.mars = ships;
    return s;
  };
  const opensNext = (s: GameState) => {
    while (!windowOpen(worldOf(quiet, 'mars'), s.month + 1)) s = advance(quiet, s);
    return s;
  };
  test('empty ships take metal along when the window opens, and it lands months later', () => {
    const s = opensNext(ready(2));
    expect(s.market.coming).toEqual([]);
    const left = advance(quiet, s);
    const { eachShip, months } = worldOf(quiet, 'mars').freight!;
    expect(left.market.coming).toEqual([{ from: 'mars', lands: left.month + months, ships: 2, tonnes: { [VEIN]: 2 * eachShip } }]);
    expect(left.market.empties.mars).toBe(0);
    expect(left.colonies.mars.materials[VEIN]).toBeCloseTo(200 - 2 * eachShip, 3);
    const landed = go(quiet, left, months);
    expect(landed.market.stock[VEIN]).toBeCloseTo(2 * eachShip, 3);
    expect(landed.market.coming).toEqual([]);
  });
  test('without an empty ship nothing leaves Mars', () => {
    expect(advance(quiet, opensNext(ready(0))).market.coming).toEqual([]);
  });
  test('the dearest metal goes first', () => {
    const s = ready(1);
    s.colonies.mars.materials.iridium = 10;
    expect(freightPlan(quiet, s, 'mars', true)!.load[0].ore).toBe('iridium');
  });
  test('from Ceres it leaves every month, without waiting', () => {
    const s = passed();
    s.colonies.ceres.people = 14;
    s.colonies.ceres.materials.platinum = 20;
    const next = advance(quiet, s);
    const sent = next.market.coming.find(c => c.from === 'ceres')!;
    expect(sent.tonnes.platinum).toBe(worldOf(quiet, 'ceres').freight!.eachMonth);
    expect(sent.ships).toBe(0);
  });
});

describe('selling', () => {
  test('brings money and lowers the price, and time brings the price back', () => {
    const s = stocked({ gold: 40 });
    const before = priceNow(quiet, s, 'gold');
    const { millions, level } = sale(rulesFor(quiet, s), s.market, 'gold', 20);
    const after = apply(quiet, s, sell('gold', 20));
    expect(after.cash).toBeCloseTo(s.cash + millions, 4);
    expect(after.market.stock.gold).toBe(20);
    expect(after.market.level.gold).toBe(level);
    expect(millions).toBeLessThan(20 * before);
    expect(level).toBeLessThan(1);
    const later = go(quiet, after, 24).market.level.gold;
    expect(later).toBeGreaterThan(level + (1 - level) * 0.7);
    expect(later).toBeLessThanOrEqual(1);
  });
  test('two sales in a month bring the same as one large one', () => {
    const s = stocked({ cobalt: 30 });
    const [one, two] = [apply(quiet, s, sell('cobalt', 30)), apply(quiet, apply(quiet, s, sell('cobalt', 10)), sell('cobalt', 20))];
    expect(two.cash).toBeCloseTo(one.cash, 1);
  });
  test('selling one metal does not move another', () => {
    expect(apply(quiet, stocked({ gold: 40 }), sell('gold', 40)).market.level.iridium).toBe(1);
  });
  test('nobody can sell what is not there, or a strange amount', () => {
    const s = stocked({ gold: 5 });
    expect(whyNot(quiet, s, sell('gold', 6))).toMatch(/You have 5 t/);
    for (const n of [0, -3, NaN]) expect(whyNot(quiet, s, sell('gold', n))).not.toBeNull();
    expect(whyNot(quiet, s, sell('fuel', 1))).toMatch(/Nobody buys/);
  });
  test('the office sells by its rule, and takes its share', () => {
    const s = stocked({ gold: 60 });
    const [hand, good, always] = (['hand', 'good', 'always'] as const).map(r => advance(quiet, apply(quiet, s, rule('gold', r))));
    expect(hand.market.stock.gold).toBe(60);
    expect(always.market.stock.gold).toBe(0);
    expect(good.market.stock.gold).toBeGreaterThan(0);
    expect(good.market.stock.gold).toBeLessThan(60);
    const { commissionPercent } = quiet.market.office;
    const full = sale(quiet, s.market, 'gold', 60).millions;
    expect(always.lastMoney.find(l => /Metal sold by the office/.test(l.label))!.amount).toBeCloseTo((full * (100 - commissionPercent)) / 100, 1);
  });
  test('the forecast of cash counts what the office is going to sell', () => {
    const s = stocked({ gold: 30 });
    s.market.coming = [{ from: 'mars', lands: s.month + 3, ships: 1, tonnes: { gold: 25 } }];
    const [hand, always] = [s, apply(quiet, s, rule('gold', 'always'))];
    expect(cashAhead(quiet, always).eachMonth).toBeGreaterThan(cashAhead(quiet, hand).eachMonth);
  });
  test('news pull the price of one metal for a while', () => {
    const loud = structuredClone(quiet);
    loud.market.news.first = 1;
    loud.market.news.list = [{ ...data.market.news.list.find(n => n.ore === VEIN && n.times > 1)!, months: 6 }];
    const s = go(loud, mining(loud), 2);
    expect(s.market.news).toHaveLength(1);
    expect(s.market.level[VEIN]).toBeGreaterThan(1.1);
    expect(s.market.level.gold).toBe(1);
  });
  test('a crash on Earth halves every price', () => {
    const s = passed();
    const crash = data.crises.list.find(k => k.id === 'moneyCrash')!;
    s.crisis = { id: crash.id, warned: s.month - 12, strikes: s.month - 1, twist: 0, force: 100, done: {}, leader: null, ends: s.month + 10, hit: 1, ready: 0 } as GameState['crisis'];
    expect(usualPrice(rulesFor(quiet, s), 'gold')).toBeLessThan(usualPrice(quiet, 'gold') * 0.8);
  });
});

describe('buying the company back', () => {
  const buy: Action = { do: 'buyPart' };
  const rich = () => passed(9000);
  test('every part costs more than the one before, and investors take and give less', () => {
    const s = rich();
    s.investors.confidence = 80;
    const d = change(x => (x.investors.payout.sharePercent = 100));
    const after = apply(d, s, buy);
    expect(after.cash).toBe(s.cash - partPrice(d, s));
    expect(partPrice(d, after)).toBeGreaterThan(partPrice(d, s));
    expect(investorOffer(d, after)).toBeCloseTo(investorOffer(d, s) * (1 - 1 / buyOut.shares), 3);
    expect(payoutOn(d, after, 2000)).toBeCloseTo((2000 - mayKeep(d, s)) * (1 - 1 / buyOut.shares), 1);
  });
  test('after the last part nobody takes money, gives money or asks for anything', () => {
    const d = change(x => { x.investors.payout.sharePercent = 100; x.crises.first = 1e9; x.choices.forEach(c => (c.often = 0)); });
    let s = rich();
    for (let i = 0; i < buyOut.shares; i++) s = apply(d, s, buy);
    expect(ownsItself(d, s)).toBe(true);
    expect(whyNot(d, s, buy)).toMatch(/whole company/);
    expect(whyNot(d, s, { do: 'askInvestors' })).toMatch(/nobody left to ask/);
    expect(payoutOn(d, s, 5000)).toBe(0);
    s.cash = 5000;
    for (let i = 0; i < 27 && !s.outcome; i++) {
      s = advance(d, s);
      expect(s.suggested).toEqual([]);
      expect(s.lastMoney.some(l => /investors/i.test(l.label))).toBe(false);
    }
  });
  test('it costs what it says, and not a dollar less', () => {
    expect(whyNot(quiet, passed(20), buy)).toMatch(/It costs \$\d+M. You have \$20M/);
  });
});

describe('what waits', () => {
  const ids = (s: GameState) => needsYou(quiet, s).map(n => n.id.split('/')[0]);
  test('metal on Earth that nobody sells, and not when the office does it', () => {
    const s = stocked({ gold: 30 });
    expect(ids(s)).toContain('ore');
    expect(ids(apply(quiet, s, rule('gold', 'good')))).not.toContain('ore');
    expect(ids(stocked({ gold: 1 }))).not.toContain('ore');
  });
  test('an empty mine, as long as nobody else looks after the town', () => {
    const s = mining();
    const m = s.colonies.mars.machines.find(x => x.cargo === 'rareMine')!;
    expect(ids(s)).not.toContain('emptyMine');
    s.colonies.mars.dug = { [m.spot!]: 999 };
    expect(ids(s)).toContain('emptyMine');
  });
  test('a part of the company, once it can be paid without harm', () => {
    expect(ids(passed(9000))).toContain('part');
    expect(ids(passed(200))).not.toContain('part');
  });
});

describe('old saved games', () => {
  test('a game from before the market opens with full prices, and its ships on Mars can carry metal', () => {
    const s = passed();
    const old = structuredClone(s) as unknown as Record<string, unknown> & GameState;
    delete (old as { market?: unknown }).market;
    delete (old.investors as { bought?: unknown }).bought;
    for (const c of Object.values(old.colonies)) {
      delete (c as { dug?: unknown }).dug;
      for (const m of metals(data)) delete c.materials[m.id];
    }
    old.colonies.mars.parked = { build: {}, paint: 0, landed: old.month - 10 };
    const now = openOld(quiet, old);
    expect(now.investors.bought).toBe(0);
    expect(now.market.empties.mars).toBeGreaterThan(0);
    expect(now.market.level.gold).toBe(1);
    expect(() => go(quiet, now, 30)).not.toThrow();
  });
  test('a young game has no ships waiting', () => {
    expect(openOld(quiet, structuredClone(newGame(quiet, 'x'))).market.empties).toEqual({});
  });
});
