// What one hears in the dark, where one sees so little: the bell behind one's back, the gust before it comes, somebody who hums,
// a fuse, old joints, and a voice that nobody has heard before. All of it is made here and nothing is recorded.
import { channel } from '../ui/sound/player';

/** One tone that swells and fades, somewhere between left (-1) and right (1). */
function tone(hz: number, o: { at?: number; long: number; loud: number; pan?: number; kind?: OscillatorType; to?: number; rise?: number; cut?: number; shake?: [speed: number, much: number] }) {
  const c = channel();
  if (!c || o.loud < 0.0006) return;
  const { ctx, out } = c;
  const t = ctx.currentTime + 0.01 + (o.at ?? 0);
  const a = ctx.createOscillator();
  a.type = o.kind ?? 'sine';
  a.frequency.setValueAtTime(hz, t);
  if (o.to) a.frequency.exponentialRampToValueAtTime(o.to, t + o.long);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(o.loud, t + (o.rise ?? 0.006));
  g.gain.exponentialRampToValueAtTime(0.0001, t + o.long);
  if (o.shake) {
    const s = ctx.createOscillator();
    const m = ctx.createGain();
    s.frequency.value = o.shake[0];
    m.gain.value = hz * o.shake[1];
    s.connect(m).connect(a.frequency);
    s.start(t);
    s.stop(t + o.long);
  }
  const p = ctx.createStereoPanner();
  p.pan.value = Math.max(-1, Math.min(1, o.pan ?? 0));
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = o.cut ?? 6000;
  a.connect(f).connect(g).connect(p).connect(out);
  a.start(t);
  a.stop(t + o.long + 0.05);
}
function hiss(o: { at?: number; long: number; loud: number; hz: number; q?: number; pan?: number; rise?: number }) {
  const c = channel();
  if (!c) return;
  const { ctx, out } = c;
  const t = ctx.currentTime + 0.01 + (o.at ?? 0);
  const n = ctx.createBufferSource();
  n.buffer = c.hiss;
  n.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = o.hz;
  f.Q.value = o.q ?? 1;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(o.loud, t + (o.rise ?? 0.01));
  g.gain.exponentialRampToValueAtTime(0.0001, t + o.long);
  const p = ctx.createStereoPanner();
  p.pan.value = Math.max(-1, Math.min(1, o.pan ?? 0));
  n.connect(f).connect(g).connect(p).connect(out);
  n.start(t, Math.random());
  n.stop(t + o.long + 0.05);
}

/** The iron star, so loud (0 to 1), on this side. Far away one hears only the deep part of it. */
export function star(loud: number, pan = 0) {
  const near = loud * loud;
  for (const [k, l, s] of [[1, 1, 3.4], [2.02, 0.55 * near, 2.4], [2.76, 0.5 * near, 1.8], [5.4, 0.3 * near * near, 0.9], [0.5, 0.5, 3.8]]) tone(311 * k, { long: s, loud: 0.15 * loud * l, pan, cut: 500 + 5000 * near });
}

/** The wind: how hard it blows now, how near the next gust is, and from which side it comes. Call it in every moment. */
interface Wind { ctx: AudioContext; low: GainNode; high: GainNode; f: BiquadFilterNode; pan: StereoPannerNode }
let w: Wind | null = null;
export function gust(blows: number, soon: number, pan: number) {
  const c = channel();
  if (!c) return;
  if (w?.ctx !== c.ctx) {
    const { ctx } = c;
    const n = ctx.createBufferSource();
    n.buffer = c.hiss;
    n.loop = true;
    const make = (kind: BiquadFilterType, hz: number, q: number) => { const f = ctx.createBiquadFilter(); f.type = kind; f.frequency.value = hz; f.Q.value = q; return f; };
    const [low, high, side] = [ctx.createGain(), ctx.createGain(), ctx.createStereoPanner()];
    low.gain.value = high.gain.value = 0;
    const f = make('bandpass', 500, 4);
    n.connect(make('lowpass', 190, 0.7)).connect(low).connect(side).connect(c.out);
    n.connect(f).connect(high).connect(side);
    n.start();
    w = { ctx, low, high, f, pan: side };
  }
  const t = c.ctx.currentTime;
  // Whoever stops calling hears it die down.
  const set = (p: AudioParam, to: number) => { p.cancelScheduledValues(t); p.setTargetAtTime(to, t, 0.12); p.setTargetAtTime(0, t + 0.3, 0.2); };
  set(w.low.gain, 0.16 + blows * 0.7 + soon * 0.12);
  set(w.high.gain, 0.012 + blows * 0.2 + soon * soon * 0.09);
  w.f.frequency.setTargetAtTime(330 + soon * 500 + blows * 420 + 90 * Math.sin(t * 5.1), t, 0.1);
  w.pan.pan.setTargetAtTime(pan * Math.max(soon, blows) * 0.85, t, 0.15);
}

// An old song for going to sleep: it goes up a little, and comes home.
const SONG = [[0, 2], [4, 1], [5, 1], [7, 3], [5, 1], [4, 2], [2, 1], [4, 1], [0, 4], [0, 1], [2, 1], [4, 2], [2, 2], [-3, 1], [-1, 1], [0, 4]];
let note = 0;
/** One note of somebody who hums with closed lips. Gives back after how many seconds the next one comes. */
export function hums(loud: number, pan: number): number {
  const [n, beats] = SONG[note++ % SONG.length];
  const long = beats * 0.42;
  const hz = 220 * 2 ** (n / 12);
  tone(hz, { long: long + 0.15, loud: 0.1 * loud, pan, kind: 'triangle', rise: 0.09, cut: 700, shake: [5, 0.008] });
  tone(hz * 2, { long: long + 0.1, loud: 0.02 * loud, pan, rise: 0.1, cut: 900, shake: [5, 0.008] });
  return long;
}
export const fromStart = () => { note = 0; };

export const pop = () => { hiss({ long: 0.16, loud: 0.5, hz: 2300, q: 0.6 }); tone(160, { long: 0.3, loud: 0.3, to: 45 }); tone(900, { long: 0.7, loud: 0.05, to: 70, kind: 'sawtooth', cut: 1500 }); };
/** A lamp goes out, and a little warmth with it. */
export const puff = (n: number) => { tone(520 * 2 ** (-(n % 5) / 12), { long: 0.34, loud: 0.07, to: 300, kind: 'triangle' }); hiss({ long: 0.07, loud: 0.05, hz: 3200 }); };
/** Somebody is let in. */
export const welcome = (n: number) => { for (const [i, k] of [0, 4, 7].entries()) tone(392 * 2 ** ((k + (n % 3) * 2) / 12), { at: i * 0.07, long: 0.5, loud: 0.05, kind: 'triangle' }); };
/** Sand in a joint. */
export const creak = (hard: number) => { for (let i = 0; i < 5; i++) tone(210 + 60 * Math.sin(i * 2.3) + hard * 90, { at: i * 0.055 + Math.random() * 0.02, long: 0.07, loud: 0.035 + hard * 0.05, kind: 'sawtooth', cut: 900 + i * 120, to: 180 + i * 25 }); };
export const stepOf = (heavy: number) => { tone(74, { long: 0.16, loud: 0.13 * heavy, to: 44 }); hiss({ long: 0.13, loud: 0.05 * heavy, hz: 900, q: 0.6 }); };
/** A plug goes in, and something begins to run. */
export const plugs = () => { hiss({ long: 0.05, loud: 0.3, hz: 2600 }); tone(98, { at: 0.06, long: 3.2, loud: 0.07, to: 131, kind: 'triangle', rise: 0.7, cut: 800 }); tone(196, { at: 0.5, long: 3, loud: 0.03, to: 262, rise: 0.9 }); };

/** A glove takes hold of a rope, and the rope says so. */
export const grip = (side: number, hard: number) => {
  hiss({ long: 0.09, loud: 0.1, hz: 1500, q: 0.8, pan: side * 0.4 });
  tone(side < 0 ? 131 : 147, { at: 0.03, long: 0.2, loud: 0.05 + 0.04 * hard, to: side < 0 ? 104 : 117, kind: 'triangle', pan: side * 0.4, cut: 900 });
};
/** Somebody has arrived, and has an opinion. */
export function newVoice() {
  const cry = (at: number, long: number, loud: number) => {
    for (const [k, l] of [[1, 1], [2, 0.6], [3, 0.3]]) tone(430 * k, { at, long, loud: 0.07 * loud * l, to: 360 * k, kind: 'sawtooth', rise: 0.05, cut: 1900, shake: [7, 0.035] });
  };
  cry(0, 0.5, 0.5);
  cry(0.8, 0.75, 1);
  cry(1.9, 0.9, 1);
  cry(3.2, 0.35, 0.5);
}
