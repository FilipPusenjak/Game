import { describe, expect, test } from 'vitest';
import { advance, apply, crates, fromCode, gameData as data, mayorsPlan, moodReasons, needsYou, newGame, openOld, planMonth, rulesFor, toCode, usualMonthlyNet, whyNot, worldOf, type Action, type GameData, type GameState } from '../src/sim';
import { calm, change, crate, go, town } from './helpers';

const LIST = { habitat: 13, waterPlant: 6, greenhouse: 9, solarField: 9, reactor: 5, workshop: 4 };
const calmBut = (edit: (d: GameData) => void): GameData => {
  const d = structuredClone(calm);
  edit(d);
  return d;
};
/** A company that has passed the final test, some months before the next Mars window, with pads to spare. */
const passed = (month = 193, d: GameData = calm, people = 80, luck = 'a'): GameState => {
  const s = town(people, luck, d, LIST);
  s.passed = [{ world: 'mars', month: 180, alive: 110, of: 112 }];
  s.month = month;
  s.pads = [1, 2, 3, 4].map(id => ({ id, readyMonth: 0, job: null }));
  return s;
};
const WINDOW = 218;
const mayor = (more: Partial<Extract<Action, { do: 'mayor' }>> = {}): Action => ({ do: 'mayor', world: 'mars', style: 'carefulMayor', budget: 200, calls: true, rules: true, ...more });
const led = (s: GameState, more = {}, d: GameData = calm) => apply(d, s, mayor(more));
/** something this town needs badly: the next ship is the only one that can bring it */
const needy = (d: GameData = calm) => {
  const s = passed(WINDOW, d);
  s.colonies.mars.machines = s.colonies.mars.machines.filter(m => m.cargo !== 'greenhouse' || Number(m.id.split('/')[2]) <= 1);
  return s;
};

describe('who can have a mayor', () => {
  test('every town where people live, once the final test is passed', () => {
    const s = passed();
    expect(whyNot(calm, s, mayor())).toBeNull();
    expect(whyNot(calm, { ...s, passed: [] }, mayor())).toMatch(/final test/);
    expect(whyNot(calm, s, mayor({ world: 'moon' }))).toMatch(/Nobody lives/);
    expect(whyNot(calm, s, mayor({ world: 'nowhere' }))).toMatch(/no such place/);
    expect(whyNot(calm, s, mayor({ style: 'lazyMayor' }))).toMatch(/Nobody like that/);
    expect(whyNot(calm, s, mayor({ budget: 123 }))).toMatch(/budgets/);
    expect(whyNot(calm, s, mayor({ style: null }))).toMatch(/no mayor/);
  });
  test('a mayor costs money and changes this town only', () => {
    const s = passed();
    const kind = led(s, { style: 'kindMayor' });
    expect(usualMonthlyNet(calm, kind)).toBeLessThan(usualMonthlyNet(calm, s));
    const breaks = (g: GameState, world: string) => rulesFor(data, g, world).settings.breakdowns.percentEachMonth;
    const careful = led(s, {}, data);
    expect(breaks(careful, 'mars')).toBeLessThan(breaks(s, 'mars'));
    expect(breaks(careful, 'moon')).toBe(breaks(s, 'moon'));
    const why = (g: GameState) => {
      const rules = rulesFor(calm, g, 'mars');
      return moodReasons(rules, worldOf(rules, 'mars'), g.colonies.mars, g.month, planMonth(rules, g.colonies.mars, g.month)).map(r => r.words).join();
    };
    expect(why(kind)).toMatch(/kind mayor/);
    expect(why(s)).not.toMatch(/mayor/);
  });
  test('the same person comes back, somebody else is a new person, and everybody can be sent home', () => {
    const first = led(passed());
    const other = led(first, { style: 'builderMayor' });
    expect(other.mayors.mars.name).not.toBe(first.mayors.mars.name);
    expect(led(other).mayors.mars.name).toBe(first.mayors.mars.name);
    expect(led(first, { budget: 0 }).mayors.mars).toMatchObject({ name: first.mayors.mars.name, since: first.mayors.mars.since, budget: 0 });
    expect(led(first, { style: null, budget: 0 }).mayors).toEqual({});
  });
  test('an empty town has no mayor any more', () => {
    const s = led(passed());
    s.colonies.moon.people = 10;
    s.colonies.mars.people = 0;
    expect(go(calm, s, 2).mayors).toEqual({});
  });
});

describe('looking after the town', () => {
  test('crates that came on a ship are unpacked at once, those that the player packed are not', () => {
    const s = passed();
    s.colonies.mars.machines = [...s.colonies.mars.machines, crate('clubHouse', 1), { ...crate('gardenDome', 1), outUntil: 194 }];
    const after = led(s);
    expect(crates(s.colonies.mars)).toHaveLength(2);
    expect(crates(after.colonies.mars).map(m => m.cargo)).toEqual(['gardenDome']);
    expect(crates(go(calm, after, 3).colonies.mars).map(m => m.cargo)).toEqual(['gardenDome']);
  });
  test('the clock does not stop for a landing in a town with a mayor', () => {
    const landing = (s: GameState) => {
      let now = apply(calm, s, { do: 'launch', world: 'mars', ships: [{ design: s.designs[0].id, load: { habitat: 1 } }] });
      while (now.flights.length > 0) now = advance(calm, now);
      return now;
    };
    const landed = (s: GameState) => s.news.find(n => n.month === s.month && /landed/.test(n.title))!;
    const alone = landing(passed(WINDOW));
    const helped = landing(led(passed(WINDOW), { budget: 0 }));
    expect(crates(alone.colonies.mars)).toHaveLength(1);
    expect(landed(alone).stop).toBe(true);
    expect(crates(helped.colonies.mars)).toHaveLength(0);
    expect(landed(helped).stop).toBeFalsy();
  });
  test('the mayor sets the town rules until the player does', () => {
    const s = passed();
    s.colonies.mars.rules = { ...s.colonies.mars.rules, hours: 'long', daysOff: 'none', meals: 'small' };
    const after = led(s, { style: 'kindMayor' });
    expect(after.colonies.mars.rules.hours).not.toBe('long');
    const mine = apply(calm, after, { do: 'townRule', world: 'mars', rule: 'hours', option: 'long' });
    expect(mine.mayors.mars.rules).toBe(false);
    expect(go(calm, mine, 8).colonies.mars.rules).toEqual(mine.colonies.mars.rules);
    expect(led(mine, { style: 'kindMayor' }).colonies.mars.rules.hours).not.toBe('long');
  });
  test('rules are thought over so that nobody becomes miserable', () => {
    for (const style of data.mayors.styles) {
      const s = go(calm, led(passed(), { style: style.id, budget: 0 }), 20);
      expect(s.colonies.mars.mood).toBeGreaterThan(45);
    }
  });
});

describe('ordering ships', () => {
  test('at the end of a month with an open window, for what is missing, within the budget', () => {
    const s = led(needy());
    expect(s.flights).toHaveLength(0);
    const after = advance(calm, s);
    const [flight] = after.flights;
    const load = flight.ships.reduce<Record<string, number>>((sum, x) => ({ ...sum, ...x.load }), {});
    expect(load.greenhouse ?? load.fishPond ?? 0).toBeGreaterThan(0);
    expect(after.mayors.mars.diary[after.mayors.mars.diary.length - 1].text).toMatch(/^Sent for .*It cost \$\d+M/);
    expect(advance(calm, led(needy(), { budget: 0 })).flights).toHaveLength(0);
  });
  test('the preview says exactly what will happen, and changes nothing', () => {
    const s = led(needy());
    const before = JSON.stringify(s);
    const order = mayorsPlan(calm, s).mars;
    expect(JSON.stringify(s)).toBe(before);
    if ('why' in order) throw new Error(order.why);
    expect(order.price).toBeLessThanOrEqual(200);
    expect(advance(calm, s).flights[0].ships.map(x => x.load)).toEqual(order.ships.map(x => x.load));
  });
  test('the player goes first: whoever has sent a ship gets no second one', () => {
    const s = led(needy());
    const mine = apply(calm, s, { do: 'launch', world: 'mars', ships: [{ design: s.designs[0].id, load: { habitat: 1 } }] });
    expect(mayorsPlan(calm, mine)).toEqual({});
    expect(advance(calm, mine).flights).toHaveLength(1);
  });
  test('never with money the company needs, without a pad, or while ships are held back', () => {
    const why = (edit: (s: GameState) => void) => {
      const s = led(needy());
      edit(s);
      const order = mayorsPlan(calm, s).mars;
      return order && 'why' in order ? order.why : order;
    };
    expect(why(s => (s.cash = 70))).toMatch(/not enough/);
    expect(why(s => (s.pads = []))).toMatch(/No launch pad/);
    expect(why(s => (s.hold = { world: 'mars', from: s.month, people: 80 } as unknown as GameState['hold']))).toMatch(/held back/);
  });
  test('the player hears in time that there are too few pads', () => {
    const s = led(passed(WINDOW - 5));
    expect(needsYou(calm, s).some(n => n.id === 'mayorsPads')).toBe(false);
    s.pads = [];
    expect(needsYou(calm, s).find(n => n.id === 'mayorsPads')?.text).toMatch(/no ship could leave/);
    expect(needsYou(calm, { ...s, mayors: {} }).some(n => n.id === 'mayorsPads')).toBe(false);
  });
});

describe('emergencies', () => {
  const burning = (d: GameData) => {
    const only = structuredClone(d);
    only.emergencies = only.emergencies.filter(e => e.worlds.includes('mars')).slice(0, 1).map(e => ({ ...e, often: 100 }));
    return only;
  };
  const fires = burning(calm);
  const until = (d: GameData, s: GameState, stop: (s: GameState) => boolean, most = 60) => {
    for (let i = 0; i < most && !stop(s) && !s.outcome; i++) s = advance(d, s);
    return s;
  };
  test('small ones are led by the mayor while time goes on', () => {
    const small = calmBut(d => (d.mayors.smallAlarm = 1000));
    small.emergencies = fires.emergencies;
    const alone = until(small, passed(193, small), s => !!s.alarm);
    expect(alone.alarm).not.toBeNull();
    const helped = go(small, led(passed(193, small), {}, small), alone.month - 193);
    expect(helped.alarm).toBeNull();
    expect(helped.mayors.mars.diary.some(x => /^Led the teams/.test(x.text))).toBe(true);
  });
  test('big ones call the player, who can still hand over, unless the mayor may handle all', () => {
    const big = calmBut(d => (d.mayors.smallAlarm = 0));
    big.emergencies = fires.emergencies;
    const s = until(big, led(passed(193, big), {}, big), x => !!x.alarm);
    expect(s.alarm).not.toBeNull();
    const over = apply(big, s, { do: 'handOver' });
    expect(over.alarm).toBeNull();
    expect(over.mayors.mars.diary.some(x => /^Led the teams/.test(x.text))).toBe(true);
    expect(go(big, led(passed(193, big), { calls: false }, big), s.month - 193).alarm).toBeNull();
  });
});

describe('saved games', () => {
  test('a game from before there were mayors opens and can choose one', () => {
    const { mayors: _, ...before } = passed(193, data);
    const s = openOld(data, before as GameState);
    expect(s.mayors).toEqual({});
    expect(led(s, {}, data).mayors.mars.style).toBe('carefulMayor');
  });
  test('a game with a mayor can be shared as a code', () => {
    const rich = change(d => { d.settings.start.cashMillions = 9000; d.worlds[0].independence!.peopleToHold = 0; d.worlds[0].independence!.aliveToWin = 0; });
    let s = newGame(rich, 'code');
    const moves: { month: number; action: Action }[] = [];
    const act = (action: Action) => { moves.push({ month: s.month, action }); s = apply(rich, s, action); };
    while (s.month < 10) s = advance(rich, s);
    act({ do: 'hold', world: 'mars' });
    while (!s.passed.length && s.month < 40) s = advance(rich, s);
    act({ do: 'launch', world: 'mars', ships: [{ design: s.designs[0].id, load: { settler: 4, habitat: 1, reactor: 1, airMaker: 1 } }] });
    while (s.flights.length > 0) s = advance(rich, s);
    expect(s.colonies.mars.people).toBe(4);
    act({ do: 'mayor', world: 'mars', style: 'builderMayor', budget: 200, calls: false, rules: true });
    s = go(rich, s, 8);
    const back = fromCode(rich, toCode(rich, s, moves));
    expect('game' in back && back.game).toEqual(s);
  });
});
