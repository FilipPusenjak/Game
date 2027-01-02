// The new game in 3D, without its pictures: the land, the landing, the town, the drive and the story.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import mars from '../src/game3d/data/mars.json';
import story from '../src/game3d/data/story.json';
import { AHEAD, DOOR, drive, inStorm, newRover, steer, stonePlaces, stormAt } from '../src/game3d/rules/drive';
import { autopilot, fly, HARD, landingStars, newFlight } from '../src/game3d/rules/flight';
import { alongCanyon, CANYON, END, makeLand, PAD } from '../src/game3d/rules/land';
import { allSpots, flatEnough, GOOD_TOWN, groundAt, sums, townStars, type Stands } from '../src/game3d/rules/town';

const land = makeLand();
const step = 1 / 60;
const nothing = { engine: 0, x: 0, z: 0 };

/** Drives home from the end of the canyon with the storm behind, like somebody who never goes faster than "top". */
function home(top: number, { late = 0, quick = 1 } = {}) {
  const from = { x: END.x - 12, z: END.z + 5 };
  let r = newRover(from.x, from.z, Math.atan2(338 - from.x, -124 - from.z), land);
  let dusty = 0;
  let deep = 0;
  let closest = 1e9;
  for (let t = 0; t < 120; t += step) {
    if (Math.hypot(r.x - DOOR.x, r.z - DOOR.z) < DOOR.r) return { how: dusty > 1 ? 'dusty' : 'ahead', t, closest };
    const front = stormAt(t + late);
    const depth = inStorm(r.x, r.z, front);
    if (depth > 0.15) dusty += step;
    deep = depth > 0.7 ? deep + step : Math.max(0, deep - step);
    if (deep > 13) return { how: 'rescued', t, closest };
    closest = Math.min(closest, front + r.x * AHEAD.x + r.z * AHEAD.z);
    r = drive(r, steer(r, -1, top), land, step, depth, t, { quick });
  }
  return { how: 'lost', t: 120, closest };
}

describe('the rules of the 3D game', () => {
  it('know nothing of the browser, the clock or chance', () => {
    const dir = new URL('../src/game3d/rules/', import.meta.url);
    const files = readdirSync(dir);
    expect(files.length).toBeGreaterThan(4);
    for (const f of files) {
      const code = readFileSync(new URL(f, dir), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
      expect(code, f).not.toMatch(/Math\.random|Date\.|performance\.|window\.|document\.|from 'three|from 'react|\.\.\/scene|\.\.\/hud/);
    }
  });

  it('draw the same land every time', () => {
    const other = makeLand();
    for (const [x, z] of [[0, 0], [120, -40], [-200, 90], [END.x, END.z]]) expect(other.at(x, z)).toBe(land.at(x, z));
    expect(other.boulders).toEqual(land.boulders);
  });
});

describe('landing', () => {
  it('is soft and in the middle when the autopilot does it', () => {
    let f = newFlight();
    while (f.how === 'flying' && f.time < 90) f = fly(f, autopilot(f, land), land, step);
    expect(f.how).toBe('down');
    expect(landingStars(f.hit!)).toBe(3);
    expect(f.fuel).toBeGreaterThan(0.3);
  });

  it('breaks the ship when nobody does anything', () => {
    let f = newFlight();
    while (f.how === 'flying' && f.time < 90) f = fly(f, nothing, land, step);
    expect(f.how).toBe('broken');
    expect(f.hit!.speed).toBeGreaterThan(HARD);
  });

  it('can be done by somebody with slow hands who only presses keys', () => {
    const results: string[] = [];
    for (let k = 0; k < 24; k++) {
      let f = newFlight();
      let on = false;
      const wait = Math.round((0.2 + (k % 6) * 0.06) / step);
      const slop = 0.7 + (k % 8) * 0.1;
      const presses: (typeof nothing)[] = [];
      while (f.how === 'flying' && f.time < 90) {
        const high = f.y - land.at(f.x, f.z);
        const [dx, dz] = [PAD.x - f.x, PAD.z - f.z];
        const off = Math.hypot(dx, dz);
        const safe = Math.max(3.2, Math.min(16, high * 0.24 * slop));
        if (-f.vy > safe + 1) on = true;
        if (-f.vy < safe - 1) on = false;
        if (high < 30 && off > 20) on = -f.vy > 0.5;
        const key = (gap: number, v: number) => { const a = Math.max(-9, Math.min(9, gap * 0.3)) - v; return Math.abs(a) < 1.6 ? 0 : Math.sign(a); };
        presses.push({ engine: on || (off > 25 && high < 110 && -f.vy > 3) ? 1 : 0, x: key(dx, f.vx), z: key(dz, f.vz) });
        f = fly(f, presses[presses.length - 1 - wait] ?? nothing, land, step);
      }
      results.push(f.how);
    }
    expect(results.filter(r => r === 'down').length).toBeGreaterThanOrEqual(21);
  });
});

describe('the first town', () => {
  it('works, and everybody likes it, when Uma builds it', () => {
    expect(sums(GOOD_TOWN).enough).toBe(true);
    expect(townStars(GOOD_TOWN)).toBe(3);
    for (const s of GOOD_TOWN) expect(flatEnough(land, s), s.id).toBe(true);
  });

  it('uses every crate once', () => {
    const count = (ids: string[]) => [...ids].sort();
    expect(count(GOOD_TOWN.map(t => t.id))).toEqual(count(mars.crates));
  });

  it('does not work when nobody looks at the ground', () => {
    const anywhere: Stands[] = [[0, 1], [0, 2], [0, 3], [2, 1], [2, 2], [2, 3]].map(([i, j], n) => ({ id: GOOD_TOWN[n].id, i, j, n }));
    const { has, needs, enough } = sums(anywhere);
    expect(enough).toBe(false);
    expect(has.air < needs.air || has.power < needs.power).toBe(true);
  });

  it('has enough flat squares, and some of every kind of ground', () => {
    const flat = allSpots.filter(s => flatEnough(land, s));
    expect(flat.length).toBeGreaterThan(45);
    for (const g of ['ice', 'high', 'plain'] as const) expect(flat.filter(s => groundAt(s) === g).length, g).toBeGreaterThanOrEqual(3);
  });
});

describe('the drive', () => {
  it('goes through the canyon without getting stuck', () => {
    const [x, z] = CANYON[0];
    let r = newRover(x, z, Math.atan2(CANYON[1][0] - x, CANYON[1][1] - z), land);
    let t = 0;
    while (t < 90 && Math.hypot(r.x - END.x, r.z - END.z) > 16) { r = drive(r, steer(r, 1), land, step); t += step; }
    expect(t).toBeLessThan(60);
  });

  it('has crystals that lie on the floor of the canyon', () => {
    const places = stonePlaces();
    expect(places).toHaveLength(7);
    for (const p of places) expect(alongCanyon(p.x, p.z).off).toBeLessThan(9);
  });

  it('is a race that a good driver wins, and a slow one does not', () => {
    const good = home(19);
    expect(good.how).toBe('ahead');
    // Never so far ahead that it gets boring.
    expect(good.closest).toBeLessThan(95);
    expect(home(15).how).toBe('ahead');
    expect(home(9).how).toBe('rescued');
    // Every choice can be won: with a heavy robot on board, and with a late start.
    expect(home(17, { quick: 0.9 }).how).toBe('ahead');
    expect(home(17, { late: 3 }).how).toBe('ahead');
  });
});

describe('the story', () => {
  const known = new Set(Object.keys(mars.crew));
  const lines: [string, string][] = [];
  const walk = (x: unknown): void => {
    if (Array.isArray(x) && x.length === 2 && typeof x[0] === 'string' && typeof x[1] === 'string' && known.has(x[0])) lines.push(x as [string, string]);
    else if (Array.isArray(x)) x.forEach(walk);
    else if (x && typeof x === 'object') Object.values(x).forEach(walk);
  };
  walk(story);

  it('is told only by people who are there', () => {
    expect(lines.length).toBeGreaterThan(40);
    for (const part of ['intro', 'dream', 'far', 'build', 'ready', 'evening', 'call', 'drive', 'found', 'storm'] as const) {
      for (const [who, text] of story[part]) { expect(known.has(who), `${part}: ${who}`).toBe(true); expect(text.length).toBeLessThan(175); }
    }
  });

  it('has an answer to everything that can happen', () => {
    for (const s of [1, 2, 3] as const) expect(story.landed[s].length).toBeGreaterThan(0);
    for (const how of ['ahead', 'dusty', 'rescued'] as const) expect(story.home[how].length).toBeGreaterThan(0);
    expect(story.choices).toHaveLength(3);
    for (const c of story.choices) expect(story.after[c.id as keyof typeof story.after].length).toBeGreaterThan(0);
    for (const who of known) if (who !== 'vane') expect(story.chat[who as keyof typeof story.chat].length, who).toBeGreaterThanOrEqual(2);
  });
});
