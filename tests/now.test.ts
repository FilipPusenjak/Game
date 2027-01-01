// "What now?": the card that says what matters most, and when the clock stops for the player.
import { describe, expect, test } from 'vitest';
import { advance, apply, bigGoal, gameData as data, mustStop, needsYou, newGame, withTowns, type GameData, type GameState } from '../src/sim';
import { calm, change, colony, crate, FULL, go, town, TOWN } from './helpers';

const testPassed = (s: GameState): GameState => ({ ...s, passed: [{ world: 'mars', month: 180, alive: 100, of: 110 }] });
const ids = (d: GameData, s: GameState) => needsYou(d, s).map(n => n.id.split('/')[0]);

describe('what now?', () => {
  test('every line has a short title and a longer text, all through a game', () => {
    let s = newGame(data, 'a');
    for (let i = 0; i < 60; i++) {
      for (const n of needsYou(data, s)) {
        expect(n.title.length, n.title).toBeLessThanOrEqual(48);
        expect(n.text.length, n.id).toBeGreaterThan(5);
      }
      s = advance(data, s);
    }
  });

  test('what is urgent comes first, and an open window comes before an empty pad', () => {
    const s: GameState = { ...newGame(calm, 'a'), month: 10 };
    const list = needsYou(calm, s);
    const calmOnes = list.findIndex(n => !n.urgent);
    expect(list.slice(calmOnes).some(n => n.urgent)).toBe(false);
    expect(ids(calm, s).indexOf('window')).toBe(0);
    expect(ids(calm, s)).toContain('pads');
  });

  test('crates that wait for a square are on the list, unless a mayor unpacks them', () => {
    const s = town();
    expect(ids(data, s)).not.toContain('crates');
    s.colonies.mars.machines.push(crate('habitat', 99));
    const [need] = needsYou(data, s).filter(n => n.id.startsWith('crates'));
    expect(need).toMatchObject({ where: 'unpack', urgent: false, title: 'Crates to unpack on Mars', about: 'Crates to unpack' });
    const looked = apply(data, testPassed(s), { do: 'mayor', world: 'mars', style: 'carefulMayor', budget: 100, calls: true, rules: true });
    expect(ids(withTowns(data, looked), looked)).not.toContain('crates');
  });

  test('a big project is suggested only when the company can pay for all of it', () => {
    const p = data.projects.find(x => x.world === 'mars')!;
    const s = town(Math.max(110, p.people));
    s.tech.done = data.technology.map(t => t.id);
    expect(ids(data, { ...s, cash: 9000 })).toContain('project');
    expect(ids(data, { ...s, cash: 20 })).not.toContain('project');
  });
});

describe('the big goal', () => {
  test('is a town of a hundred, then the final test, then Ceres, then the worlds beyond, then the big projects', () => {
    const young = newGame(data, 'a');
    expect(bigGoal(data, young)).toEqual({ title: '100 people on Mars', now: 0, of: 100 });
    expect(bigGoal(data, town(60))).toMatchObject({ now: 60, of: 100 });
    expect(bigGoal(data, town(110))!.title).toMatch(/final test/);

    const after = testPassed(town(110));
    const files = withTowns(data, after);
    expect(bigGoal(files, after)!.title).toBe('A first crew on Ceres');
    after.colonies.ceres = { ...after.colonies.ceres, people: 12 };
    expect(bigGoal(files, after)).toMatchObject({ title: 'Explorers reach every new world', now: 0, of: 4 });
    after.reached = Object.fromEntries(data.solarSystem.places.filter(p => p.trip).map(p => [p.id, 200]));
    expect(bigGoal(files, after)).toMatchObject({ title: 'Buy back your own company', now: 0, of: data.investors.buyOut.shares });
    after.investors.bought = data.investors.buyOut.shares;
    expect(bigGoal(files, after)).toMatchObject({ title: 'Every great discovery', now: 0 });
    after.science.found = Object.fromEntries(data.technology.filter(t => t.great).map(t => [t.id, 200]));
    expect(bigGoal(files, after)).toMatchObject({ title: 'Build every big project', now: 0, of: data.projects.length });
  });

  test('during the test it counts the months', () => {
    const s: GameState = { ...town(), hold: { world: 'mars', started: 190, ends: 216, peopleAtStart: 110 }, month: 200 };
    expect(bigGoal(data, s)).toMatchObject({ now: 10, of: 26 });
  });
});

describe('the clock', () => {
  test('does not stop for a breakdown, but stops when food will run out before help comes', () => {
    const breaking = change(d => {
      d.choices.forEach(c => (c.often = 0));
      d.emergencies.forEach(e => (e.often = 0));
      d.events.forEach(e => (e.percentEachGap = 0));
      d.settings.breakdowns.percentEachMonth = 8;
    });
    let s: GameState = { ...town(110, 'a', breaking), month: 194 };
    let broke = 0;
    for (let i = 0; i < 12; i++) {
      const next = advance(breaking, s);
      const now = next.news.filter(n => !s.news.includes(n));
      const serious = now.filter(n => /breakdown/i.test(n.title));
      broke += serious.length;
      expect(serious.every(n => !n.stop)).toBe(true);
      s = next;
    }
    expect(broke).toBeGreaterThan(0);

    const fed: GameState = { ...town(110, 'a', calm), month: 194 };
    const hungry: GameState = { ...fed, colonies: { ...fed.colonies, mars: { ...colony(110, TOWN, { ...FULL, food: [0, 0] }, calm), flightsSent: 7 } } };
    hungry.colonies.mars.machines = hungry.colonies.mars.machines.filter(m => m.cargo !== 'greenhouse');
    expect(needsYou(calm, hungry).some(n => n.urgent && n.id === 'short')).toBe(true);
    expect(mustStop(calm, fed, hungry)).toBe(true);
    expect(mustStop(calm, hungry, { ...hungry })).toBe(false);
  });

  test('stops for people who want to join only while the company knows few people', () => {
    const month = Math.max(...data.crew.hiring.firstRounds);
    const wants = (crew: number) => {
      let s = newGame(calm, 'a');
      while (s.month < month - 1) s = advance(calm, s);
      if (crew > 0) s = apply(calm, s, { do: 'hire', person: s.applicants[0].id });
      const one = s.crew[0];
      s = { ...s, crew: Array.from({ length: crew }, (_, i) => ({ ...one, id: 500 + i })) };
      return go(calm, s, 1).news.find(n => /want to work for you/.test(n.title) && n.month === month)!.stop;
    };
    expect(wants(0)).toBe(true);
    expect(wants(4)).toBe(false);
  });
});
