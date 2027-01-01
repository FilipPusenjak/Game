// The data files, and the promise that new things need no new code.
import { describe, expect, test } from 'vitest';
import { advance, apply, checkData, gameData as data, newGame, rulesFor, type Cargo, type GameData, type GameState } from '../src/sim';

describe('the data files', () => {
  test('have no mistakes', () => expect(checkData(data)).toEqual([]));
  test('mistakes are explained in plain English with a suggestion', () => {
    const bad: GameData = structuredClone(data);
    bad.technology.find(t => t.id === 'betterCrops')!.effects[0].change = 'greenhouse.makes.fod';
    bad.cargo.find(c => c.id === 'greenhouse')!.spots![0].beside = 'waterPlent';
    bad.goods[1].packWith = 'packedfood';
    const words = checkData(bad).join('\n');
    expect(words).toContain('Did you mean "greenhouse.makes.food"?');
    expect(words).toContain('Did you mean "waterPlant"?');
    expect(words).toContain('Did you mean "packedFood"?');
  });
  test('a made-up world, building and technology run for 100 months with no new code', () => {
    const d: GameData = structuredClone(data);
    d.worlds.push({ ...structuredClone(d.worlds[0]), id: 'pluto', name: 'Pluto', travelMonths: 2, windows: { firstMonth: 3, everyMonths: 5 }, localEffects: [{ change: 'solarField.makes.power', times: 0.1 }] });
    for (const c of d.cargo) if (c.onlyTo.includes('mars')) c.onlyTo.push('pluto');
    // Every world has to do something for the others while Earth is silent.
    d.silence.fleet.loads.pluto = 1;
    d.silence.chain.push({ world: 'pluto', gives: 'Mushrooms', shows: { good: 'food' }, note: 'They grow in the dark.' });
    d.silence.endings.pluto = { lived: 'x', gone: 'x' };
    d.cargo.push({ ...(structuredClone(d.cargo.find(c => c.id === 'greenhouse')!) as Cargo), id: 'mushroomCave', name: 'Mushroom cave', plural: 'Mushroom caves', needs: [{ tech: 'fungus' }] });
    d.technology.push({ id: 'fungus', name: 'Fungus', row: 'foodIdeas', after: [], note: 'x', science: 1, needs: [], effects: [{ change: 'mushroomCave.makes.food', times: 3 }] });
    expect(checkData(d)).toEqual([]);
    let s: GameState = { ...newGame(d, 'a'), cash: 1e6 };
    s = apply(d, s, { do: 'research', tech: 'fungus' });
    s = advance(d, advance(d, s));
    s = apply(d, s, { do: 'launch', world: 'pluto', ships: [{ design: 1, load: { settler: 6, habitat: 1, mushroomCave: 1 } }] });
    for (let i = 0; i < 100 && !s.outcome; i++) s = advance(d, { ...s, cash: 1e6 });
    expect(s.colonies.pluto.arrivals.mushroomCave).toBe(1);
    expect(rulesFor(d, s, 'pluto').cargo.find(c => c.id === 'solarField')!.makes!.power).toBe(4);
    expect(rulesFor(d, s, 'mars').cargo.find(c => c.id === 'solarField')!.makes!.power).toBe(40);
  });
});
