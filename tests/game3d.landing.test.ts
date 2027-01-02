// The three later landings of the 3D game: everybody can land them, and nothing in them is left to chance.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import words from '../src/game3d/data/landings.json';
import { autopilot, fly, heightOver, type Flight, type Hands, type Pad } from '../src/game3d/rules/flight';
import { makeLand, PAD } from '../src/game3d/rules/land';
import {
  away, blows, CARGO, gustNow, keepPlace, KINDS, LAST_FROM, LAST_GUSTS, LAST_PAD, mustThrow, padTwo, parcel, parcelAt, pilotLast, pilotTwo, placeAt, practiceStars, SIMULATOR,
  THROW_AT, throwOut, TOO_HEAVY, TRACE, TWO_FROM, WARNS, whenAt, WITHOUT, type Cargo,
} from '../src/game3d/rules/landings';

const land = makeLand();
const STEP = 1 / 60;
interface Way { from: Flight; pad: (gone: boolean) => Pad; throws?: Cargo; auto: (f: Flight, pad: Pad) => Hands }
const ways: [string, Way][] = [
  ...CARGO.map((c): [string, Way] => [`ship two without the ${c}`, { from: TWO_FROM, pad: gone => padTwo(gone ? WITHOUT[c].heavy : TOO_HEAVY), throws: c, auto: (f, pad) => pilotTwo(f, land, pad) }]),
  ...KINDS.map((k): [string, Way] => [`the simulator, ${k}`, { from: SIMULATOR[k].from, pad: () => SIMULATOR[k].pad, auto: (f, pad) => autopilot(f, land, pad) }]),
  ['the last landing', { from: LAST_FROM, pad: () => LAST_PAD, auto: f => pilotLast(f, land) }],
];

/** Flies one landing. What the hands do arrives some steps later. */
function land1(way: Way, hands: (f: Flight, pad: Pad) => Hands, late = 0) {
  let f = { ...way.from };
  let gone = false;
  let thrown: Flight | null = null;
  const q: Hands[] = [];
  const trace: number[] = [];
  while (f.how === 'flying' && f.time < 120) {
    const pad = way.pad(gone);
    if (way.throws && !gone && mustThrow(f, land)) { gone = true; f = throwOut(f, way.throws); thrown = f; }
    q.push(hands(f, pad));
    f = fly(f, q[q.length - 1 - late] ?? { engine: 0, x: 0, z: 0 }, land, STEP, pad);
    if (trace.length / TRACE.size <= f.time / TRACE.step || f.how !== 'flying') keepPlace(trace, f);
  }
  return { f, thrown, trace };
}
/** Somebody with slow hands: 0.2 to 0.5 seconds late, a key is down or it is not, and everybody brakes a little differently. */
function slow(k: number) {
  let on = false;
  const careful = 0.7 + (k % 8) * 0.1;
  const lazy = 1.2 + (k % 5) * 0.35;
  return (f: Flight, pad: Pad): Hands => {
    const high = heightOver(f, land);
    const off = away(f, PAD);
    const heavy = (pad.heavy ?? 1) >= TOO_HEAVY;
    const safe = Math.max(3.2, Math.min(16, (high * 0.24 * careful) / Math.sqrt(heavy ? 1 : pad.heavy ?? 1)));
    if (-f.vy > safe + 1) on = true;
    if (-f.vy < safe - 1) on = false;
    if (high < 30 && off > 20) on = -f.vy > 0.5;
    if (off > 60 && high < 50) on = f.vy < 1;
    const key = (way: number, speed: number) => {
      const more = (off > 110 ? (way / off) * 16 : Math.max(-9, Math.min(9, way * 0.3))) - speed;
      return heavy || Math.abs(more) < lazy ? 0 : Math.sign(more);
    };
    return { engine: on || heavy || (off > 25 && high < 110 && -f.vy > 3) ? 1 : 0, x: key(PAD.x - f.x, f.vx), z: key(PAD.z - f.z, f.vz) };
  };
}

describe.each(ways)('%s', (_name, way) => {
  it('is landed softly by its autopilot', () => {
    const { f } = land1(way, way.auto);
    expect(f.how).toBe('down');
    expect(f.hit!.speed).toBeLessThan(5);
    expect(f.hit!.off).toBeLessThan(8);
    expect(f.fuel).toBeGreaterThan(0.1);
  });
  it('is landed by at least nine of ten people with slow hands', () => {
    const all = Array.from({ length: 40 }, (_, k) => land1(way, slow(k), Math.round((0.2 + (k % 6) * 0.06) / STEP)).f);
    expect(all.filter(f => f.how === 'down').length).toBeGreaterThanOrEqual(36);
  });
  it('breaks the ship if nobody does anything', () => {
    expect(land1(way, () => ({ engine: 0, x: 0, z: 0 })).f.how).toBe('broken');
  });
});

describe('ship two', () => {
  it('is too heavy to stop, and can be stopped when something is gone', () => {
    const sinks = (heavy: number) => {
      let f: Flight = { ...TWO_FROM, vy: -6, vx: 0, vz: 0, y: 190 };
      for (let i = 0; i < 180; i++) f = fly(f, { engine: 1, x: 0, z: 0 }, land, STEP, padTwo(heavy));
      return f.vy;
    };
    expect(sinks(TOO_HEAVY)).toBeLessThan(-3);
    for (const c of CARGO) expect(sinks(WITHOUT[c].heavy)).toBeGreaterThan(4);
  });
  it('calls in time, and what goes out lands on free ground beside the ring', () => {
    for (const c of CARGO) {
      const { thrown } = land1(ways.find(([n]) => n.endsWith(c))![1], (f, pad) => pilotTwo(f, land, pad));
      expect(heightOver(thrown!, land)).toBeLessThanOrEqual(THROW_AT + 2);
      expect(heightOver(thrown!, land)).toBeGreaterThan(60);
      const p = parcel(thrown!, c, land);
      expect(Math.hypot(p.x - PAD.x, p.z - PAD.z)).toBeGreaterThan(PAD.r + 12);
      expect(Math.hypot(p.x - PAD.x, p.z - PAD.z)).toBeLessThan(150);
      expect(land.up(p.x, p.z)[1]).toBeGreaterThan(0.9);
      for (const b of land.boulders) expect(Math.hypot(b.x - p.x, b.z - p.z)).toBeGreaterThan(b.r);
      const end = parcelAt(p, p.long + 1);
      expect(end.down).toBe(true);
      expect(Math.abs(end.y - land.at(p.x, p.z))).toBeLessThan(0.5);
      expect(parcelAt(p, p.long * 0.5).y).toBeGreaterThan(end.y);
    }
  });
});

describe('the simulator', () => {
  it('shows a gust a second before it pushes', () => {
    const g = SIMULATOR.wind.gusts[0];
    expect(gustNow(SIMULATOR.wind.gusts, g.at - WARNS / 2)).toBe(g);
    expect(blows(g, g.at - 0.01)).toBe(0);
    expect(blows(g, g.at + g.long / 2)).toBeGreaterThan(0.5);
    expect(LAST_GUSTS.length).toBeGreaterThan(3);
  });
  it('keeps a flight as places, and knows who is ahead', () => {
    const way = ways.find(([n]) => n.endsWith('calm'))![1];
    const { f, trace } = land1(way, way.auto);
    expect(trace.every(Number.isInteger)).toBe(true);
    expect(trace.length / TRACE.size).toBeGreaterThan(f.time / TRACE.step - 1);
    // Small enough for the memory of a browser.
    expect(JSON.stringify(trace).length).toBeLessThan(12000);
    const at = placeAt(trace, 5)!;
    expect(Math.abs(whenAt(trace, at.y) - 5)).toBeLessThan(0.25);
    expect(placeAt(trace, 500)).toBeNull();
  });
  it('gives three stars for a landing that is quick and soft', () => {
    for (const k of KINDS) {
      expect(practiceStars(k, { speed: 3, off: 4 }, SIMULATOR[k].quick - 1)).toBe(3);
      expect(practiceStars(k, { speed: 3, off: 4 }, SIMULATOR[k].quick + 9)).toBe(2);
      expect(practiceStars(k, { speed: 8, off: 4 }, 5)).toBe(1);
    }
  });
});

describe('the words', () => {
  it('are there for everything that can go out, for every kind, and for everybody who is called', () => {
    const during = words.two.during as Record<string, string[]>;
    for (const c of CARGO) { expect(during[c]).toBeTruthy(); expect(during[`${c}Down`]).toBeTruthy(); }
    expect(words.two.choices.map(c => c.id)).toEqual([...CARGO]);
    for (const k of KINDS) { expect(words.simulator.kinds[k].name).toBeTruthy(); expect((words.simulator.during as Record<string, string[]>)[k]).toBeTruthy(); }
    for (const id of words.last.roll) expect((words.last.during as Record<string, string[] | null>)[id]?.[0]).toBe(id);
  });
  it('need no more than two lines', () => {
    const all = [words.two.during, words.simulator.during, words.simulator.end, words.last.during].flatMap(d => Object.values(d as Record<string, string[] | null>));
    for (const l of all) if (l) expect(l[1].length).toBeLessThan(90);
  });
  it('leave nothing of the rules to the browser', () => {
    for (const f of readdirSync('src/game3d/rules')) expect(readFileSync(`src/game3d/rules/${f}`, 'utf8')).not.toMatch(/Math\.random\(|Date\.now|window\.|from 'three'/);
  });
});
