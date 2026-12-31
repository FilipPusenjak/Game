import { describe, expect, test } from 'vitest';
import { advance, apply, copyGame, dangerOf, emergencyOf, gameData as data, mustStop, teamsIn, threatened, troubled, whyNot, builtOn, type GameData, type GameState } from '../src/sim';
import { begin } from '../src/sim/alarms';
import { calm, change, go, town } from './helpers';

const start = (id: string, s = town(60), d: GameData = calm): GameState => {
  const g = copyGame(s);
  begin(d, g, emergencyOf(d, id), 'mars');
  return g;
};
const hour = (s: GameState, d = calm) => apply(d, s, { do: 'nextHour' });
const order = (s: GameState, spot: number, what: 'fight' | 'rescue' | 'seal', d = calm) => apply(d, s, { do: 'order', spot, order: what });
/** The same emergency in one building only, as strong as asked. */
const only = (id: string, strength: number, trapped = 0, d: GameData = calm): GameState => {
  const s = start(id, town(60), d);
  const [spot] = troubled(s.alarm!);
  s.alarm!.at = { [spot]: { strength, worst: strength, trapped } };
  return s;
};
const place = (s: GameState) => troubled(s.alarm!)[0];
const surely = change(d => {
  d.emergencies.forEach(e => (e.often = 0));
  const fire = d.emergencies.find(e => e.id === 'fire')!;
  fire.growsPercent = 100;
  fire.risk = [0, 0, 0];
});

describe('an emergency', () => {
  test('stops time, and nothing else can be done until it is over', () => {
    const early = change(d => (d.settings.emergencies.first = 1));
    let s = town(60, 'a', early);
    const before = s;
    for (let i = 0; i < 6 && !s.alarm; i++) s = advance(early, s);
    expect(s.alarm).not.toBeNull();
    expect(mustStop(early, before, s)).toBe(true);
    expect(whyNot(early, s, { do: 'hold', world: 'mars' })).toMatch(/emergency/);
    expect(whyNot(early, before, { do: 'nextHour' })).toMatch(/no emergency/);
  });
  test('never begins while a town lives alone, or while a decision is waiting', () => {
    const early = change(d => {
      d.settings.emergencies.first = 1;
      d.choices.forEach(c => (c.often = 0));
    });
    let s: GameState = { ...town(110, 'a', early), hold: { world: 'mars', started: 192, ends: 218, peopleAtStart: 110 } };
    for (let i = 0; i < 20 && !s.outcome; i++) {
      s = advance(early, s);
      expect(s.alarm).toBeNull();
    }
  });
  test('is dealt with by the crew if the month goes on, and always ends', () => {
    for (const e of data.emergencies.filter(x => x.worlds.includes('mars'))) {
      for (let i = 0; i < 12; i++) {
        const s = start(e.id, town(60, `x${i}`));
        expect(go(calm, s, 1).alarm).toBeNull();
        let h = s;
        for (let n = 0; n < data.settings.emergencies.mostHours && h.alarm; n++) h = hour(h);
        expect(h.alarm).toBeNull();
        expect(h.colonies.mars.people).toBeGreaterThan(0);
      }
    }
  });
  test('plays out the same way every time', () => {
    const twice = [1, 2].map(() => JSON.stringify(hour(hour(start('fire')))));
    expect(twice[0]).toBe(twice[1]);
  });
});

describe('teams', () => {
  test('there are more in a bigger town, and with a rescue station', () => {
    const few = teamsIn(calm, town(20), 'mars');
    expect(teamsIn(calm, town(95), 'mars')).toBe(few + 2);
    const s = town(20, 'a', calm, { habitat: 3, solarField: 3, rescueStation: 1 });
    expect(teamsIn(calm, s, 'mars')).toBe(few + 1);
  });
  test('each does one thing an hour, and an hour later all are free again', () => {
    let s = only('fire', 3);
    const spot = place(s);
    s.alarm!.teams = 1;
    s = order(s, spot, 'fight');
    expect(s.alarm!.at[spot].strength).toBe(2);
    expect(whyNot(calm, s, { do: 'order', spot, order: 'fight' })).toMatch(/busy/);
    s = hour(s);
    if (s.alarm) expect(s.alarm.teams).toBe(s.alarm.teamsEachHour);
  });
  test('people who are brought out live, and people who are shut in die', () => {
    const s = only('fire', 3, 2, surely);
    const spot = place(s);
    const out = order(order(s, spot, 'rescue', surely), spot, 'seal', surely);
    expect(out.alarm).toBeNull();
    expect(out.colonies.mars.people).toBe(60);
    const shut = order(s, spot, 'seal', surely);
    expect(shut.colonies.mars.people).toBe(58);
  });
  test('bringing people out of a big fire is more dangerous than fighting a small one', () => {
    const big = only('fire', 3, 1);
    const small = only('fire', 1);
    expect(dangerOf(calm, big, place(big), 'rescue')).toBeGreaterThan(dangerOf(calm, small, place(small), 'fight'));
    expect(dangerOf(calm, big, place(big), 'seal')).toBe(0);
  });
});

describe('the trouble', () => {
  test('a building is lost for ever when a fire grows past its worst, and the people inside with it', () => {
    const s = only('fire', 3, 2, surely);
    const after = hour(s, surely);
    expect(after.colonies.mars.machines.length).toBe(s.colonies.mars.machines.length - 1);
    expect(after.colonies.mars.people).toBe(58);
  });
  test('a fire that is caught early leaves no damage, a big one needs repairs', () => {
    const broken = (s: GameState) => s.colonies.mars.machines.filter(m => m.repair).length;
    const small = only('fire', 1, 0, surely);
    expect(broken(order(small, place(small), 'fight', surely))).toBe(0);
    const big = only('fire', 3, 0, surely);
    expect(broken(order(big, place(big), 'seal', surely))).toBe(1);
  });
  test('it reaches only buildings that stand beside it, so gaps between buildings are safe', () => {
    const s = only('fire', 3);
    const near = threatened(calm, s.alarm!, builtOn(calm, s, 'mars'));
    for (const [spot] of near) {
      const [x, y] = [spot % 9, Math.floor(spot / 9)];
      const [p, q] = [place(s) % 9, Math.floor(place(s) / 9)];
      expect(Math.abs(x - p) + Math.abs(y - q)).toBe(1);
    }
    const alone = copyGame(s);
    alone.colonies.mars.machines = alone.colonies.mars.machines.filter(m => m.spot === place(s));
    expect(threatened(calm, alone.alarm!, builtOn(calm, alone, 'mars')).size).toBe(0);
  });
  test('holes let the stored air out every hour', () => {
    const s = only('holes', 2);
    const air = (g: GameState) => g.colonies.mars.stores.air.earth + g.colonies.mars.stores.air.local;
    expect(air(s) - air(hour(s))).toBe(2 * emergencyOf(calm, 'holes').drains!.each);
  });
  test('leading the teams well saves lives compared with leaving it to the crew', () => {
    let led = 0;
    let left = 0;
    for (let i = 0; i < 300; i++) {
      const s = start('fire', town(60, `y${i}`));
      left += 60 - apply(calm, s, { do: 'handOver' }).colonies.mars.people;
      let g = s;
      while (g.alarm) {
        const a = g.alarm;
        const inside = troubled(a).filter(x => a.at[x].trapped > 0).sort((x, y) => a.at[y].strength - a.at[x].strength)[0];
        const worst = troubled(a).sort((x, y) => a.at[y].strength - a.at[x].strength)[0];
        if (a.teams < 1) g = hour(g);
        else if (inside !== undefined) g = order(g, inside, 'rescue');
        else g = order(g, worst, a.at[worst].strength === 3 ? 'seal' : 'fight');
      }
      led += 60 - g.colonies.mars.people;
    }
    expect(led).toBeLessThan(left * 0.9);
  });
});
