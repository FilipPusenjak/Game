// Small noises that only the blue wishes make: a cloth on glass, hens, soup, ice, an old robot, and a piano with a past.
import { channel } from '../../../ui/sound/player';

interface Tone { kind?: OscillatorType; from: number; to?: number; at?: number; long: number; loud: number; cut?: number; rise?: number }
function tone({ kind = 'triangle', from, to = from, at = 0, long, loud, cut = 4000, rise = 0.006 }: Tone) {
  const c = channel();
  if (!c) return;
  const t = c.ctx.currentTime + 0.005 + at;
  const o = c.ctx.createOscillator();
  const f = c.ctx.createBiquadFilter();
  const g = c.ctx.createGain();
  o.type = kind;
  o.frequency.setValueAtTime(from, t);
  if (to !== from) o.frequency.exponentialRampToValueAtTime(to, t + long * 0.8);
  f.type = 'lowpass';
  f.frequency.value = cut;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(loud, t + rise);
  g.gain.exponentialRampToValueAtTime(0.0004, t + long);
  o.connect(f).connect(g).connect(c.out);
  o.start(t);
  o.stop(t + long + 0.03);
}
function hiss({ hz, to = hz, q = 1, at = 0, long, loud, rise = 0.01 }: { hz: number; to?: number; q?: number; at?: number; long: number; loud: number; rise?: number }) {
  const c = channel();
  if (!c) return;
  const t = c.ctx.currentTime + 0.005 + at;
  const n = c.ctx.createBufferSource();
  n.buffer = c.hiss;
  n.loop = true;
  const f = c.ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.setValueAtTime(hz, t);
  f.frequency.exponentialRampToValueAtTime(to, t + long);
  f.Q.value = q;
  const g = c.ctx.createGain();
  g.gain.setValueAtTime(0.0005, t);
  g.gain.linearRampToValueAtTime(loud, t + rise);
  g.gain.exponentialRampToValueAtTime(0.0005, t + long);
  n.connect(f).connect(g).connect(c.out);
  n.start(t, Math.random() * 0.6);
  n.stop(t + long + 0.03);
}
const some = (a: number, b: number) => a + Math.random() * (b - a);

export const rustle = () => { for (let i = 0; i < 3; i++) hiss({ hz: some(900, 1700), q: 0.8, at: i * 0.11, long: 0.13, loud: 0.05 }); };

// ---------- the great-aunt ----------
/** A cloth on glass. It squeaks where the glass is clean. */
export function rub(fast: number, clean: number) {
  hiss({ hz: 1500 + fast * 1500, to: 1000, q: 1.4, long: 0.12, loud: 0.02 + fast * 0.05 });
  if (clean > 0.6 && Math.random() < 0.3) tone({ kind: 'sine', from: some(900, 1250), to: some(1500, 2100), long: 0.11, loud: 0.018 });
}
/** Something inside her starts to run. 0 to 1: how awake she is. */
export function wakes(k: number) { tone({ kind: 'square', from: 180 + k * 420, to: 220 + k * 520, long: 0.1, loud: 0.02, cut: 1500 }); }
export const bootsUp = () => [392, 523, 494, 659].forEach((hz, i) => tone({ kind: 'square', from: hz, at: i * 0.19, long: 0.24, loud: 0.028, cut: 1700 }));
export const crackle = (bad: number) => { for (let i = 0; i < 3 + bad * 9; i++) hiss({ hz: some(1800, 4200), q: 4, at: some(0, 1.8), long: some(0.02, 0.09), loud: 0.02 + bad * 0.03 }); };

// ---------- hens ----------
export function cluck(excited: number) {
  const n = 1 + Math.floor(Math.random() * 2 + excited * 2);
  for (let i = 0, t = 0; i < n; i++) {
    const last = i === n - 1 && excited > 0.4;
    tone({ kind: 'sawtooth', from: some(380, 540), to: last ? some(880, 1150) : some(300, 360), at: t, long: last ? 0.26 : 0.08, loud: 0.022 + excited * 0.022, cut: 1800 });
    t += some(0.09, 0.16);
  }
}
export const flutter = (loud = 1) => { for (let i = 0; i < 7; i++) hiss({ hz: 620, to: 340, q: 0.9, at: i * 0.055, long: 0.05, loud: 0.055 * loud }); };
export const caught = () => { cluck(1); [523, 659, 784].forEach((hz, i) => tone({ from: hz, at: 0.1 + i * 0.07, long: 0.3, loud: 0.05 })); };

// ---------- soup ----------
export const slosh = (hard: number) => hiss({ hz: 420 + hard * 300, to: 210, q: 2.2, long: 0.26 + hard * 0.2, loud: 0.03 + hard * 0.09, rise: 0.05 });
export const splash = () => { hiss({ hz: 1400, to: 480, q: 0.8, long: 0.32, loud: 0.11 }); tone({ kind: 'sine', from: 340, to: 130, long: 0.14, loud: 0.07 }); };

/** Somebody knocks on a ladle: the tune of the piano, an octave higher and much better in tune. */
export function pan(n: number) {
  const hz = 523 * 2 ** (SCALE[n] / 12) * some(0.996, 1.004);
  tone({ kind: 'sine', from: hz, long: 1.7, loud: 0.09, rise: 0.003 });
  tone({ kind: 'sine', from: hz * 2.76, long: 0.5, loud: 0.022, rise: 0.002, cut: 7000 });
  tone({ kind: 'triangle', from: hz * 5.4, long: 0.07, loud: 0.016, rise: 0.002, cut: 9000 });
}
export const plank = (n: number) => { tone({ kind: 'triangle', from: 150 + ((n * 37) % 60), to: 88, long: 0.12, loud: 0.12, cut: 900, rise: 0.002 }); hiss({ hz: 700, to: 300, q: 1, long: 0.05, loud: 0.05, rise: 0.002 }); };

// ---------- ice ----------
export const groan = (hard: number) => {
  tone({ kind: 'sawtooth', from: 74 - hard * 12, to: 41, long: 1.6 + hard, loud: 0.09 + hard * 0.05, cut: 300, rise: 0.3 });
  tone({ kind: 'sawtooth', from: 112, to: 69, at: 0.25, long: 1.2, loud: 0.05, cut: 420, rise: 0.2 });
};
export const crack = (loud = 1) => { hiss({ hz: 2600, to: 700, q: 0.7, long: 0.14, loud: 0.2 * loud, rise: 0.002 }); tone({ kind: 'sine', from: 900, to: 140, long: 0.1, loud: 0.12 * loud }); };
export const crash = (loud = 1) => { hiss({ hz: 320, to: 90, q: 0.5, long: 1.3, loud: 0.3 * loud }); tone({ kind: 'sine', from: 90, to: 32, long: 0.8, loud: 0.25 * loud }); for (let i = 0; i < 6; i++) tone({ kind: 'sine', from: some(1300, 3200), at: some(0.05, 0.7), long: 0.16, loud: 0.018 * loud }); };

// ---------- the piano ----------
/** Every string has its own idea of what was agreed, and three do not come any more. */
const SPOILT = [9, -24, 31, 0, -38, 17, -11, 42, -20, 6, 25, -33, 12];
export const DEAD = [2, 5, 9];
const SCALE = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21];
export function key(n: number, loud = 1, at = 0): boolean {
  const i = ((n % SCALE.length) + SCALE.length) % SCALE.length;
  if (DEAD.includes(i)) { hiss({ hz: 900, to: 400, q: 2, at, long: 0.05, loud: 0.07 * loud }); tone({ kind: 'sine', from: 150, to: 90, at, long: 0.05, loud: 0.06 * loud }); return false; }
  const hz = 262 * 2 ** ((SCALE[i] + SPOILT[i] / 100) / 12);
  tone({ from: hz, at, long: 1.5, loud: 0.085 * loud, cut: 2600, rise: 0.004 });
  tone({ kind: 'sine', from: hz * 2.007, at, long: 0.8, loud: 0.03 * loud });
  tone({ kind: 'sine', from: hz * 1.006, at, long: 1.3, loud: 0.05 * loud });
  return true;
}
export const plop = () => tone({ kind: 'sine', from: 210, to: 520, long: 0.09, loud: 0.09 });
export const sip = () => { hiss({ hz: 700, to: 1900, q: 3, long: 0.35, loud: 0.05, rise: 0.15 }); };
/** What everybody knows by heart, as the numbers of the keys. It needs one of the keys that do not come any more, quite often. */
export const TUNE = [6, 6, 7, 8, 8, 7, 6, 5, 4, 4, 5, 6, 6, 5, 5, 6, 6, 7, 8, 8, 7, 6, 5, 4, 4, 5, 6, 5, 4, 4];
/** How long each of them lasts, in beats. */
export const BEATS = TUNE.map((_, i) => ({ 12: 1.5, 13: 0.5, 14: 2, 27: 1.5, 28: 0.5, 29: 2.5 } as Record<number, number>)[i] ?? 1);
export const toss = () => hiss({ hz: 500, to: 1500, q: 1.6, long: 0.16, loud: 0.05, rise: 0.04 });
/** A pebble on rock: every hop is further away than the last. */
export const tock = (hard: number, n: number) => tone({ kind: 'sine', from: 1250 - n * 22 + some(-60, 60), to: 620, long: 0.045, loud: (0.03 + hard * 0.09) / (1 + n * 0.13) });
