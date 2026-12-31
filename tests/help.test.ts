import { describe, expect, test } from 'vitest';
import { advance, apply, bestSpot, expectedCash, fromCode, gameData as data, needsYou, newGame, outlookAfter, packSupplies, worstLoss, replay, toCode, whyNot, worldOf, type Action, type GameState, type Move, type ShipPlan } from '../src/sim';
import { colony } from './helpers';

const go = (s: GameState, n: number) => {
  for (let i = 0; i < n && !s.outcome; i++) s = advance(data, s);
  return s;
};
const ids = (s: GameState) => needsYou(data, s).map(n => n.id);
/** A small first colony that landed with very little. */
function hungry(luck = 'a'): GameState {
  const s: GameState = { ...newGame(data, luck), cash: 2000, month: 11 };
  s.colonies.mars = colony(4, { habitat: 1, reactor: 1, airMaker: 1 }, { food: [12, 0], air: [10, 0], parts: [10, 0] });
  return s;
}

describe('needs you now', () => {
  test('points out the empty pad at the start, and stops once it is busy', () => {
    const s = newGame(data, 'a');
    expect(ids(s)).toContain('pads');
    const signed = apply(data, s, { do: 'satellite', build: { job: 'phoneDish', power: 'bigPanels', orbit: 'lowOrbit' }, design: 3 });
    expect(ids(signed)).not.toContain('pads');
  });
  test('says when the window is open, and when something runs out before a ship can land', () => {
    const s = hungry();
    expect(needsYou(data, { ...s, month: 36 }).find(n => n.id === 'window')).toBeTruthy();
    const short = needsYou(data, s).find(n => n.id === 'short')!;
    expect(short.text).toMatch(/^Food on Mars should last until .* The next ship you could send lands in /);
  });
  test('says early when no pad will be free for the window', () => {
    let s = newGame(data, 'a');
    expect(ids(s)).not.toContain('padsBusy');
    s = go(s, 8);
    s.offers = ['moonLander', 'moonLander'].map((mission, i) => ({ id: `o${i}`, place: i + 1, mission, pay: 140, until: 99 }));
    s.month = 3;
    s.pads = s.pads.map(p => ({ ...p, job: null }));
    for (const o of s.offers) s = apply(data, s, { do: 'fly', offer: o.id, design: 2 });
    expect(needsYou(data, s).find(n => n.id === 'padsBusy')!.text).toMatch(/Every launch pad will be busy when the Mars window opens in February 2031/);
  });
  test('warns about money before it is gone, and mentions what investors would give', () => {
    const s = { ...newGame(data, 'a'), cash: 10, pads: [] };
    expect(needsYou(data, s).find(n => n.id === 'money')!.text).toMatch(/Your cash runs out in .* Investors would give you \$120M today\./);
  });
  test('expected cash is right when nothing goes wrong', () => {
    const calm = structuredClone(data);
    const s = newGame(calm, 'a');
    let later = s;
    for (let i = 0; i < 7; i++) later = advance(calm, later);
    expect(expectedCash(calm, s, 8)).toBeCloseTo(later.cash, 1);
  });
});

describe('why you lost', () => {
  test('a dead colony names what ran out, since when, and why nothing replaced it', () => {
    const s = go(hungry(), 60);
    expect(s.outcome!.kind).toBe('colonyDied');
    const why = s.outcome!.why.join(' ');
    expect(why).toMatch(/ran out of food\. They had been going short since/);
    expect(why).toMatch(/Nothing on Mars was making food|No machine on Mars was making food/);
  });
  test('a warning at launch that was ignored is remembered', () => {
    let s: GameState = { ...newGame(data, 'a'), cash: 2000, month: 10, pads: [1, 2].map(id => ({ id, readyMonth: 1, job: null })) };
    s = apply(data, s, { do: 'launch', world: 'mars', ships: [{ design: 1, load: { settler: 4, packedFood: 1, habitat: 1, airMaker: 1, reactor: 1 } }] });
    expect(s.warnings[0].text).toMatch(/^the launch check said that .* would run out in .*, before help could land in/);
    s = go(s, 80);
    expect(s.outcome!.why.some(w => /window closed and you had sent no ship|launch check said/.test(w))).toBe(true);
  });
  test('a bankruptcy names the biggest payments and what investors offered', () => {
    let s: GameState = { ...newGame(data, 'a'), cash: 65, pads: [] };
    s = go(apply(data, s, { do: 'buildPad' }), 20);
    expect(s.outcome!.kind).toBe('bankrupt');
    expect(s.outcome!.why.join(' ')).toMatch(/New launch pads \(\$60M\).*Company bills.*Investors would still have given you/);
  });
});

describe('game codes and going back', () => {
  /** Plays a few decisions and writes them down as the screens do. */
  function played(until = 40) {
    let s = newGame(data, 'my luck/7');
    const moves: Move[] = [];
    const act = (action: Action) => {
      if (whyNot(data, s, action)) return;
      s = apply(data, s, action);
      moves.push({ month: s.month, action });
    };
    act({ do: 'satellite', build: { job: 'phoneDish', power: 'bigPanels', orbit: 'lowOrbit' }, design: 3 });
    act({ do: 'askInvestors' });
    while (s.month < until && !s.outcome) {
      if (s.month === 10) act({ do: 'launch', world: 'mars', ships: packSupplies(data, s, worldOf(data, 'mars'), [{ design: 1, load: { settler: 4, habitat: 1, reactor: 1, airMaker: 1 } }]).ships });
      for (const m of s.colonies.mars.machines.filter(x => x.spot === null)) act({ do: 'place', world: 'mars', machine: m.id, spot: bestSpot(data, worldOf(data, 'mars'), s.colonies.mars, m.cargo)! });
      if (s.month === 12) act({ do: 'research', tech: data.technology[0].id });
      s = advance(data, s);
    }
    return { s, moves };
  }
  test('a code brings back exactly the same game', () => {
    const { s, moves } = played();
    const read = fromCode(data, toCode(data, s, moves));
    if ('problem' in read) throw new Error(read.problem);
    expect(read.game).toEqual(s);
    expect(read.moves).toEqual(moves);
  });
  test('decisions made this month and finished games survive the trip too', () => {
    const { s, moves } = played(5);
    const signed = { do: 'callOff', pad: 1 } as const;
    const now = { s: apply(data, s, signed), moves: [...moves, { month: s.month, action: signed }] };
    expect(fromCode(data, toCode(data, now.s, now.moves))).toEqual({ game: now.s, moves: now.moves });
    const done = played(200);
    expect(done.s.outcome).not.toBeNull();
    expect(fromCode(data, toCode(data, done.s, done.moves))).toEqual({ game: done.s, moves: done.moves });
  });
  test('a broken code or one from another version is refused in plain English', () => {
    const { s, moves } = played();
    const code = toCode(data, s, moves);
    expect(fromCode(data, 'hello')).toEqual({ problem: 'That is not a game code. A code starts with MW4.' });
    expect(fromCode(data, code.replace(encodeURIComponent('"satellite"'), encodeURIComponent('"satelite"')))).toHaveProperty('problem');
    const other = structuredClone(data);
    other.settings.start.cashMillions = 1;
    expect(fromCode(other, code)).toHaveProperty('problem');
  });
  test('going back to a window gives the game as it was at the start of that month', () => {
    const { s, moves } = played();
    const back = replay(data, s.luck, moves, 18);
    expect(back.month).toBe(18);
    expect(back.outcome).toBeNull();
    expect(replay(data, s.luck, moves.filter(m => m.month < 18), 18)).toEqual(back);
  });
});

test('the first load that the game suggests fits, and lasts until help can come even if the next ship is lost', () => {
  const s: GameState = { ...newGame(data, 'a'), month: 10 };
  const world = worldOf(data, 'mars');
  const { ships, wanted, packed } = packSupplies(data, s, world, [{ design: 1, load: { ...world.firstShip! } }], 'afterNext');
  for (const id of Object.keys(wanted)) expect(packed[id], id).toBeGreaterThanOrEqual(wanted[id]);
  expect(whyNot(data, s, { do: 'launch', world: 'mars', ships })).toBeNull();
  const { runsOut } = outlookAfter(data, s, world, ships);
  for (const good of ['air', 'food', 'power']) expect(runsOut[good] ?? 999, good).toBeGreaterThanOrEqual(10 + 26 + 7);
});

test('enough is packed to outlast the loss of any one ship that leaves now, also when it takes the crew for the new machines with it', () => {
  const s: GameState = { ...newGame(data, 'a'), month: 36 };
  const world = worldOf(data, 'mars');
  s.colonies.mars = { ...colony(5, { habitat: 1, airMaker: 2, reactor: 2 }, { air: [400, 0], food: [85, 0], parts: [4, 0] }), flightsSent: 1 };
  const plans: ShipPlan[] = [{ design: 1, load: { settler: 7, reactor: 1 } }, { design: 2, load: { waterPlant: 1, greenhouse: 1 } }];
  expect(worstLoss(data, s, world, packSupplies(data, s, world, plans, 'next').ships)?.good).toBe('food');
  const safe = packSupplies(data, s, world, plans, 'afterNext');
  for (const id of Object.keys(safe.wanted)) expect(safe.packed[id], id).toBeGreaterThanOrEqual(safe.wanted[id]);
  expect(worstLoss(data, s, world, safe.ships)).toBeNull();
});
