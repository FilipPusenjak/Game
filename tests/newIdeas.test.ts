import { describe, expect, test } from 'vitest';
import { asBuilt, canReach, gameData as data, partsFor, peopleOut, rocketStats, rulesFor, shipStats, tripRisk, whyNot, worldOf, type GameState } from '../src/sim';
import { calm, colony, crate, FULL, town } from './helpers';

const after = (s: GameState, ...done: string[]): GameState => ({ ...s, tech: { done, plan: [] } });
const ship = { nose: 'crewCabin', tank: 'longTank', engines: 'methane', shield: 'thickShield', legs: 'simpleLegs' };
const tried = (s: GameState): GameState => ({ ...s, flown: Object.fromEntries(data.rocketParts.map(p => [p.id, 9])) });

describe('new rocket parts', () => {
  test('each waits for its own idea', () => {
    const none = after(town(60));
    for (const p of data.rocketParts.filter(x => x.needs.length)) {
      const need = p.needs.flatMap(n => ('tech' in n ? [n.tech] : []));
      expect(partsFor(data, none, p.slot).some(x => x.id === p.id), p.id).toBe(false);
      expect(partsFor(data, after(none, ...need), p.slot).some(x => x.id === p.id), p.id).toBe(true);
    }
  });
  test('air brakes make landings safer and are lighter than a thick shield', () => {
    const s = tried(town(60));
    const [old, brakes] = [rocketStats(calm, s, ship), rocketStats(calm, s, { ...ship, shield: 'airBrakes' })];
    const real = (build: Record<string, string>) => rocketStats(data, s, build).landRisk;
    expect(real({ ...ship, shield: 'airBrakes' })).toBeLessThan(real(ship));
    expect(brakes.carries).toBeGreaterThan(old.carries);
    expect(brakes.can).toContain('heatShield');
  });
  test('a folding nose takes people and big buildings on one ship', () => {
    const s = { ...tried(after(town(60), 'foldingNoseIdea')), pads: [{ id: 1, readyMonth: 1, job: null }], designs: [{ id: 1, name: 'Tulip', paint: 0, build: { ...ship, nose: 'foldingNose' } }, { id: 2, name: 'Old', paint: 0, build: ship }] } as unknown as GameState;
    const load = { settler: 5, waterPlant: 1 };
    expect(whyNot(calm, s, { do: 'launch', world: 'mars', ships: [{ design: 1, load }] })).toBeNull();
    expect(whyNot(calm, s, { do: 'launch', world: 'mars', ships: [{ design: 2, load }] })).toMatch(/wide nose/);
  });
  test('plasma engines are the strongest', () => {
    const lifts = data.rocketParts.filter(p => p.lift).sort((a, b) => b.lift! - a.lift!);
    expect(lifts[0].id).toBe('plasma');
  });
});

describe('ideas that help everywhere', () => {
  test('filling up in orbit helps rockets from Earth, and not those built on the Moon', () => {
    const s = tried(town(60));
    const yard = { ...s, colonies: { ...s.colonies, moon: { ...s.colonies.moon, people: 10, machines: [{ ...crate('rocketYard', 1, 5), id: 'moon/rocketYard/1' }] } } };
    const carries = (g: GameState, from?: string) => shipStats(calm, g, worldOf(rulesFor(calm, g, 'mars'), 'mars'), { design: 1, ...(from ? { from } : {}) }).carries;
    const filled = after(yard, 'orbitFilling');
    expect(carries(filled) / carries(after(yard))).toBeCloseTo(1.2, 1);
    expect(carries(filled, 'moon')).toBe(carries(after(yard), 'moon'));
  });
  test('brushes keep solar fields at work in a dust storm', () => {
    const s = { ...town(60), events: [{ id: 'dustStorm', ends: 200 }] } as GameState;
    const field = { cargo: 'solarField', perks: '' };
    const power = (g: GameState) => asBuilt(rulesFor(data, g, 'mars'), field).makes!.power;
    const clear = asBuilt(data, field).makes!.power;
    expect(power(after(s)) / clear).toBeCloseTo(0.2, 2);
    expect(power(after(s, 'dustBrushes')) / clear).toBeCloseTo(0.6, 2);
  });
  test('recycling lets the same machines serve more people', () => {
    const need = (g: GameState) => rulesFor(data, g, 'mars').goods.find(x => x.id === 'air')!.eachPersonNeeds;
    expect(need(after(town(60), 'recycling'))).toBeCloseTo(need(after(town(60))) * 0.8, 5);
  });
  test('clever rovers go alone and stay out of trouble', () => {
    const s = town(5);
    s.colonies.mars = { ...s.colonies.mars, ...colony(5, { habitat: 1, airMaker: 1, reactor: 1, rover: 1 }, FULL), land: s.colonies.mars.land };
    const [spot] = canReach(calm, s, 'mars');
    const go = { do: 'explore' as const, world: 'mars', machine: s.colonies.mars.machines.find(m => m.cargo === 'rover')!.id, spot };
    const alone = after(s, 'cleverRovers');
    expect(whyNot(calm, after(s), go)).toMatch(/must stay in town/);
    expect(whyNot(calm, alone, go)).toBeNull();
    expect(tripRisk(calm, after(s), 'mars', spot)).toBeGreaterThan(0);
    expect(tripRisk(calm, alone, 'mars', spot)).toBe(0);
    expect(peopleOut(rulesFor(calm, alone, 'mars'), { ...s.colonies.mars, trips: [{ machine: 'x', spot, left: 1, back: 4, trouble: false }] })).toBe(0);
  });
  test('Moon hotels earn more after Moon holidays', () => {
    const earns = (g: GameState) => rulesFor(data, g, 'moon').cargo.find(c => c.id === 'moonHotel')!.earnsMillions!;
    expect(earns(after(town(60), 'moonHolidays'))).toBeCloseTo(earns(after(town(60))) * 1.4, 5);
  });
  test('every idea of the tree does something: a rule, a building, a rocket part or a big project', () => {
    for (const t of data.technology) {
      const unlocks = [...data.cargo, ...data.rocketParts, ...data.satelliteParts, ...data.projects].some(x => x.needs.some(n => 'tech' in n && n.tech === t.id));
      expect(t.effects.length > 0 || !!t.everywhere || unlocks, t.id).toBe(true);
    }
  });
});
