// What is true on one world is not always true on another: only Mars has wind, dust storms and dusty panels.
import { describe, expect, test } from 'vitest';
import { advance, apply, asBuilt, canHappen, cardOf, cargoFor, drawMap, gameData as data, met, newGame, perksAt, playsTheSame, rulesFor, stillNeeds, worldOf, type Action, type GameState, type Move } from '../src/sim';
import { noteOf, spotWords, whatItMakes } from '../src/ui/words';
import { crate } from './helpers';

const stormy = new Set(data.events.filter(e => !e.hits).map(e => e.world));
const everyIdea = (): GameState => { const s = newGame(data, 'a'); return { ...s, tech: { ...s.tech, done: data.technology.map(t => t.id) } }; };

/** A game with one building of this kind, standing on this world only. */
function owning(cargo: string, world: string): GameState {
  const s = newGame(data, 'a');
  return { ...s, colonies: { ...s.colonies, [world]: { ...s.colonies[world], people: 12, machines: [crate(cargo, 1, 0)] } } };
}

describe('weather belongs to one world', () => {
  test('there are storms on Mars and none on the Moon', () => {
    expect([...stormy]).toEqual(['mars']);
  });

  test('no building speaks of storms, wind or shelter on a world that has none', () => {
    const s = everyIdea();
    for (const world of data.worlds.filter(w => !stormy.has(w.id))) {
      const rules = rulesFor(data, s, world.id);
      for (const c of cargoFor(rules, s, world)) {
        const words = [...whatItMakes(c, world.id), ...(c.spots ?? []).filter(r => canHappen(rules, world, r)).map(r => spotWords(r, world.id))].join(' ');
        expect(`${c.id}: ${words}`).not.toMatch(/storm|wind\b|shelter/i);
        // A note may say that there are none.
        expect(`${c.id}: ${noteOf(c, world.id)}`).not.toMatch(/cut|in a dust storm/i);
      }
    }
  });

  test('a square beside high ground shelters a solar field on Mars only', () => {
    for (const world of data.worlds.filter(w => !w.floats && !w.lake)) {
      const c = { ...newGame(data, 'a').colonies[world.id], machines: [], map: drawMap(data, world, 'a') };
      const rules = c.map.flatMap((_, i) => perksAt(data, world, c, 'solarField', i));
      expect(rules.some(r => r.sheltered)).toBe(world.id === 'mars');
      expect(rules.some(r => r.on === 'highGround')).toBe(true);
    }
  });

  test('cards about a building on Mars never come because of one on the Moon', () => {
    const cards = data.choices.filter(c => c.needs.some(n => 'running' in n && n.on === 'mars'));
    expect(cards.length).toBeGreaterThan(4);
    for (const card of cards) {
      const need = card.needs.filter(n => 'running' in n);
      const kind = (need[0] as { running: string }).running;
      expect(met(owning(kind, 'moon'), need)).toBe(false);
      expect(met(owning(kind, 'mars'), need)).toBe(true);
      expect(stillNeeds(data, owning(kind, 'moon'), need)).toMatch(/ on Mars$/);
    }
  });

  test('dusty panels make less power on Mars, and the Moon does not notice', () => {
    const last = cardOf(data, 'dustyPanels').options.length - 1;
    const s = apply(data, { ...owning('solarField', 'mars'), card: { id: 'dustyPanels', who: null } }, { do: 'choose', option: last });
    const power = (world: string) => asBuilt(rulesFor(data, s, world), { cargo: 'solarField', perks: '' }).makes!.power;
    expect(power('mars')).toBe(30);
    expect(power('moon')).toBe(40);
  });
});

describe('games saved before a small change', () => {
  test('can go back in time only if they would play out the same', () => {
    let s = newGame(data, 'old');
    const moves: Move[] = [];
    const act = (action: Action) => { moves.push({ month: s.month, action }); s = apply(data, s, action); };
    act({ do: 'buildPad' });
    for (let i = 0; i < 4; i++) s = advance(data, s);
    act({ do: 'office', keep: null });
    expect(playsTheSame(data, s, moves)).toBe(true);
    expect(playsTheSame(data, { ...s, cash: s.cash + 5 }, moves)).toBe(false);
    expect(playsTheSame(data, s, [{ month: 2, action: { do: 'launch', world: worldOf(data, 'mars').id, ships: [] } }])).toBe(false);
  });
});
