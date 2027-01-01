// Titan: a town that must be warm and not too warm, boats on a lake with tides and storms, and tankers that end the need for Earth.
import { describe, expect, test } from 'vitest';
import {
  advance, apply, bearsAt, beside, bestSpot, bigGoal, boatsAt, cargoOf, crates, gameData as data, harbour, isOpen, moodReasons, mouldedTowns, needsYou, newGame, nextWindow, openOld, opensAgain, placeAll,
  planMonth, refuelsFor, rulesFor, sailPlan, shoreOf, sparePlastics, standing, stormsAt, tankerPlan, techOf, tideAt, tryTo, warmthIf, warmthNow, waterAt, whyNot, whyNotPlace, whyWaits, withTowns, worldOf,
  type Action, type GameData, type GameState, type Machine,
} from '../src/sim';
import { hasDrawing } from '../src/ui/scene/Building';
import { hasPicture } from '../src/ui/scene/Picture';
import { change, go, town } from './helpers';

const TITAN = 'kraken';
const quiet = (d: GameData) => {
  d.settings.missions.officeAtStart = null;
  d.settings.breakdowns.percentEachMonth = 0;
  d.events.forEach(e => (e.percentEachGap = 0));
  d.choices.forEach(c => (c.often = 0));
  d.emergencies.forEach(e => (e.often = 0));
  d.rocketParts.forEach(p => { p.risk = 0; p.landRisk = 0; });
  d.specials.first = 1e9;
  d.rival.from = 1e9;
  d.crises.first = 1e9;
  d.investors.payout.sharePercent = 0;
  d.newcomers.first = 1e9;
  d.sales.ideas.first = 1e9;
};
/** Nothing by chance, no weather, and no boat in trouble. */
const still = change(d => { quiet(d); worldOf(d, TITAN).lake!.riskTimes = 0; });
const titan = worldOf(data, TITAN);
const lake = titan.lake!;
const heat = titan.heat!;
const LUCKS = 'abcdefghij'.split('');
const WINDOW = nextWindow(titan, 250);

const passed = (d: GameData = still, month = WINDOW, luck = 'a'): GameState => {
  const s = town(80, luck, d, { habitat: 13, waterPlant: 6, greenhouse: 9, solarField: 9, reactor: 5, workshop: 4 });
  s.passed = [{ world: 'mars', month: 190, alive: 110, of: 112 }];
  s.reached = { titan: 200 };
  s.month = month;
  s.pads = [1, 2, 3, 4].map(id => ({ id, readyMonth: 0, job: null }));
  return s;
};
const { settler: CREW, ...FIRST } = titan.firstShip!;
const machinesOf = (list: Record<string, number>, id = 'here'): Machine[] =>
  Object.entries(list).flatMap(([cargo, n]) => Array.from({ length: n }, (_, i) => ({ id: `${id}/${cargo}/${i + 1}`, cargo, arrived: WINDOW, spot: null, perks: '', outUntil: 0, hitBy: null, repair: null })));
/** The same company with a town beside the lake, every building on a good square. */
const shore = (list: Record<string, number> = FIRST, people = CREW, d: GameData = still, luck = 'a'): GameState => {
  const s = passed(d, WINDOW + 20, luck);
  const c = s.colonies[TITAN];
  const local = (n: number) => ({ earth: 0, local: n });
  s.colonies[TITAN] = { ...c, people, machines: machinesOf(list), flightsSent: 1, lake: { ...c.lake!, next: 1e6, nextBlip: 1e6 }, stores: { ...c.stores, air: local(300), food: local(300), parts: local(20) } };
  const rules = withTowns(d, s);
  placeAll(rules, worldOf(rules, TITAN), s.colonies[TITAN]);
  return advance(d, { ...s, month: s.month - 1 });
};
const at = (s: GameState) => s.colonies[TITAN];
const rulesOf = (s: GameState, d: GameData = still) => rulesFor(d, s, TITAN);
const boat = (s: GameState) => standing(at(s)).find(m => cargoOf(data, m.cargo).boats)!;
const sail = (s: GameState, to: number | null, way: 'quick' | 'careful' = 'quick'): Action => ({ do: 'sail', world: TITAN, from: boat(s).id, to, way });
/** The town at a month with this much water. */
const atTide = (s: GameState, high: number): GameState => { let m = s.month; while (tideAt(lake, m) !== high) m++; return { ...s, month: m }; };

describe('the way to Titan', () => {
  test('is open once Mars has passed its test and an explorer has been there', () => {
    const s = passed();
    const open = (x: GameState) => isOpen(worldOf(withTowns(still, x), TITAN));
    expect([open(s), open({ ...s, reached: {} }), open({ ...s, passed: [] })]).toEqual([true, false, false]);
  });
  test('goes past Ceres, and every ship takes its fuel there', () => {
    const { tonnes } = titan.refuels!;
    const s = passed();
    const launch = (x: GameState): Action => ({ do: 'launch', world: TITAN, ships: [{ design: x.designs[0].id, load: { settler: 4, habitat: 1 } }] });
    s.colonies.ceres.materials.fuel = tonnes - 1;
    expect(whyNot(still, s, launch(s))).toMatch(/fuel/);
    s.colonies.ceres.materials.fuel = 2 * tonnes + 5;
    expect(refuelsFor(s, titan)).toBe(2);
  });
  test('its job is its own: nobody else has a lake, pours fuel or sends tankers', () => {
    expect(data.worlds.filter(w => w.lake).map(w => w.id)).toEqual([TITAN]);
    expect(data.cargo.filter(k => k.pours || k.boats).every(k => k.onlyTo?.join() === TITAN)).toBe(true);
    // And what it makes is for everybody else.
    expect(data.cargo.find(k => k.moulds)!.onlyTo?.length ?? 99).toBeGreaterThan(3);
  });
});

describe('warm, and not too warm', () => {
  test('the suggested first ship stands well in ten games out of ten', () => {
    for (const l of LUCKS) {
      const s = shore(FIRST, CREW, still, l);
      expect(at(s).machines.filter(m => m.spot === null), l).toEqual([]);
      expect(warmthNow(still, s, TITAN).filter(x => x.feels !== 'fine').map(x => x.machine.cargo), l).toEqual([]);
    }
  });
  test('the card about a square says exactly what happens there', () => {
    let seen = 0;
    for (const l of ['a', 'b', 'c']) {
      const s = shore({ ...FIRST, habitat: 3, steamHouse: 1 }, 24, still, l);
      const rules = rulesOf(s);
      const world = worldOf(rules, TITAN);
      for (const cargo of ['glowStove', 'coolFins', 'habitat', 'refinery']) {
        const [one] = machinesOf({ [cargo]: 1 }, 'new');
        const packed = { ...s, colonies: { ...s.colonies, [TITAN]: { ...at(s), machines: [...at(s).machines, one] } } };
        for (const spot of at(s).map.map((_, i) => i).filter(i => i % 3 === 0 && whyNotPlace(rules, world, at(packed), one.id, i) === null)) {
          const says = warmthIf(rules, world, at(packed), cargo, spot, one.id);
          const before = new Map(warmthNow(still, packed, TITAN).map(x => [x.machine.id, x]));
          const after = warmthNow(still, apply(still, packed, { do: 'place', world: TITAN, machine: one.id, spot } as Action), TITAN);
          const mine = after.find(x => x.machine.id === one.id)!;
          expect([mine.points, mine.feels]).toEqual([says.points, says.feels]);
          const turned = (to: string) => after.filter(x => x !== mine && x.feels === to && before.get(x.machine.id)!.feels !== to).map(x => x.machine.cargo).sort();
          expect(turned('frozen')).toEqual([...says.frozen].sort());
          expect(turned('melts')).toEqual([...says.melting].sort());
          seen++;
        }
      }
    }
    expect(seen).toBeGreaterThan(60);
  });
  /** Three buildings by hand: a home, and things on two squares beside it. */
  const home = (near: string[], ground = 'openGround') => {
    const s = shore({}, 12);
    const rules = rulesOf(s);
    const world = worldOf(rules, TITAN);
    const spot = at(s).map.findIndex((_, i) => beside(world, i).length === 4 && [i, ...beside(world, i)].every(j => !world.heat!.floors || !['shoreLow', 'shoreHigh', 'lakeEdge'].includes(at(s).map[j])));
    const map = at(s).map.slice();
    for (const i of [spot, ...beside(world, spot)]) map[i] = 'openGround';
    map[spot] = ground;
    const machines = [...machinesOf({ habitat: 1 }), ...near.map((k, i) => ({ ...machinesOf({ [k]: 1 }, `n${i}`)[0], spot: beside(world, spot)[i] }))].map((m, i) => (i === 0 ? { ...m, spot } : m));
    return { ...s, colonies: { ...s.colonies, [TITAN]: { ...at(s), map, machines } } } as GameState;
  };
  const feels = (s: GameState) => warmthNow(still, go(still, s, 1), TITAN).find(x => x.machine.cargo === 'habitat')!;
  test('a home alone freezes, a stove beside it helps, and three are too many', () => {
    expect(feels(home([])).feels).toBe('frozen');
    expect(feels(home(['glowStove'])).feels).toBe('fine');
    expect(feels(home(['glowStove', 'glowStove', 'glowStove'])).feels).toBe('melts');
    expect(feels(home(['glowStove', 'glowStove', 'glowStove', 'coolFins'])).points).toBe(feels(home(['glowStove', 'glowStove'])).points);
  });
  test('something broken gives no warmth', () => {
    const s = home(['glowStove']);
    const broken = { ...s, colonies: { ...s.colonies, [TITAN]: { ...at(s), stores: { ...at(s).stores, parts: { earth: 0, local: 0 } }, machines: at(s).machines.map(m => (m.cargo === 'glowStove' ? { ...m, repair: { tonnes: 9, months: 5 } } : m)) } } };
    expect(feels(broken).feels).toBe('frozen');
  });
  test('old hard ice carries more warmth than anything else', () => {
    const [ice] = Object.entries(heat.bears).sort((a, b) => b[1] - a[1])[0];
    expect(bearsAt(heat, ice)).toBeGreaterThan(bearsAt(heat, 'openGround'));
    expect(feels(home(['glowStove', 'glowStove'], ice)).feels).toBe('fine');
    expect(feels(home(['glowStove', 'glowStove'])).feels).toBe('melts');
  });
  test('what stands too warm is gone after exactly as many months as the screen says, and what cools down comes up again', () => {
    const s = go(still, home(['glowStove', 'glowStove', 'glowStove']), 1);
    const stands = (x: GameState) => standing(at(x)).some(m => m.cargo === 'habitat');
    expect(feels(s).sunk).toBe(2);
    expect(stands(go(still, s, heat.sinksIn - 2))).toBe(true);
    expect(stands(go(still, s, heat.sinksIn - 1))).toBe(false);
    const saved = { ...go(still, s, 2) };
    saved.colonies = { ...saved.colonies, [TITAN]: { ...at(saved), machines: at(saved).machines.filter(m => !m.id.startsWith('n1') && !m.id.startsWith('n2')) } };
    const later = go(still, saved, 4);
    expect(stands(later)).toBe(true);
    expect(at(later).heat!.sunk).toEqual({});
  });
  test('a frozen building does nothing, and a frozen home makes people unhappy', () => {
    const s = go(still, home([]), 1);
    const plan = planMonth(rulesOf(s), at(s), s.month);
    expect(plan.idle.map(x => x.why)).not.toContain('frozen'); // people still sleep there
    const cold = shore({ steamHouse: 1 }, 12);
    at(cold).machines = [{ ...at(cold).machines[0], spot: at(cold).map.indexOf('openGround') }, ...machinesOf({ coolFins: 1 }, 'x').map(m => ({ ...m, spot: beside(titan, at(cold).map.indexOf('openGround'))[0] }))];
    const then = go(still, cold, 1);
    expect(planMonth(rulesOf(then), at(then), then.month).idle.map(x => x.why)).toContain('frozen');
    const moans = (x: GameState) => moodReasons(rulesOf(x), worldOf(rulesOf(x), TITAN), at(x), x.month, planMonth(rulesOf(x), at(x), x.month)).find(r => r.words === 'Frozen homes')?.points ?? 0;
    expect([moans(s), moans(go(still, home(['glowStove']), 1))]).toEqual([-heat.mood, 0]);
    expect(needsYou(withTowns(still, s), s).some(n => n.id === `frost/${TITAN}`)).toBe(true);
  });
  test('rain makes everything a point colder, and the warm wind a point warmer', () => {
    const s = shore();
    const then = (id: string) => ({ ...s, colonies: { ...s.colonies, [TITAN]: { ...at(s), lake: { ...at(s).lake!, weather: { id, starts: s.month, ends: s.month + 2 } } } } });
    const first = (x: GameState) => warmthNow(still, x, TITAN)[0].points;
    expect([first(then('slowRain')) - first(s), first(then('dryWind')) - first(s)]).toEqual([-1, 1]);
  });
});

describe('the lake', () => {
  test('belongs to its luck number, and a boat can get to every place in it', () => {
    expect(newGame(data, 'a').colonies[TITAN].lake).toEqual(newGame(data, 'a').colonies[TITAN].lake);
    expect(new Set(LUCKS.map(l => newGame(data, l).colonies[TITAN].lake!.chart.join())).size).toBe(LUCKS.length);
    for (const l of LUCKS) {
      const s = shore(FIRST, CREW, still, l);
      const { chart, places } = at(s).lake!;
      expect(chart).toHaveLength(lake.wide * lake.deep);
      expect(places.map(p => p.place).sort()).toEqual(lake.places.map(p => p.id).sort());
      for (const p of places) {
        expect(waterAt(lake, at(s).lake!, p.spot).land, l).toBeFalsy();
        expect(whyNot(still, s, sail(s, p.spot)), `${l} ${p.place}`).toBeNull();
        // Even at low water there is a way, or the card knows when there will be one.
        const low = atTide(s, 0);
        if (!sailPlan(lake, low, TITAN, p.spot, 'quick')) expect(opensAgain(lake, at(s).lake!, low.month, p.spot)).toBeGreaterThan(low.month);
      }
    }
  });
  test('a boat brings what the card says, in the month that it says, and sails again by itself', () => {
    const s = atTide(shore(), 2);
    for (const p of at(s).lake!.places) {
      const { of } = shoreOf(lake, p.place);
      const plan = sailPlan(worldOf(rulesOf(s), TITAN).lake!, s, TITAN, p.spot, 'quick')!;
      expect(plan.of).toBe(of);
      if (plan.tonnes < lake.worthIt) continue;
      const sent = apply(still, s, sail(s, p.spot));
      expect(at(sent).lake!.trips).toHaveLength(1);
      const before = at(go(still, sent, plan.months - 1));
      const after = at(go(still, sent, plan.months));
      expect(before.lake!.brought).toBe(at(s).lake!.brought);
      expect(after.lake!.brought).toBe(at(s).lake!.brought + plan.tonnes);
      expect(after.lake!.orders[boat(s).id].to).toBe(p.spot);
    }
    const near = at(s).lake!.places.find(p => shoreOf(lake, p.place).id === 'ligeia')!;
    expect(at(go(still, apply(still, s, sail(s, near.spot)), 12)).lake!.brought).toBeGreaterThan(lake.holds);
  });
  test('the careful way is never quicker and never more dangerous', () => {
    let calmer = 0;
    for (const l of LUCKS) {
      const s = atTide(shore(FIRST, CREW, still, l), 2);
      for (const p of at(s).lake!.places) {
        const [quick, careful] = (['quick', 'careful'] as const).map(way => sailPlan(lake, s, TITAN, p.spot, way)!);
        expect(careful.months).toBeGreaterThanOrEqual(quick.months);
        expect(careful.risk).toBeLessThanOrEqual(quick.risk);
        if (careful.risk < quick.risk) calmer++;
        expect(quick.path.every((i, n) => n === 0 || !waterAt(lake, at(s).lake!, i).land)).toBe(true);
      }
    }
    expect(calmer).toBeGreaterThan(20);
  });
  test('trouble comes as often as the card says, costs half of the load, and nobody dies', () => {
    const rough = change(d => { quiet(d); worldOf(d, TITAN).lake!.riskTimes = 5; });
    let [wrong, expected, all] = [0, 0, 0];
    const s = atTide(shore(FIRST, CREW, rough), 2);
    const far = at(s).lake!.places.filter(p => shoreOf(lake, p.place).far);
    for (let n = 0; n < 240; n++) {
      const x = { ...s, luck: `rough${n}` };
      const to = far[n % far.length].spot;
      const rules = worldOf(rulesOf(x, rough), TITAN).lake!;
      const { risk } = sailPlan(rules, x, TITAN, to, 'quick')!;
      const [trip] = at(apply(rough, x, sail(x, to))).lake!.trips;
      wrong += trip.trouble ? 100 : 0;
      expected += risk;
      all++;
    }
    expect(Math.abs(wrong - expected) / all).toBeLessThan(8);
    for (let n = 0; n < 40; n++) {
      const x = { ...s, luck: `rough${n}` };
      const sent = apply(rough, x, sail(x, far[0].spot));
      const [trip] = at(sent).lake!.trips;
      if (!trip.trouble) continue;
      const home = go(rough, sent, trip.back - s.month);
      expect(at(home).lake!.brought).toBe(Math.floor(trip.tonnes / 2));
      expect(at(home).people).toBe(at(s).people);
      expect(at(home).machines.find(m => m.id === trip.from)!.repair ?? at(home).stores.parts).toBeTruthy();
      return;
    }
    throw new Error('No boat was ever in trouble.');
  });
  test('the tide opens and closes the shallows, and pumps stand still without water', () => {
    const s = shore({ ...FIRST, lakePump: 2 }, 24);
    const pumps = (high: number) => { const x = atTide(s, high); return planMonth(rulesOf(x), at(x), x.month).idle.filter(i => i.why === 'tide').length; };
    const grounds = standing(at(s)).filter(m => m.cargo === 'lakePump').map(m => lake.shores[at(s).map[m.spot!]]);
    expect(grounds).toHaveLength(2);
    for (const high of [0, 1, 2]) expect(pumps(high)).toBe(grounds.filter(g => !g.includes(high)).length);
    const shut = { ...at(s).lake!, chart: at(s).lake!.chart.map(w => (w === 'theThroat' ? 'mudFlats' : w === 'shallows' ? 'mudFlats' : w)) };
    const x = { ...atTide(s, 0), colonies: { ...s.colonies, [TITAN]: { ...at(s), lake: shut } } };
    const far = shut.places.find(p => shoreOf(lake, p.place).far)!;
    expect(whyWaits(lake, x, TITAN, { to: far.spot, way: 'quick' })).toMatch(/too low/);
    const opens = opensAgain(lake, shut, x.month, far.spot)!;
    expect(tideAt(lake, opens)).toBe(2);
    // The boat remembers, and leaves in that very month.
    const waits = apply(still, x, sail(x, far.spot));
    expect(at(waits).lake!.trips).toHaveLength(0);
    expect(at(go(still, waits, opens - x.month)).lake!.trips).toHaveLength(1);
  });
  test('storms are the same for everybody who looks, and always leave most of the water free', () => {
    for (let m = 250; m < 300; m++) {
      const now = stormsAt(lake, 'a', TITAN, m);
      expect([...now]).toEqual([...stormsAt(lake, 'a', TITAN, m)]);
      expect(now.size).toBeLessThan(12);
    }
  });
  test('captains who choose for themselves keep the boats busy, and nobody is asked any more', () => {
    const s = shore();
    expect(needsYou(withTowns(still, s), s).some(n => n.id === `sail/${TITAN}`)).toBe(true);
    const led = go(still, apply(still, s, { do: 'captains', world: TITAN, auto: true }), 1);
    expect(at(led).lake!.trips).toHaveLength(boatsAt(data, at(led), led.month).length);
    expect(needsYou(withTowns(still, led), led).some(n => n.id === `sail/${TITAN}`)).toBe(false);
    expect(at(go(still, led, 24)).lake!.brought).toBeGreaterThan(150);
  });
  test('every strange thing on the lake can be found, and gives something', () => {
    for (const find of lake.blips.finds) {
      const s = shore();
      const spot = at(s).lake!.places.find(p => shoreOf(lake, p.place).id === 'moray')!.spot - 1;
      const to = waterAt(lake, at(s).lake!, spot).land ? at(s).lake!.chart.findIndex((_, i) => sailPlan(lake, s, TITAN, i, 'quick') && !at(s).lake!.places.some(p => p.spot === i) && i !== harbour(lake)) : spot;
      const x = { ...s, colonies: { ...s.colonies, [TITAN]: { ...at(s), lake: { ...at(s).lake!, blip: { find: find.id, spot: to, ends: s.month + 9 } } } } };
      const plan = sailPlan(lake, x, TITAN, to, 'quick')!;
      const after = go(still, apply(still, x, sail(x, to)), plan.months);
      expect(at(after).lake!.found, find.id).toEqual([find.id]);
      expect(at(after).lake!.blip).toBeNull();
      if (find.card) expect(after.card?.id).toBe(find.card);
      else expect(after.news.some(n => n.title.startsWith('Found'))).toBe(true);
    }
  });
});

describe('tankers and plastics', () => {
  const FULL = { ...FIRST, habitat: 3, reactor: 2, fillingStation: 2, glowStove: 1 };
  /** Full tanks on Titan, and a moulding shop in the first town on Mars. */
  const pouring = (shops = ['mars'], list = FULL): GameState => {
    const s = shore(list, 30);
    at(s).materials = { ...at(s).materials, fuel: 200, plastics: 150, tar: 100 };
    for (const id of shops) {
      const rules = rulesFor(still, s, id);
      const c = { ...s.colonies[id], machines: [...s.colonies[id].machines, ...machinesOf({ mouldShop: 1 }, id)] };
      const free = bestSpot(rules, worldOf(rules, id), c, 'mouldShop') ?? standing(c).find(m => m.cargo === 'solarField')!.spot!;
      c.machines = c.machines.filter(m => m.spot !== free).map(m => (m.id === `${id}/mouldShop/1` ? { ...m, spot: free } : m));
      s.colonies[id] = c;
    }
    return s;
  };
  test('the money on the card is the money that comes, and the tonnes too', () => {
    const s = pouring();
    const plan = tankerPlan(still, s);
    expect(plan.pours).toBeGreaterThan(0);
    expect(plan.stops.reduce((n, x) => n + x.gets, 0) + plan.sold).toBeLessThanOrEqual(plan.pours + 0.01);
    // The same company with tankers that find no buyers is poorer by exactly that.
    const nobody = structuredClone(still);
    nobody.tankers.tonneMillions = 0;
    expect(plan.pays).toBeGreaterThan(0);
    const [after, without] = [go(still, s, 1), go(nobody, s, 1)];
    // What the tankers take is decided at the end of the month, when the boats and the refinery are done.
    expect(Math.abs(after.cash - without.cash - plan.pays)).toBeLessThan(0.3);
    const there = after.colonies.mars.materials.plastics - s.colonies.mars.materials.plastics;
    expect(there).toBeGreaterThan(0);
  });
  test('the player says who comes first', () => {
    const s = pouring();
    s.colonies.ceres = { ...s.colonies.ceres, people: 10 };
    const sold = data.tankers.first.map(f => tankerPlan(still, apply(still, s, { do: 'tankers', world: TITAN, first: f.id } as Action)));
    const shop = (p: ReturnType<typeof tankerPlan>) => p.stops.filter(x => x.of === 'plastics').reduce((n, x) => n + x.gets, 0);
    const port = (p: ReturnType<typeof tankerPlan>) => p.stops.filter(x => x.of === 'fuel').reduce((n, x) => n + x.gets, 0);
    expect(shop(sold[0])).toBeGreaterThanOrEqual(Math.max(shop(sold[1]), shop(sold[2])));
    expect(port(sold[1])).toBeGreaterThanOrEqual(Math.max(port(sold[0]), port(sold[2])));
    expect(sold[2].sold).toBeGreaterThanOrEqual(Math.max(sold[0].sold, sold[1].sold));
    expect(new Set(sold.map(p => `${shop(p)}/${port(p)}/${p.sold}`)).size).toBe(3);
  });
  test('a town with a moulding shop makes its own spare parts, and the last ones no longer come from Earth', () => {
    const parts = (shop: boolean) => {
      const s = pouring(shop ? ['mars'] : []);
      const { mars } = s.colonies;
      // No workshop, and spare parts from Earth for a while.
      s.colonies.mars = { ...mars, machines: mars.machines.filter(m => m.cargo !== 'workshop'), stores: { ...mars.stores, parts: { earth: 40, local: 0 } } };
      const later = go(still, s, 12);
      return { later, flow: planMonth(rulesFor(still, later, 'mars'), later.colonies.mars, later.month).flows.parts };
    };
    const [without, now] = [parts(false), parts(true)];
    expect(without.flow.earth).toBeGreaterThan(0);
    expect(now.flow.earth).toBe(0);
    // What came from Earth lies there untouched from the day the first plastics come.
    expect(now.later.colonies.mars.stores.parts.earth).toBeGreaterThan(without.later.colonies.mars.stores.parts.earth + 3);
    expect(now.later.colonies.mars.materials.kits).toBeGreaterThan(0);
    expect([mouldedTowns(still, without.later).done, mouldedTowns(still, now.later).done]).toEqual([0, 1]);
  });
  test('sparePlastics never promises more than the refinery makes and the tanks hold', () => {
    const s = pouring();
    expect(sparePlastics(still, s)).toBeGreaterThan(0);
    expect(sparePlastics(still, pouring(['mars', 'moon']))).toBeLessThan(sparePlastics(still, s));
    expect(sparePlastics(still, passed())).toBe(0);
  });
  test('the big goal is plastics for every town', () => {
    const s = pouring();
    for (const p of data.solarSystem.places) if (p.trip) s.reached[p.id] = 100;
    for (const w of data.worlds) if (w.opens && w.peopleLiveHere && s.colonies[w.id].people === 0) s.colonies[w.id] = { ...s.colonies[w.id], people: 10, beams: 90 };
    s.holidays = { ...s.holidays, rested: 100 };
    for (const id of Object.keys(s.colonies)) s.colonies[id] = { ...s.colonies[id], beams: 90 };
    s.colonies.europa = { ...s.colonies.europa, sea: { ...s.colonies.europa.sea!, step: 5 } };
    expect(bigGoal(withTowns(still, s), s)!.title).toBe('Plastics for every town');
  });
});

describe('looking after it', () => {
  test('a mayor keeps a small town alive for eight years, in four games', () => {
    for (const l of ['a', 'b', 'c', 'd']) {
      const d = change(x => { quiet(x); x.settings.breakdowns.percentEachMonth = data.settings.breakdowns.percentEachMonth; });
      const s = shore(FIRST, CREW, d, l);
      at(s).lake = { ...at(s).lake!, next: s.month + 6, nextBlip: s.month + 9 };
      expect(tryTo(d, s, { do: 'mayor', world: TITAN, style: 'carefulMayor', budget: 200, calls: false, rules: true })).toBe(true);
      let x = s;
      for (let i = 0; i < 96 && !x.outcome; i++) {
        x.cash = 2000;
        x.colonies.ceres.materials.fuel = 90;
        x = go(d, x, 1);
        if (x.card) x = apply(d, x, { do: 'choose', option: data.choices.find(k => k.id === x.card!.id)!.options.length - 1 } as Action);
      }
      expect(at(x).people, l).toBeGreaterThan(CREW);
      expect(warmthNow(d, x, TITAN).filter(w => w.sunk >= 3).length, l).toBe(0);
      expect(standing(at(x)).some(m => cargoOf(data, m.cargo).pours), l).toBe(true);
      expect(crates(at(x)).length, l).toBeLessThan(5);
    }
  });
  test('a game from before Titan opens, with a lake that belongs to its luck number', () => {
    const s = passed();
    const old = structuredClone(s) as unknown as { colonies: Record<string, unknown> };
    delete old.colonies[TITAN];
    const back = openOld(data, old as unknown as GameState);
    expect(back.colonies[TITAN]).toEqual(newGame(data, s.luck).colonies[TITAN]);
    expect(Object.values(back.colonies).every(c => c.materials.plastics === 0 && c.materials.tar === 0)).toBe(true);
  });
  test('"What now?" leads to the loading screen only while a ship could leave', () => {
    const { refinery: _, ...without } = FIRST as Record<string, number>;
    const s = shore(without);
    at(s).materials.tar = 90;
    const cook = (month: number) => needsYou(withTowns(still, s), { ...s, month }).find(n => n.id === `cook/${TITAN}`)!;
    expect(cook(nextWindow(titan, s.month)).where).toBe('load');
    const later = cook(nextWindow(titan, s.month) + 3);
    expect(later.where).toBe('world');
    expect(later.text).toContain('The next window opens in');
  });
  test('everything new has a picture', () => {
    for (const k of data.cargo.filter(k => k.type === 'machine' && (k.onlyTo?.includes(TITAN) || k.moulds))) expect(hasDrawing(k.id), k.id).toBe(true);
    for (const c of data.choices.filter(c => JSON.stringify(c).includes(TITAN))) expect(c.art === 'person' || hasPicture(c.art), c.id).toBe(true);
  });
  test('its row of ideas has one question, and the great discovery asks for answers from the deep', () => {
    const row = data.technology.filter(t => t.row === techOf(data, 'coldSleep').row);
    expect(row.length).toBeGreaterThan(11);
    expect(new Set(row.filter(t => t.fork).map(t => t.fork)).size).toBe(1);
    expect(row.filter(t => t.great).map(t => t.id)).toEqual(['coldSleep']);
  });
});
