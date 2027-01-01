// Sound and big scenes: what is heard and shown when, and music without wrong notes.
import { describe, expect, test } from 'vitest';
import { advance, apply, gameData as data, newGame, placeOf, type Action, type GameState } from '../src/sim';
import { showFor } from '../src/ui/scene/shows';
import { SOUNDS, type Room, type SoundName } from '../src/ui/sound/effects';
import { moodOf, soundsOf } from '../src/ui/sound/listen';
import { barLong, barOf, MOODS, type MoodName } from '../src/ui/sound/tunes';
import { byHand, crate, go, town } from './helpers';

const moods = Object.keys(MOODS) as MoodName[];
const start = (more: Partial<GameState> = {}, luck = 'a'): GameState => {
  const s = newGame(byHand, luck);
  return { ...s, cash: 5000, pads: [1, 2, 3].map(id => ({ ...s.pads[0], id, job: null })), ...more };
};
const mars = data.worlds[0];
const ship = (design = 1, load: Record<string, number> = { habitat: 1 }) => ({ design, load });
const send = (world: string, n = 1): Action => ({ do: 'launch', world, ships: Array.from({ length: n }, () => ship()) });

describe('music', () => {
  test('the same bar always has the same notes, and none begins after its bar', () => {
    for (const mood of moods) for (let n = 0; n < 80; n++) {
      const bar = barOf(mood, n);
      expect(barOf(mood, n)).toEqual(bar);
      for (const x of bar) {
        expect(x.at).toBeGreaterThanOrEqual(0);
        expect(x.at).toBeLessThan(barLong(mood));
        expect(x.loud).toBeGreaterThan(0);
        expect(x.loud).toBeLessThanOrEqual(1);
        expect(Number.isInteger(x.pitch) && x.pitch > 30 && x.pitch < 100).toBe(true);
      }
    }
  });
  test('the melody never rubs against the chord below it', () => {
    for (const mood of moods) for (let n = 0; n < 400; n++) {
      const bar = barOf(mood, n);
      const chord = bar.filter(x => x.voice === 'pad' || x.voice === 'bass');
      for (const x of bar.filter(y => y.voice === 'bell')) for (const y of chord) expect([1, 11], `${mood} ${n}`).not.toContain(Math.abs(x.pitch - y.pitch) % 12);
    }
  });
  test('it rests now and then, and does not repeat itself all the time', () => {
    for (const mood of moods.filter(m => MOODS[m].busy > 0)) {
      const bars = Array.from({ length: 80 }, (_, n) => barOf(mood, n).filter(x => x.voice === 'bell'));
      expect(bars.filter(b => b.length === 0).length).toBeGreaterThan(16);
      expect(new Set(bars.map(b => JSON.stringify(b))).size).toBeGreaterThan(12);
    }
  });
  test('every place has its own, and an emergency, the final test and the end change it', () => {
    const s = start();
    expect(new Set(['earth', 'moon', 'mars', 'ceres', 'sky'].map(p => moodOf(s, p))).size).toBe(5);
    expect(moodOf({ ...s, hold: { world: 'mars', started: 1, ends: 27, peopleAtStart: 100 } }, 'mars')).toBe('quiet');
    expect(moodOf({ ...s, outcome: { kind: 'bankrupt', month: 9, title: '', why: [] } }, 'mars')).toBe('over');
  });
});

/** A sound machine that plays nothing, and complains about numbers that a real one would refuse. */
function silent(): { room: Room; notes: () => number } {
  let started = 0;
  const good = (...x: unknown[]) => x.forEach(n => { if (typeof n === 'number' && (!Number.isFinite(n) || n < 0)) throw new Error(`a wrong number: ${n}`); });
  const param = () => {
    const p = { value: 0, setValueAtTime: (v: number, t: number) => good(Math.abs(v), t), linearRampToValueAtTime: (v: number, t: number) => good(Math.abs(v), t), exponentialRampToValueAtTime: (v: number, t: number) => { good(v, t); if (v <= 0) throw new Error('an exponential ramp cannot reach zero'); } };
    return p;
  };
  const node = (): Record<string, unknown> => {
    let from = -1;
    const n: Record<string, unknown> = { gain: param(), frequency: param(), Q: param(), type: 'sine', loop: false, buffer: null };
    n.connect = (to: unknown) => to;
    n.start = (t: number) => { good(t); from = t; started++; };
    n.stop = (t: number) => { if (!(t > from)) throw new Error('stops before it starts'); };
    return n;
  };
  const ctx = { createGain: node, createOscillator: node, createBiquadFilter: node, createBufferSource: node };
  return { room: { ctx, dry: node(), hall: node(), hiss: {} } as unknown as Room, notes: () => started };
}

describe('sounds', () => {
  test('every sound can be played', () => {
    for (const [name, make] of Object.entries(SOUNDS)) {
      const { room, notes } = silent();
      make(room, 1);
      expect(notes(), name).toBeGreaterThan(0);
    }
  });
  test('decisions have a sound of their own', () => {
    const s = start({ month: mars.windows.firstMonth });
    const heard = (from: GameState, a: Action) => soundsOf(from, apply(data, from, a));
    expect(heard(s, send(mars.id))).toEqual(['launch']);
    expect(heard(s, { do: 'buildPad' })).toEqual(['build']);
    expect(heard(s, { do: 'hire', person: s.applicants[0]?.id ?? 1 }).length).toBeLessThanOrEqual(1);
    const t = town();
    t.colonies.mars.machines.push(crate('habitat', 99));
    const free = t.colonies.mars.map.findIndex((k, i) => k === 'openGround' && !t.colonies.mars.machines.some(m => m.spot === i));
    expect(heard(t, { do: 'place', world: 'mars', machine: 'mars/habitat/99', spot: free })).toEqual(['build']);
  });
  test('a month never brings more than three, and another game brings none', () => {
    let s = start();
    for (let i = 0; i < 60 && !s.outcome; i++) {
      const next = advance(data, s);
      expect(soundsOf(s, next, true).length).toBeLessThanOrEqual(3);
      expect(soundsOf(s, next, true).length).toBeGreaterThan(0);
      s = next;
    }
    expect(s.month).toBeGreaterThan(30);
    expect(soundsOf(s, start())).toEqual([]);
    expect(soundsOf(s, start({}, 'b'))).toEqual([]);
    expect(soundsOf(s, s)).toEqual([]);
  });
  test('an emergency drowns out everything else', () => {
    const s = town();
    const alarm = { id: data.emergencies[0].id, world: 'mars', hour: 1, at: {}, done: [], teams: 2, teamsEachHour: 2, saved: 0, died: 0, lost: [], damaged: 0, drained: 0 } as unknown as GameState['alarm'];
    const next = { ...s, month: s.month + 1, alarm };
    expect(soundsOf(s, next)).toEqual<SoundName[]>(['alarm']);
    expect(moodOf(next, 'mars')).toBe('danger');
  });
});

describe('big scenes', () => {
  const window = mars.windows.firstMonth;
  test('the first ship to Mars fills the screen, and only one scene for each window', () => {
    const s = start({ month: window });
    const one = apply(data, s, send(mars.id));
    expect(showFor(s, one, 'big', false)).toMatchObject({ kind: 'launch', from: 'earth' });
    // Later in the same month another town gets a ship too.
    const two = { ...one, flights: [...one.flights, { ...one.flights[0], id: 'mars-2/flight1' }] };
    expect(showFor(one, two, 'big', false)).toBeNull();
    for (const [wish, running] of [['never', false], ['big', true]] as const) expect(showFor(s, one, wish, running)).toBeNull();
  });
  test('the road to the Moon is shown once, because it is open every month', () => {
    const s = start({ month: 3 });
    const one = apply(data, s, send('moon'));
    expect(showFor(s, one, 'big', false)?.kind).toBe('launch');
    const later = go(data, one, 2);
    expect(showFor(later, apply(data, { ...later, cash: 5000 }, send('moon')), 'big', false)).toBeNull();
  });
  test('"only the first" leaves out the later windows', () => {
    const s = start({ month: window });
    s.colonies.mars = { ...s.colonies.mars, flightsSent: 2 };
    const next = apply(data, s, send(mars.id));
    expect(showFor(s, next, 'big', false)?.kind).toBe('launch');
    expect(showFor(s, next, 'first', false)).toBeNull();
  });
  test('the scene of a landing shows exactly the ships that the rules lost', () => {
    let lost = 0;
    for (let i = 0; i < 40; i++) {
      let s = apply(data, start({ month: window }, `luck${i}`), send(mars.id, 2));
      s.flights[0].ships.forEach(x => (x.risk = 50));
      s = go(data, s, mars.travelMonths - 1);
      if (s.outcome || !s.flights.length) continue;
      const next = advance(data, s);
      const show = showFor(s, next, 'big', false);
      if (show?.kind !== 'landing') throw new Error('a landing without a scene');
      // No customer has a rocket on a pad, so every lost rocket is one of these ships.
      const gone = next.tally.rocketsLost - s.tally.rocketsLost;
      expect(show.ships.filter(x => x.lost).length, `luck${i}`).toBe(gone);
      expect(show.title.includes('lost')).toBe(gone > 0);
      lost += gone;
    }
    expect(lost).toBeGreaterThan(8);
  });
  test('an explorer that reaches a new world is shown', () => {
    const s = town();
    const next: GameState = { ...s, month: s.month + 1, reached: { venus: s.month + 1 } };
    expect(showFor(s, next, 'first', false)).toMatchObject({ kind: 'arrival', to: 'venus', title: placeOf(data, 'venus')!.name });
  });
});
