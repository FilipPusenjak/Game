// The fleet: its four ships, the blade, the rope, and the whole mission played by the computer and by slow hands.
import { describe, expect, it } from 'vitest';
import crew from '../src/epic/data/crew.json';
import { aboard, falls, fly, FLY, KINDS, newFlight, pilot, SHIP, TOUCH, type Flight, type Kind } from '../src/epic/rules/arrive';
import type { Hands } from '../src/epic/rules/fire';
import * as F from '../src/epic/rules/fleet';
import { hold, holder, LEAN, newLean, type Lean } from '../src/epic/rules/lean';
import { BLADE, blocksAt, inWay, plough } from '../src/epic/rules/plough';
import { newRover } from '../src/epic/rules/rover';

const dt = 1 / 60;
const high = (x: number, z: number) => Math.sin(x / 130) * 5 + Math.cos(z / 170) * 6;
const land = { at: high, stones: () => [], solids: [] };
const p: F.Place = { land, at: F.spotsOf({ x: 200, z: -500 }) };
const sgn = (x: number) => (Math.abs(x) < 0.25 ? 0 : Math.sign(x));
const to = { x: 300, z: -200 };
const STILL: Hands = { ahead: 0, side: 0, burn: false };
/** One landing. "late" is how many seconds the hands are behind, and then they only have keys that are up or down. */
function come(k: Kind, seed: number, orbit: number, hand: (f: Flight) => Hands, late = 0) {
  let f = newFlight(k, to, high, SHIP[k].fuel - SHIP[k].drain * orbit, seed, orbit);
  const old = [f];
  while (!f.done && f.t < 200) { old.push(f); if (old.length > late * 60 + 1) old.shift(); let h = hand(old[0]); if (late) h = { side: sgn(h.side), ahead: sgn(h.ahead), burn: h.burn }; f = fly(f, h, to, high, dt); }
  return { f, off: Math.hypot(f.x - to.x, f.z - to.z) };
}
function play(e: F.Fleet, hand: (e: F.Fleet, t: number) => F.Moves, until = (q: F.Fleet) => q.part === 'done', most = 1500) {
  const list: F.Event[] = [];
  let t = 0;
  while (t < most && !until(e)) { const m = hand(e, t); const [q, ev] = F.act(e, m, p, dt); e = F.held(q, m); list.push(...ev); t += dt; }
  return { e, t, list };
}
const fresh = (n: number, heard = true, dead: string[] = []) => F.newFleet(p, F.castOf(dead), n, heard);
const ready = (e: F.Fleet): F.Fleet => ({ ...e, pads: e.pads.map(q => ({ state: 'ready' as const, blocks: [], beacon: 1 })) });
const call = (e: F.Fleet, k: Kind) => F.startOf(p, { ...e, now: k }, 'come');

describe('The fleet: four landings', () => {
  it('the computer brings all of them down in the middle, also on the last round, and also with slow hands', () => {
    for (const k of KINDS) for (const orbit of [0, 3]) for (const late of [0, 0.4]) for (let s = 1; s <= 6; s++) {
      const { f, off } = come(k, s, orbit, q => pilot(q, to, high, late), late);
      expect([k, orbit, late, f.done === 'crash', off < TOUCH.off]).toEqual([k, orbit, late, false, true]);
    }
  });
  it('whoever does nothing loses the ship', () => { for (const k of KINDS) expect(come(k, 3, 0, () => STILL).f.done).toBe('crash'); });
  it('the Halcyon does not find its place without the light', () => {
    for (let s = 1; s <= 8; s++) { const { f, off } = come('halcyon', s, 0, q => ({ ...STILL, burn: pilot(q, to, high).burn })); expect(f.done === 'crash' || off > TOUCH.off).toBe(true); }
  });
  it('the Meridian is pushed to the side as soon as it burns', () => {
    const way = (burn: boolean) => { let f = newFlight('meridian', to, () => 0, 17, 5); const from = falls(f, () => 0); for (let i = 0; i < 180; i++) f = fly(f, { ...STILL, burn }, to, () => 0, dt); const q = falls(f, () => 0); return Math.hypot(q.x - from.x, q.z - from.z); };
    expect(way(true)).toBeGreaterThan(way(false) + 10);
  });
  it('the Anselm lights its engines once, and whoever does it far too early falls with a dry tank', () => {
    const { f } = come('anselm', 2, 0, q => ({ ...pilot(q, to, high), burn: q.y < 900 }));
    expect([f.done, f.why]).toEqual(['crash', 'dry']);
  });
  it('every ship waits at a price', () => { for (const k of KINDS) { expect(SHIP[k].drain).toBeGreaterThan(0); expect(SHIP[k].fuel - 3 * SHIP[k].drain).toBeGreaterThan(SHIP[k].needs); expect(FLY[k].thrust).toBeGreaterThan(3.71 * 2); } });
});

describe('The fleet: the blade and the rope', () => {
  it('the blade takes a stone along, and leaves the others where they are', () => {
    const list = [{ x: 0, z: 5, r: 1.2, roll: 0 }, { x: 20, z: 5, r: 1.2, roll: 0 }];
    let blocks = list;
    for (let i = 0; i < 300; i++) blocks = plough({ ...newRover(0, i * 0.1, 0, land), speed: 6 }, blocks)[0];
    expect(blocks[0].z).toBeGreaterThan(29.9 + BLADE.ahead);
    expect(blocks[1]).toBe(list[1]);
  });
  it('the stones lie in the way, and never in the very middle', () => { for (let s = 0; s < 30; s++) for (const b of blocksAt({ x: 0, z: 0 }, s)) { expect(inWay({ x: 0, z: 0 }, b)).toBe(true); expect(Math.hypot(b.x, b.z)).toBeGreaterThan(5); } });
  const holds = (hand: (l: Lean) => number, people: number, late = 0) => { let l = newLean(4); const old = [l]; while (!l.done && l.t < 200) { old.push(l); if (old.length > late * 60 + 1) old.shift(); l = hold(l, hand(old[0]), people, dt); } return l; };
  it('a steady hand holds it until everybody is out, also half a second late', () => { for (const n of [0, 8, 14]) { expect(holds(holder, n).done).toBe('stands'); expect(holds(l => sgn(holder(l)), n, 0.5).done).toBe('stands'); } });
  it('whoever lets go, or only pulls, sees it fall', () => { for (const v of [0, 1, -1]) expect(holds(() => v, 10).done).toBe('falls'); });
  it('nobody climbs while it leans too far', () => { expect(hold({ ...newLean(1), tilt: LEAN.goes + 2 }, 0, 8, dt).out).toBe(0); });
});

describe('The fleet: the whole mission', () => {
  it('the computer brings everybody down, whoever is still alive at the beginning', () => {
    const ids = crew.resolute.map(c => c.id);
    for (const [n, heard, dead] of [[1, true, []], [2, false, []], [3, true, ids.slice(0, 6)], [4, false, ids]] as [number, boolean, string[]][]) {
      const { e, t } = play(fresh(n, heard, dead), (q, s) => F.helper(q, p, s));
      expect([n, e.part, e.lost, e.dead, e.reactor]).toEqual([n, 'done', [], [], true]);
      expect(t).toBeLessThan(600);
    }
  });
  it('somebody with slow hands does it too', () => {
    for (const n of [1, 2, 3]) {
      const old: F.Fleet[] = [];
      let cool = 0;
      const { e } = play(fresh(n, n !== 2), (q, t) => {
        old.push(q); if (old.length > 25) old.shift();
        const see = old[0].part === q.part && q.part !== 'board' ? { ...old[0], was: q.was } : q;
        let m = F.helper(see, p, t, 0.4);
        if (m.press || m.pick) { if (t < cool) m = { ...m, press: false, pick: 0 }; else cool = t + 0.7; }
        return { ...m, drive: { ...m.drive, ahead: sgn(m.drive.ahead), side: sgn(m.drive.side) } };
      });
      expect([n, e.part, e.lost, e.dead, e.reactor]).toEqual([n, 'done', [], [], true]);
    }
  });
  it('whoever has not heard Earth has time for one place only, and another round costs every ship fuel', () => {
    const board = (heard: boolean) => play(fresh(6, heard), (q, s) => F.helper(q, p, s), q => q.part === 'board').e;
    expect(board(true).pads.filter(q => q.state === 'ready').length).toBe(3);
    const e = board(false);
    expect(e.pads.filter(q => q.state === 'ready').length).toBe(2);
    const list = F.choices(e);
    expect(list).toContain('clear');
    const [q] = F.act({ ...e, pick: list.indexOf('clear') }, { ...F.REST, pass: true }, p, dt);
    expect([q.part, q.orbit]).toEqual(['ground', 1]);
    for (const k of KINDS) expect(F.fuelOf(q, k)).toBeLessThan(F.fuelOf(e, k));
  });
  it('a crash kills everybody aboard and blocks the place, and the next one goes somewhere else', () => {
    const { e, list } = play(call(ready(fresh(1)), 'meridian'), () => F.REST, q => q.part === 'board');
    expect(list).toContain('crash');
    expect(e.lost).toEqual(aboard('meridian').map(q => q.id));
    expect(e.ships.meridian.state).toBe('lost');
    expect(call(e, 'tern').to).toBe(e.pads.findIndex(q => q.state === 'ready'));
  });
  it('the last ship finds no good place and leans, and whoever does not come in time loses it', () => {
    const none = { ...fresh(1), pads: fresh(1).pads.map(q => ({ ...q, state: 'full' as const })) };
    const down = (k: Kind) => play(call(none, k), (q, s) => F.helper(q, p, s), q => q.part === 'rush').e;
    const people = play(down('anselm'), () => F.REST, q => q.part === 'board');
    expect(people.e.lost.length).toBe(aboard('anselm').length);
    const cargo = play(down('tern'), () => F.REST, q => q.part === 'board').e;
    expect([cargo.lost, cargo.reactor]).toEqual([[], false]);
  });
  it('whoever lets go of the rope half way loses only those who are still inside, and the one at the ladder', () => {
    const none = { ...fresh(1), pads: fresh(1).pads.map(q => ({ ...q, state: 'full' as const })) };
    const { e } = play(call(none, 'meridian'), (q, s) => (q.lean && q.lean.out > 0.55 ? F.REST : F.helper(q, p, s)), q => q.part === 'board');
    expect(e.lost.length).toBeGreaterThan(0);
    expect(e.lost.length).toBeLessThan(6);
    expect(e.lost).toContain('voss');
    expect(e.dead).toEqual(['tuilagi']);
    expect(Object.values(e.cast)).not.toContain('tuilagi');
  });
  it('whoever stays under the Halcyon is burnt, and whoever runs is not', () => {
    const go = (runs: boolean) => play(call(ready(fresh(2)), 'halcyon'), (q, s) => { const m = F.helper(q, p, s); return runs ? m : { ...m, go: F.REST.go }; }, q => q.part !== 'come', 120).list;
    expect(go(true)).not.toContain('burnt');
    expect(go(false)).toContain('burnt');
  });
  it('one can begin again with every part, and the rules never change what they were given', () => {
    const seen = new Set<string>();
    play(fresh(8, false), (q, s) => {
      if (!seen.has(q.part)) { seen.add(q.part); const was = JSON.stringify(q); F.act(q, F.helper(q, p, s), p, dt); expect(JSON.stringify(q)).toBe(was); if (!['after', 'done'].includes(q.part)) expect(F.startOf(p, q, q.part).part).toBe(q.part); }
      return F.helper(q, p, s);
    });
    expect([...seen].sort()).toEqual(['after', 'board', 'come', 'ground', 'hold', 'rush']);
  });
  it('everybody who comes has one name, and nobody is called like somebody who is here', () => {
    const all = [...KINDS.flatMap(aboard), ...crew.resolute, ...crew.amity].map(q => q.id);
    expect(new Set(all).size).toBe(all.length);
  });
});
