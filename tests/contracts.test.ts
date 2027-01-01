// Long contracts and special missions.
import { describe, expect, test } from 'vitest';
import {
  advance, apply, cardOf, chanceOf, checkData, contractOf, contractPlan, copyGame, gameData as data, mustStop, needsYou, newGame, onPads, openOld, payPercent, rocketFor, rocketStats, rulesFor, whyNot,
  type Contract, type GameData, type GameState, type Person,
} from '../src/sim';
import { hasPicture } from '../src/ui/scene/Picture';
import { showFor } from '../src/ui/scene/shows';
import { soundsOf } from '../src/ui/sound/listen';
import { calm, change, go, town } from './helpers';

const kinds = data.contracts.list;
/** Rules without luck, in which special missions still come. */
const helps = { ...calm, specials: data.specials, choices: data.choices.map(c => ({ ...c, often: 0 })) } as GameData;
const four = (more: Partial<GameState> = {}, d = calm): GameState => ({ ...newGame(d, 'a'), cash: 900, pads: [1, 2, 3, 4].map(id => ({ id, readyMonth: 1, job: null })), offers: [], office: { now: 4, window: 0 }, ...more });
/** A company that has just signed this contract. The office sends its rockets, and picks no other jobs. */
function signed(kind: string, more: Partial<GameState> = {}, d = calm): GameState {
  const s = four({ office: null, ...more, contractOffers: [{ id: 'x', place: 1, kind, pay: 100, bonus: 40, until: 999 }] }, d);
  return apply(d, s, { do: 'contract', offer: 'x', design: rocketFor(d, s, kind)!.id });
}
const awake = (s: GameState): GameState => ({ ...apply(noSingles, s, { do: 'office', keep: { now: 0, window: 0 } }) });
/** The same calm rules, without any single jobs that could take the pads. */
const noSingles = { ...calm, settings: { ...calm.settings, missions: { ...calm.settings.missions, open: 0 } } } as GameData;
const until = (d: GameData, s: GameState, stop: (s: GameState) => boolean, most = 90) => {
  for (let i = 0; i < most && !stop(s); i++) s = advance(d, s);
  return s;
};
const contract = (s: GameState): Contract => s.contracts[0];

describe('long contracts', () => {
  test('two different ones are always on offer, and the first can be flown with the rockets of a new company', () => {
    for (let i = 1; i <= 40; i++) {
      const s = newGame(data, String(i));
      expect(new Set(s.contractOffers.map(o => o.kind)).size).toBe(2);
      expect(rocketFor(data, s, s.contractOffers[0].kind)).not.toBeNull();
    }
    const later = go(noSingles, newGame(noSingles, 'b'), 30);
    expect(later.contractOffers).toHaveLength(2);
    for (const o of later.contractOffers) expect(o.until).toBeGreaterThanOrEqual(later.month);
  });
  test('the same pay for every flight, and at the end a bonus and a help that lasts', () => {
    const s = awake(signed('phoneNet'));
    const kind = contractOf(data, 'phoneNet');
    expect(onPads(s, 'x')).toBe(kind.atOnce);
    const dish = (x: GameState) => rulesFor(noSingles, x).satelliteParts.find(p => p.id === 'phoneDish')!.earnsMillions!;
    const pays: number[] = [];
    const done = until(noSingles, s, x => {
      for (const l of x.lastMoney) if (l.label === 'Customers' && l.amount > 0) pays.push(l.amount);
      return x.contracts.length === 0;
    });
    expect(new Set(pays.filter(p => p === 50 || p === 100)).size).toBeGreaterThan(0);
    expect(done.contractsDone).toEqual({ phoneNet: 1 });
    expect(done.tally.jobs).toBe(kind.flights);
    expect(done.month).toBeLessThanOrEqual(s.month + kind.months);
    expect(done.news.some(n => n.title === `${kind.name}: all done` && n.stop && n.text.includes('$40M'))).toBe(true);
    expect(dish(done)).toBeCloseTo(dish(s) * 1.15);
  });
  test('later contracts pay less to a company without fame, and the first ones ask for nothing special', () => {
    const pays = (month: number) => {
      const { contracts: _, ...s } = { ...newGame(data, 'a'), month };
      return openOld(data, s as unknown as GameState).contractOffers.reduce((n, o) => n + o.pay / data.missions.find(m => m.id === contractOf(data, o.kind).mission)!.payMillions, 0);
    };
    expect(pays(100)).toBeLessThan(pays(1) * 0.75);
    expect(newGame(data, 'a').contractOffers.every(o => !contractOf(data, o.kind).needs.length)).toBe(true);
  });
  test('the pay stays the same while prices fall', () => {
    const s = signed('phoneWorld', { month: 40 }, noSingles);
    const old = { ...s, month: 130 };
    expect(payPercent(data, old)).toBeLessThan(payPercent(data, s));
    const later = apply(noSingles, { ...old, contracts: [{ ...contract(s), until: 300 }] }, { do: 'contractFly', contract: 'x' });
    const { job } = later.pads[0];
    if (job?.kind !== 'mission') throw new Error('Nothing flies.');
    expect(job.paid + job.toCome).toBe(100);
  });
  test('finishing the same one twice does not help twice', () => {
    let s = four();
    const { done } = contractOf(data, 'medicine');
    for (let i = 0; i < 2; i++) {
      s = until(noSingles, awake(signed('medicine', { ...s, office: null })), x => x.contracts.length === 0);
      expect(s.contractsDone.medicine).toBe(i + 1);
      expect(s.changes.filter(x => x.name === done.name)).toHaveLength(1);
    }
  });
  test('a lost rocket does not count, and another one flies instead', () => {
    const doomed = structuredClone(noSingles);
    doomed.rocketParts.forEach(p => (p.risk = 100));
    const s = go(doomed, apply(doomed, signed('phoneNet'), { do: 'office', keep: { now: 0, window: 0 } }), 13);
    expect(s.tally.rocketsLost).toBeGreaterThan(0);
    expect(contract(s).flown).toBe(0);
    expect(onPads(s, 'x')).toBeGreaterThan(0);
  });
  test('whoever is too late gets no bonus and loses confidence', () => {
    const s = signed('phoneNet');
    const due = { ...s, contracts: [{ ...contract(s), until: s.month + 1 }] };
    const late = advance(noSingles, due);
    expect(late.contracts).toHaveLength(0);
    expect(late.contractsDone).toEqual({});
    expect(late.investors.confidence).toBe(s.investors.confidence - data.contracts.lateConfidence);
    expect(late.news.some(n => n.title.startsWith('Too late') && n.stop)).toBe(true);
  });
  test('walking away costs the same, and a rocket on a pad still flies', () => {
    const s = apply(calm, signed('phoneNet'), { do: 'contractFly', contract: 'x' });
    const left = apply(calm, s, { do: 'contractEnd', contract: 'x' });
    expect(left.investors.confidence).toBe(s.investors.confidence - data.contracts.lateConfidence);
    const later = until(noSingles, left, x => x.pads.every(p => !p.job));
    expect(later.tally.jobs).toBe(1);
    expect(later.contractsDone).toEqual({});
  });
  test('the office keeps the pads for a window, uses the pad that small jobs leave free, and sends nothing in the month of a window', () => {
    const keeps = (now: number, window: number) => apply(noSingles, signed('phoneNet'), { do: 'office', keep: { now, window } });
    expect(onPads(keeps(4, 0), 'x')).toBe(2);
    // Twelve months of work do not end before the window in month 10.
    expect(onPads(keeps(0, 4), 'x')).toBe(0);
    expect(onPads(keeps(0, 3), 'x')).toBe(1);
    const atWindow = apply(noSingles, signed('phoneNet', { month: 10 }), { do: 'office', keep: { now: 0, window: 0 } });
    expect(onPads(atWindow, 'x')).toBe(0);
  });
  test('a new company with two pads can sign its first contract at once, and finish it in time', () => {
    for (let i = 1; i <= 40; i++) {
      const s = newGame(data, String(i));
      expect(s.office).not.toBeNull();
      const [first] = s.contractOffers;
      expect(contractPlan(data, s, first)[first.id], first.kind).toBeLessThanOrEqual(s.month + contractOf(data, first.kind).months);
    }
  });
  test('with the office asleep the player sends every rocket, never more at once than the customer can load', () => {
    let s = signed('phoneNet');
    expect(onPads(go(noSingles, s, 3), 'x')).toBe(0);
    s = apply(calm, apply(calm, s, { do: 'contractFly', contract: 'x' }), { do: 'contractFly', contract: 'x' });
    expect(whyNot(calm, s, { do: 'contractFly', contract: 'x' })).toMatch(/2 rockets at a time/);
  });
  test('no more than two at a time, and no rocket that does not fit', () => {
    const s = signed('phoneNet');
    const more = { ...s, contracts: [contract(s), { ...contract(s), id: 'y' }], contractOffers: [{ id: 'z', place: 1, kind: 'moonTrips', pay: 100, bonus: 1, until: 99 }] };
    expect(whyNot(calm, more, { do: 'contract', offer: 'z', design: 1 })).toMatch(/2 long contracts/);
    expect(whyNot(calm, { ...more, contracts: [] }, { do: 'contract', offer: 'z', design: 3 })).toMatch(/does not fit/);
    expect(whyNot(calm, { ...more, contracts: [] }, { do: 'contract', offer: 'z', design: 1 })).toBeNull();
  });
  test('the date it shows is the date it is done, if no rocket is lost', () => {
    for (const k of kinds.filter(x => rocketFor(calm, four(), x.id))) for (const [now, window] of [[0, 0], [1, 2], [2, 3]]) {
      const s = apply(noSingles, signed(k.id), { do: 'office', keep: { now, window } });
      const says = contractPlan(noSingles, s).x!;
      const done = until(noSingles, { ...s, contracts: [{ ...contract(s), until: 999 }] }, x => x.contracts.length === 0, 200);
      expect(done.month, `${k.id} ${now} ${window}`).toBe(says);
    }
  });
  test('a company of four pads that keeps two free at a window can finish every one in time', () => {
    for (const k of kinds.filter(x => rocketFor(calm, four(), x.id))) {
      const s = apply(noSingles, signed(k.id), { do: 'office', keep: { now: 0, window: 2 } });
      expect(contractPlan(noSingles, s).x, k.id).toBeLessThanOrEqual(contract(s).until);
    }
  });
  test('"What now?" offers one while there is none, and says when one is too slow', () => {
    const ids = (s: GameState) => needsYou(calm, s).map(n => n.id);
    expect(ids(newGame(calm, 'a'))).toContain('contract');
    const s = signed('phoneNet');
    expect(ids(s)).not.toContain('contract');
    expect(ids(s)).not.toContain('late');
    expect(ids({ ...s, contracts: [{ ...contract(s), until: 20 }] })).toContain('late');
  });
});

const somebody: Person = { id: 1, name: 'Ada Berg', look: 1, skills: { engineer: 2 }, flaw: 'snores', where: null, flying: false, job: 'engineer', since: 1, joined: 1 };
const calling = (id: string, more: Partial<GameState> = {}): GameState => ({ ...four({}, helps), special: { id, until: 3 }, nextSpecial: 999, crew: [{ ...somebody }], ...more });
const wayTo = (id: string, i = 0) => data.specials.list.find(x => x.id === id)!.ways[i];

describe('special missions', () => {
  test('come one at a time, each only once, and stop the clock', () => {
    // Nobody lives anywhere here, so none may ask for people.
    const asks = { ...helps, specials: { ...helps.specials, list: helps.specials.list.map(x => ({ ...x, needs: x.needs.filter(n => !('people' in n)) })) } } as GameData;
    const fresh = newGame(asks, 'a');
    let s: GameState = { ...fresh, cash: 90000, office: null, tally: { ...fresh.tally, jobs: 20 } };
    const seen: string[] = [];
    while (s.month < 170 && !s.outcome) {
      const before = s;
      s = advance(asks, { ...s, cash: 90000 });
      if (!s.special || s.special.id === before.special?.id) continue;
      expect(s.month).toBeGreaterThanOrEqual(data.specials.first);
      expect(mustStop(asks, before, s)).toBe(true);
      expect(seen).not.toContain(s.special.id);
      seen.push(s.special.id);
      expect(soundsOf(before, s)).toContain('question');
    }
    expect(seen.length).toBeGreaterThanOrEqual(6);
  });
  test('the rocket gets there, a card asks what to do, and a leader comes home again', () => {
    const sent = apply(helps, calling('brokenStation'), { do: 'special', way: 'rightAway', design: 1, who: 1 });
    expect(sent.special).toBeNull();
    expect(sent.crew[0]).toMatchObject({ flying: true, job: null });
    const there = go(helps, sent, wayTo('brokenStation').months);
    expect(there.card).toMatchObject({ id: 'rescueDoor', who: 1, help: 15 + data.specials.leaderHelps });
    expect(there.crew[0]).toMatchObject({ flying: false, job: 'engineer', where: null });
    const [cut] = cardOf(data, 'rescueDoor').options;
    expect(chanceOf(data, there, cut)).toBe(cut.chance!.percent + 15 + data.specials.leaderHelps);
    expect(chanceOf(data, { ...there, card: { id: 'rescueDoor', who: null } }, cut)).toBe(cut.chance!.percent);
    const show = showFor(go(helps, sent, 1), there, 'big', false);
    expect(show).toMatchObject({ kind: 'launch', from: 'earth', to: 'earthPlace' });
    expect(showFor(go(helps, sent, 1), there, 'first', false)).toBeNull();
  });
  test('better odds really win more often', () => {
    const won = (help: number) => Array.from({ length: 300 }, (_, i) => apply(helps, { ...calling('brokenStation'), special: null, luck: `n${i}`, card: { id: 'rescueDoor', who: null, help } }, { do: 'choose', option: 0 })).filter(s => s.news[s.news.length - 1].tone !== 'bad').length;
    expect(won(27) - won(0)).toBeGreaterThan(40);
  });
  test('nobody goes: it costs what the card says', () => {
    const s = calling('brokenStation');
    const { confidence = 0 } = data.specials.list.find(x => x.id === 'brokenStation')!.missed;
    expect(apply(helps, s, { do: 'special', way: null, design: 1, who: null }).investors.confidence).toBe(s.investors.confidence + confidence);
    const waited = go(helps, s, 3);
    expect(waited.special).toBeNull();
    expect(waited.investors.confidence).toBe(s.investors.confidence + confidence);
  });
  test('a fever that nobody treats takes three lives', () => {
    const s = { ...town(), special: { id: 'fever', until: 200 }, nextSpecial: 999 };
    const left = apply(helps, s, { do: 'special', way: null, design: 1, who: null });
    expect(left.colonies.mars.people).toBe(s.colonies.mars.people - 3);
    expect(left.colonies.mars.deaths).toBe(s.colonies.mars.deaths + 3);
  });
  test('a lost rocket takes its leader with it', () => {
    const doomed = structuredClone(helps);
    doomed.rocketParts.forEach(p => (p.risk = 100));
    const s = go(doomed, apply(doomed, calling('brokenStation'), { do: 'special', way: 'rightAway', design: 1, who: 1 }), 2);
    expect(s.card).toBeNull();
    expect(s.crew).toHaveLength(0);
    expect(s.fallen.map(f => f.name)).toEqual(['Ada Berg']);
    expect(s.tally.rocketsLost).toBe(1);
  });
  test('it says why somebody or something cannot go', () => {
    const s = calling('brokenStation');
    const send = (more: Partial<GameState>, design = 1, who: number | null = null) => whyNot(helps, { ...s, ...more }, { do: 'special', way: 'rightAway', design, who });
    expect(send({})).toBeNull();
    expect(send({ special: null })).toMatch(/Nobody needs help/);
    expect(send({ pads: [] })).toMatch(/Every launch pad is busy/);
    expect(send({}, 3)).toMatch(/does not fit/);
    expect(send({ crew: [{ ...somebody, flaw: 'homesick' }] }, 1, 1)).toMatch(/never get on a rocket/);
    expect(send({ crew: [{ ...somebody, where: 'mars' }] }, 1, 1)).toMatch(/not on Earth/);
  });
  test('while somebody waits for help, the office leaves the next free pad alone', () => {
    const s = { ...signed('phoneNet'), pads: four().pads.slice(0, 1), special: { id: 'brokenStation', until: 9 } };
    expect(onPads(apply(noSingles, s, { do: 'office', keep: { now: 0, window: 0 } }), 'x')).toBe(0);
    expect(onPads(apply(noSingles, { ...s, special: null }, { do: 'office', keep: { now: 0, window: 0 } }), 'x')).toBe(1);
  });
  test('during the final test nobody asks, and a rocket that was on its way does what is always possible', () => {
    const s = { ...town(), pads: four().pads, special: { id: 'rock', until: 200 }, nextSpecial: 999 };
    const sent = apply(helps, s, { do: 'special', way: 'hitHard', design: 2, who: null });
    const alone = go(helps, apply(helps, sent, { do: 'hold', world: 'mars' }), 6);
    expect(alone.hold).not.toBeNull();
    expect(alone.card).toBeNull();
    expect(alone.news.some(n => n.title === cardOf(data, 'rockPush').title)).toBe(true);
    const none = advance(helps, apply(helps, s, { do: 'hold', world: 'mars' }));
    expect(none.special).toBeNull();
  });
  test('every one has a picture, and a rocket of today can fly most of them', () => {
    for (const x of data.specials.list) expect(hasPicture(x.art), x.art).toBe(true);
    const s = newGame(data, 'a');
    const able = data.specials.list.filter(x => s.designs.some(d => !whyNot(helps, calling(x.id, { designs: s.designs }), { do: 'special', way: x.ways[0].id, design: d.id, who: null })));
    expect(able.length).toBeGreaterThanOrEqual(9);
  });
});

describe('both of them', () => {
  test('a game that was saved before they existed gets both', () => {
    const { contracts: _a, contractOffers: _b, contractsDone: _c, special: _d, specialsSeen: _e, nextSpecial: _f, ...before } = { ...town(), offers: [] };
    const s = openOld(data, before as unknown as GameState);
    expect(s.contractOffers).toHaveLength(2);
    expect(s.contractOffers.every(o => o.until >= s.month)).toBe(true);
    expect(s.nextSpecial).toBeGreaterThan(s.month);
    go(data, s, 3);
  });
  test('a copy of a game does not share them with the first', () => {
    const s = signed('phoneNet');
    const t = copyGame(s);
    t.contracts[0].flown = 3;
    t.contractsDone.phoneNet = 1;
    expect(s.contracts[0].flown).toBe(0);
    expect(s.contractsDone).toEqual({});
  });
  test('mistakes in their data files are found', () => {
    expect(checkData(change(d => (d.contracts.list[0].months = 5)))[0]).toMatch(/studentYears.*It allows only 5/);
    expect(checkData(change(d => (d.contracts.list[0].mission = 'studentSatelites')))[0]).toMatch(/Did you mean "studentSatellites"/);
    expect(checkData(change(d => (d.specials.list[0].card = 'nothing')))[0]).toMatch(/no choice called "nothing"/);
    expect(checkData(change(d => (d.specials.list[0].missed.says = '')))[0]).toMatch(/"missed" must say/);
  });
  test('a rocket costs less than the customer pays, for every contract', () => {
    const s = four();
    for (const k of kinds) {
      const design = rocketFor(calm, s, k.id);
      if (design) expect(rocketStats(calm, s, design.build).price, k.id).toBeLessThan(data.missions.find(m => m.id === k.mission)!.payMillions * 0.9);
    }
  });
});
