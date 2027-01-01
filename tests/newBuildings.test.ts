import { describe, expect, test } from 'vitest';
import { apply, asBuilt, builtOn, copyGame, gameData as data, perksAt, portOf, rulesFor, spotWorth, whyNot, worldOf, type Cargo, type GameState } from '../src/sim';
import { placesFor } from '../src/sim/alarms';
import { calm, change, go, town as bigTown } from './helpers';

/** A town with hands and power to spare. */
const town = (people = 90, luck = 'a') => bigTown(people, luck, calm, { habitat: 10, waterPlant: 4, greenhouse: 4, solarField: 4, reactor: 4, workshop: 1 });

/** The buildings that an idea of the tech tree unlocks. Those of worlds that open later have their own checks. */
const invented = data.cargo.filter(c => c.type === 'machine' && c.needs.some(n => 'tech' in n) && c.onlyTo.some(id => !worldOf(data, id).opens));
const knowing = (s: GameState, ...ids: string[]): GameState => ({ ...s, tech: { done: ids.flatMap(id => data.cargo.find(c => c.id === id)!.needs.flatMap(n => ('tech' in n ? [n.tech] : []))), plan: [] } });
/** Puts one more building on the map, on a free square that suits it. */
const add = (s: GameState, cargo: string, world = 'mars', ground?: string): GameState => {
  const g = copyGame(knowing(s, cargo));
  const c = g.colonies[world];
  const w = worldOf(calm, world);
  const free = c.map.map((_, i) => i).filter(i => !c.machines.some(m => m.spot === i) && calm.terrain.find(t => t.id === c.map[i])!.build);
  const spot = free.find(i => c.map[i] === ground) ?? free[free.length - 1];
  const rules = perksAt(calm, w, c, cargo, spot);
  c.machines.push({ id: `${world}/${cargo}/test`, cargo, arrived: 185, spot, perks: rules.map(r => data.cargo.find(x => x.id === cargo)!.spots!.indexOf(r)).join(), outUntil: 0, hitBy: null, repair: null });
  return g;
};
const kind = (id: string, d = calm): Cargo => d.cargo.find(c => c.id === id)!;

describe('the buildings that have to be invented', () => {
  test('there are sixteen, and none can be sent before its idea is finished', () => {
    expect(invented).toHaveLength(16); // the grand hotel is the newest one
    for (const c of invented) {
      const world = c.onlyTo[0];
      const s = { ...town(), month: 192, cash: 900 };
      expect(whyNot(calm, s, { do: 'launch', world, ships: [{ design: 2, load: { [c.id]: 1 } }] }), c.id).toMatch(/first/);
    }
  });
  test('each of them does something that the card can explain', () => {
    for (const c of invented) expect(!!(Object.keys(c.makes ?? {}).length || c.beds || c.cheers || c.helpsHere || c.whileRunning || c.throws || c.builds || c.earnsMillions), c.id).toBe(true);
  });
  test('a power bank gives little on most days and much in a dust storm', () => {
    const s = add(town(), 'powerBank');
    const stormy = { ...s, events: [{ id: 'dustStorm', ends: s.month + 3 }] } as GameState;
    const power = (g: GameState) => asBuilt(rulesFor(calm, g, 'mars'), g.colonies.mars.machines.at(-1)!).makes!.power;
    expect(power(stormy)).toBeGreaterThan(power(s) * 9);
  });
  test('a heat well wants warm ground, and Mars always has some', () => {
    for (const luck of ['a', 'b', 'c', 'd', 'e']) {
      const { mars } = town(90, luck).colonies;
      const warm = mars.map.findIndex(g => g === 'warmGround');
      const plain = mars.map.findIndex((g, i) => g === 'openGround' && !mars.machines.some(m => m.spot === i));
      expect(warm).toBeGreaterThanOrEqual(0);
      expect(spotWorth(calm, worldOf(calm, 'mars'), mars, 'heatWell', warm)).toBeGreaterThan(spotWorth(calm, worldOf(calm, 'mars'), mars, 'heatWell', plain));
    }
    expect(town().colonies.moon.map).not.toContain('warmGround');
  });
  test('a school and a clinic change only their own town, and only while somebody works there', () => {
    const s = go(calm, add(town(), 'schoolHouse'), 1);
    const hands = (g: GameState, world: string) => rulesFor(calm, g, world).settings.work.handsTimes;
    expect(hands(s, 'mars')).toBeCloseTo(1.12 * hands(town(), 'mars'), 5);
    expect(hands(s, 'moon')).toBeCloseTo(hands(town(), 'moon'), 5);
    const broken = copyGame(s);
    broken.colonies.mars.machines.at(-1)!.repair = { tonnes: 1, months: 2 };
    expect(hands(broken, 'mars')).toBeCloseTo(hands(town(), 'mars'), 5);
  });
  test('a second school would add nothing, so one is enough', () => {
    const s = { ...add(town(), 'schoolHouse'), month: 192, cash: 900 };
    expect(whyNot(calm, s, { do: 'launch', world: 'mars', ships: [{ design: 2, load: { schoolHouse: 1 } }] })).toMatch(/one is enough/i);
  });
  test('a town square makes a big town feel smaller', () => {
    const size = (g: GameState) => rulesFor(calm, g, 'mars').settings.mood.bigTown.points;
    expect(size(go(calm, add(town(110), 'townSquare'), 1))).toBeLessThan(size(town(110)) * 0.5);
    expect(go(calm, add(town(110), 'townSquare'), 12).colonies.mars.mood).toBeGreaterThan(go(calm, town(110), 12).colonies.mars.mood + 3);
  });
  test('no emergency starts in underground homes or jumps to them', () => {
    const s = add(town(), 'undergroundHomes');
    const m = s.colonies.mars.machines.at(-1)!;
    expect(builtOn(calm, s, 'mars').has(m.spot!)).toBe(false);
    for (const e of calm.emergencies) expect(placesFor(calm, s, e, 'mars').some(x => x.id === m.id)).toBe(false);
  });
});

describe('the steelworks', () => {
  const ready = () => {
    const s = add(town(), 'steelworks');
    s.colonies.mars.materials.kits = 30;
    return go(calm, s, 1);
  };
  const make = (cargo: string) => ({ do: 'make' as const, world: 'mars', cargo });
  test('turns rock into steel every month, and steel into buildings without a ship', () => {
    const s = ready();
    expect(s.colonies.mars.materials.kits).toBeGreaterThan(30);
    const after = apply(calm, s, make('habitat'));
    expect(after.colonies.mars.materials.kits).toBeCloseTo(s.colonies.mars.materials.kits - kind('habitat').tonnes, 5);
    expect(after.colonies.mars.machines.length).toBe(s.colonies.mars.machines.length + 1);
    expect(after.colonies.mars.machines.at(-1)!.spot).toBeNull();
    expect(after.cash).toBe(s.cash);
  });
  test('cannot make what only Earth can make, what is not invented, or more than its steel', () => {
    const s = ready();
    expect(whyNot(calm, s, make('reactor'))).toMatch(/cannot be made/);
    expect(whyNot(calm, s, make('clinic'))).toMatch(/first/);
    s.colonies.mars.materials.kits = 3;
    expect(whyNot(calm, s, make('habitat'))).toMatch(/You have 3 t/);
    expect(whyNot(calm, town(), make('habitat'))).toMatch(/Nothing on Mars/);
  });
  test('is ignored by a town where it stands still', () => {
    const s = ready();
    s.colonies.mars.machines.find(m => m.cargo === 'steelworks')!.repair = { tonnes: 1, months: 3 };
    expect(whyNot(calm, s, make('habitat'))).toMatch(/not working/);
  });
});

describe('new buildings on the Moon', () => {
  const crewed = (cargo: string) => {
    const s = add(town(), cargo, 'moon');
    const c = s.colonies.moon;
    c.people = 20;
    for (const good of Object.keys(c.stores)) c.stores[good] = { earth: 400, local: 0 };
    const free = c.map.map((_, i) => i).filter(i => !c.machines.some(m => m.spot === i) && calm.terrain.find(t => t.id === c.map[i])!.build);
    ['habitat', 'habitat', 'reactor', 'rocketYard'].forEach((id, i) => c.machines.push({ id: `moon/${id}/${i}`, cargo: id, arrived: 185, spot: free[i], perks: '', outUntil: 0, hitBy: null, repair: null }));
    c.materials = { metal: 200, fuel: 200, kits: 0 };
    s.colonies.mars.stores.parts = { earth: 20, local: 0 };
    return s;
  };
  const quiet = change(d => (d.settings.breakdowns.percentEachMonth = 0));
  test('a catapult turns metal into parts and air on Mars, but never while ships are held back', () => {
    const { uses, brings } = kind('catapult').throws!;
    const s = crewed('catapult');
    const without = crewed('bigDock');
    const [a, b] = [go(quiet, s, 1), go(quiet, without, 1)];
    expect(b.colonies.moon.materials.metal - a.colonies.moon.materials.metal).toBeCloseTo(uses.metal, 5);
    expect(a.colonies.mars.stores.parts.earth - b.colonies.mars.stores.parts.earth).toBeCloseTo(brings.parts, 5);
    const held = go(quiet, { ...s, hold: { world: 'mars', started: s.month, ends: s.month + 26, peopleAtStart: 90 } }, 1);
    expect(held.colonies.moon.materials.metal).toBeCloseTo(200, 5);
    // What the next ship needs is never thrown away.
    const ship = portOf(quiet, s, 'moon')!.uses.metal;
    s.colonies.moon.materials.metal = ship + uses.metal - 1;
    expect(go(quiet, s, 1).colonies.moon.materials.metal).toBeCloseTo(ship + uses.metal - 1, 5);
  });
  test('a big dock makes the ships of the Moon larger', () => {
    const before = portOf(quiet, crewed('catapult'), 'moon')!;
    const s = go(quiet, crewed('bigDock'), 1);
    const after = portOf(rulesFor(quiet, s, 'moon'), s, 'moon')!;
    expect(after.carriesTimes).toBeCloseTo(before.carriesTimes * 1.4, 5);
    expect(after.seatsTimes).toBeCloseTo(before.seatsTimes * 1.5, 5);
  });
  test('a helium mine earns money', () => {
    const [a, b] = [go(quiet, crewed('heliumMine'), 1), go(quiet, crewed('bigDock'), 1)];
    expect(a.cash - b.cash).toBeGreaterThan(3);
  });
});
