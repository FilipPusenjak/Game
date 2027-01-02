// Nobody who built this could hear it. So the notes are checked: do the bars add up, is everything in tune,
// is the breath of the ground where it was promised, and does every sound have a recipe that works?
import { beforeAll, describe, expect, it } from 'vitest';
import { Band, COMES, makeDesk, rehearse, SHARED } from '../src/game3d/tones/band';
import { iron, make, nearest, newborn, hen, holds, RATE } from '../src/game3d/tones/samples';
import { ASKS, barOf, plan, TUNES, WHOLE, type Note, type TuneName, type Who } from '../src/game3d/tones/score';
import { NOISES, type NoiseName } from '../src/game3d/tones/noises';
import type { Room } from '../src/game3d/tones/tools';
import { syllables, voiceOf } from '../src/game3d/tones/voices';

const names = Object.keys(TUNES) as TuneName[];
/** A whole tune, with all its notes one after the other. */
function whole(name: TuneName) {
  let t = 0;
  const notes: (Note & { t: number; section: string })[] = [];
  for (let i = 0; i < plan(name).length; i++) {
    const b = barOf(name, i);
    for (const n of b.notes) notes.push({ ...n, t: t + n.at, section: b.section });
    t += b.long;
  }
  return { notes, long: t };
}
const UNTUNED: Who[] = ['drum', 'boom', 'shaker', 'block'];
/** What everybody plays who can carry a melody, for finding the breath in it. */
const melodies = (name: TuneName) => {
  const by = new Map<Who, (Note & { t: number; section: string })[]>();
  for (const n of whole(name).notes) if (!UNTUNED.includes(n.who)) by.set(n.who, [...(by.get(n.who) ?? []), n]);
  return [...by.values()].map(v => v.sort((a, b) => a.t - b.t || b.pitch - a.pitch));
};
/** Is this row of steps somewhere in the melody, in any key? Chords under it may be skipped. */
function finds(name: TuneName, tune: number[], section?: string, patience = 7.5) {
  const steps = tune.slice(1).map((x, i) => x - tune[i]);
  return melodies(name).some(line => line.some((first, i) => {
    if (section && first.section !== section) return false;
    let at = i;
    for (const s of steps) {
      const want = line[at].pitch + s;
      let next = -1;
      for (let j = at + 1; j < line.length && line[j].t - line[at].t < patience; j++) if (line[j].pitch === want && line[j].t > line[at].t + 0.05) { next = j; break; }
      if (next < 0) return false;
      at = next;
    }
    return true;
  }));
}

describe('the music', () => {
  it('has a tune for every name in the plan', () => {
    for (const n of ['title', 'landing', 'town', 'drive', 'danger', 'night', 'cave', 'race', 'storm', 'dark', 'birth', 'home', 'quiet']) expect(names).toContain(n);
  });
  it.each(names)('%s: notes stay inside their bars, and can be played by who plays them', name => {
    for (let i = 0; i < plan(name).length; i++) {
      const b = barOf(name, i);
      expect(b.long).toBeGreaterThan(0.8);
      for (const n of b.notes) {
        expect(n.at).toBeGreaterThanOrEqual(0);
        expect(n.at).toBeLessThan(b.long);
        expect(n.loud).toBeGreaterThan(0);
        expect(n.loud).toBeLessThanOrEqual(1.25);
        // A sample that is played much too high sounds like a mouse.
        if (!UNTUNED.includes(n.who)) expect(Math.abs(n.pitch - nearest(n.who, n.pitch)), `${n.who} ${n.pitch}`).toBeLessThanOrEqual(7);
      }
    }
  });
  it.each(names)('%s: no two notes grind against each other for long', name => {
    const notes = whole(name).notes.filter(n => !UNTUNED.includes(n.who));
    const bad: string[] = [];
    for (let i = 0; i < notes.length; i++) for (let j = i + 1; j < notes.length && notes[j].t < notes[i].t + 12; j++) {
      const [a, b] = [notes[i], notes[j]];
      const gap = Math.abs(a.pitch - b.pitch);
      if (gap !== 1 && gap !== 13) continue;
      const both = Math.min(a.t + a.long, b.t + b.long) - Math.max(a.t, b.t);
      if (both > 0.35) bad.push(`${a.who} ${a.pitch} and ${b.who} ${b.pitch} at ${a.t.toFixed(1)} for ${both.toFixed(2)}`);
    }
    expect(bad).toEqual([]);
  });
  it('is in the same key everywhere, so that one tune can fade into the next', () => {
    const key = [2, 4, 6, 7, 9, 11, 1];
    for (const name of names) {
      const notes = whole(name).notes.filter(n => !UNTUNED.includes(n.who));
      const out = notes.filter(n => !key.includes(n.pitch % 12) && !(TUNES[name].guests ?? []).includes(n.pitch % 12));
      // Vane's trumpet is allowed one wrong note. She would call it jazz.
      expect(out.length, name).toBeLessThanOrEqual(name === 'race' ? 3 : 0);
    }
  });
  it('hides the breath of the ground in everything', () => {
    for (const name of ['title', 'town', 'night', 'drive', 'cave', 'race', 'dark', 'birth', 'home'] as TuneName[]) expect(finds(name, ASKS), name).toBe(true);
    // In the quiet one there is a hole in the middle of it, ten seconds long.
    expect(finds('quiet', ASKS, undefined, 11)).toBe(true);
  });
  it('plays it to its end only once, when the pilot comes home', () => {
    // Everywhere it stops one step above its home, like a question.
    expect(ASKS[4] - WHOLE[4]).toBe(2);
    expect(finds('home', WHOLE, 'whole')).toBe(true);
    for (const name of names) if (name !== 'home') expect(barOf(name, 0).section === 'whole').toBe(false);
  });
  it('does not go on for ever without a breath, and does not come round too soon', () => {
    for (const name of names) expect(whole(name).long, name).toBeGreaterThan(70);
    for (const name of ['town', 'night', 'drive', 'title'] as TuneName[]) expect(whole(name).long, name).toBeGreaterThan(160);
  });
  it('the same part is not played in exactly the same way twice', () => {
    const p = plan('town');
    const [one, two] = p.map((x, i) => ({ ...x, i })).filter(x => x.section === 'a' && x.bar === 1).map(x => JSON.stringify(barOf('town', x.i).notes));
    expect(one).not.toBe(two);
  });
});

/** A machine that makes no sound, but notices nonsense. It counts what is started. */
function silent() {
  const started: string[] = [];
  const gains: { value: number }[] = [];
  const number = (x: unknown) => { if (typeof x !== 'number' || !Number.isFinite(x)) throw new Error(`not a number: ${String(x)}`); };
  const param = (value: number) => {
    const p = {
      // A gate that is open until it is told to begin lets one loud click through.
      value, setValueAtTime: (v: number, t: number) => { number(v); number(t); if (v <= 0.0001 && p.value === 1) throw new Error('this would click'); return p; }, linearRampToValueAtTime: (v: number, t: number) => { number(v); number(t); return p; },
      exponentialRampToValueAtTime: (v: number, t: number) => { number(v); number(t); if (v <= 0) throw new Error('this ramp cannot reach zero'); return p; },
      setTargetAtTime: (v: number, t: number, k: number) => { number(v); number(t); number(k); p.value = v; return p; }, cancelScheduledValues: () => p,
    };
    return p;
  };
  const node = (what: string) => ({
    what, gain: param(1), frequency: param(440), Q: param(1), playbackRate: param(1), pan: param(0), delayTime: param(0), threshold: param(0), knee: param(0), ratio: param(0), attack: param(0), release: param(0),
    buffer: null as unknown, loop: false, type: '', connect: (to: unknown) => to, disconnect: () => {}, setPeriodicWave: () => {},
    start: (t: number) => { number(t); started.push(what); }, stop: (t: number) => number(t),
  });
  const ctx = {
    sampleRate: 8000, currentTime: 0, destination: node('out'),
    createGain: () => { const n = node('gain'); gains.push(n.gain); return n; }, createOscillator: () => node('tone'), createBiquadFilter: () => node('filter'), createBufferSource: () => node('tape'),
    createStereoPanner: () => node('pan'), createConvolver: () => node('hall'), createDelay: () => node('delay'), createDynamicsCompressor: () => node('guard'), createPeriodicWave: () => ({}),
    createBuffer: (_: number, n: number) => ({ duration: n / 8000, length: n, getChannelData: () => new Float32Array(n) }),
  };
  return { ctx: ctx as unknown as BaseAudioContext, started, gains };
}
beforeAll(() => {
  class Shelf { length: number; duration: number; private a: Float32Array; constructor(o: { length: number }) { this.length = o.length; this.duration = o.length / RATE; this.a = new Float32Array(o.length); } getChannelData() { return this.a; } }
  (globalThis as { AudioBuffer?: unknown }).AudioBuffer = Shelf;
});

describe('the short sounds', () => {
  const needed = ['bell', 'hiss', 'patch', 'hook', 'rope', 'thump', 'step', 'jump', 'land', 'hen', 'lampOn', 'lampOff', 'hatch', 'breathIn', 'breathOut', 'stone', 'thunder', 'knock', 'door', 'present', 'yard', 'golden', 'paper', 'cry', 'ship', 'phone'];
  it('are all there', () => { for (const n of needed) expect(Object.keys(NOISES)).toContain(n); });
  it('all work, also many times in a row', () => {
    for (const n of Object.keys(NOISES) as NoiseName[]) {
      const m = silent();
      const r = { ctx: m.ctx, dry: m.ctx.destination, hall: m.ctx.destination, hiss: null } as unknown as Room;
      for (let i = 0; i < 9; i++) NOISES[n](r, 10 + i * 0.4);
      expect(m.started.length, n).toBeGreaterThan(8);
    }
  });
});

describe('the instruments', () => {
  const all: Who[] = ['piano', 'marimba', 'glass', 'pluck', 'bass', 'choir', 'strings', 'melodica', 'whistle', 'singer', 'brass', 'fiddle', 'accordion', 'drum', 'boom', 'shaker', 'block'];
  const fine = (a: Float32Array, what: string) => {
    let top = 0, sum = 0, jump = 0;
    for (let i = 0; i < a.length; i++) { top = Math.max(top, Math.abs(a[i])); sum += a[i]; if (i) jump = Math.max(jump, Math.abs(a[i] - a[i - 1])); }
    expect(Number.isFinite(sum), what).toBe(true);
    expect(top, what).toBeGreaterThan(0.2);
    expect(top, what).toBeLessThanOrEqual(1.01);
    expect(Math.abs(sum / a.length), what).toBeLessThan(0.01);
    return jump;
  };
  it('give clean tones', () => { for (const w of all) fine(make(w, nearest(w, 64)), w); });
  it('can hold a tone without a click where it begins again', () => {
    for (const w of all.filter(holds)) { const a = make(w, nearest(w, 67)); expect(Math.abs(a[0] - a[a.length - 1]), w).toBeLessThan(fine(a, w) * 1.2 + 0.001); }
  });
  it('the bell, the hens and the child are there, and the child does not cry for long', () => {
    for (let i = 0; i < 5; i++) fine(iron(i), 'bell');
    for (let i = 0; i < 4; i++) fine(hen(i), 'hen');
    const child = newborn();
    fine(child, 'child');
    expect(child.length / RATE).toBeLessThan(4);
  });
  it('can play every tune from its first bar to its last', () => {
    for (const name of names) { const m = silent(); expect(rehearse(makeDesk(m.ctx), name, plan(name).length)).toBeGreaterThan(70); expect(m.started.length, name).toBeGreaterThan(60); }
  });
  it('the town begins with one piano, and everybody else comes one after the other', () => {
    for (const name of SHARED) {
      const m = silent();
      const band = new Band(makeDesk(m.ctx), name);
      band.layers(0, 0);
      const count = (n: number) => { band.layers(n, 0); const before = m.started.length; for (let i = 0; i < 12; i++) for (const x of barOf(name, i).notes) band.play(x, i * 3 + x.at); return m.started.length - before; };
      const piano = Array.from({ length: 12 }, (_, i) => barOf(name, i).notes.filter(x => x.who === 'piano').length).reduce((a, b) => a + b, 0);
      expect(piano, name).toBeGreaterThan(8);
      expect(count(0), name).toBe(piano);
      expect(count(0.45), name).toBeGreaterThan(piano);
      expect(count(1), name).toBeGreaterThan(count(0.45));
    }
    expect(COMES.piano).toBeUndefined();
  });
});

describe('the voices', () => {
  const crew = ['rosa', 'uma', 'ben', 'ada', 'tom', 'noor', 'jun', 'olga', 'vane', 'biscuit', 'percival', 'aunt', 'computer', 'pip', 'lotte', 'salma', 'nadia', 'irma', 'walter', 'hugo', 'bea', 'young', 'child'];
  it('everybody has their own, also somebody whom nobody knows yet', () => {
    const sounds = new Set(crew.map(c => JSON.stringify(voiceOf(c))));
    expect(sounds.size).toBe(crew.length);
    expect(voiceOf('goalie')).toEqual(voiceOf('goalie'));
    expect(voiceOf('goalie')).not.toEqual(voiceOf('lefty'));
  });
  it('children are high, and the great-aunt is slow', () => {
    for (const c of ['pip', 'lotte', 'child']) expect(voiceOf(c).hz).toBeGreaterThan(voiceOf('uma').hz);
    expect(voiceOf('aunt').pace!).toBeGreaterThan(0.14);
    expect(voiceOf('aunt').radio).toBe('bad');
  });
  it('speaks in syllables, and not for longer than it takes to read', () => {
    const s = syllables('Eight. And the pilot is in the ship.', voiceOf('uma'));
    expect(s.length).toBeGreaterThan(7);
    expect(s.length).toBeLessThan(13);
    expect(syllables('...', voiceOf('uma'))).toEqual([]);
    const long = syllables('And then, '.repeat(60), voiceOf('ben'));
    expect(long[long.length - 1].at).toBeLessThan(3);
  });
});
