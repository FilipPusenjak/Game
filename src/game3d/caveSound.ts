// What one hears in the cave: its breath, crystals that ring, water, and stones that groan. Everything is made here, nothing is recorded.
import { channel } from '../ui/sound/player';

interface Lungs { ctx: AudioContext; out: GainNode; low: BiquadFilterNode; deep: GainNode; draw: GainNode; high: BiquadFilterNode }
let s: Lungs | null = null;

function build(): Lungs | null {
  const c = channel();
  if (!c) return null;
  if (s?.ctx === c.ctx) return s;
  const { ctx } = c;
  const quiet = () => { const g = ctx.createGain(); g.gain.value = 0; return g; };
  const filter = (kind: BiquadFilterType, hz: number, q: number) => { const f = ctx.createBiquadFilter(); f.type = kind; f.frequency.value = hz; f.Q.value = q; return f; };
  const hiss = ctx.createBufferSource();
  hiss.buffer = c.hiss;
  hiss.loop = true;
  hiss.start();
  const [out, deep, draw] = [quiet(), quiet(), quiet()];
  const low = filter('lowpass', 160, 1.4);
  hiss.connect(low).connect(out).connect(c.out);
  // A tone that one feels more than one hears it, and its fifth, so that small loudspeakers have something too.
  for (const [hz, much] of [[46, 1], [69, 0.55], [92.6, 0.3]]) {
    const o = ctx.createOscillator();
    o.frequency.value = hz;
    const g = ctx.createGain();
    g.gain.value = much;
    o.connect(g).connect(deep);
    o.start();
  }
  deep.connect(c.out);
  const high = filter('bandpass', 620, 2.2);
  hiss.connect(high).connect(draw).connect(c.out);
  s = { ctx, out, low, deep, draw, high };
  return s;
}

/** Called in every moment in the cave: how much it breathes out and in, 0 to 1. Whoever stops calling hears it fade. */
export function breathSound(out: number, draws: number) {
  const a = build();
  if (!a) return;
  const t = a.ctx.currentTime;
  const set = (p: AudioParam, to: number, over: number) => { p.cancelScheduledValues(t); p.setTargetAtTime(to, t, over); p.setTargetAtTime(0, t + 0.3, 0.15); };
  set(a.out.gain, out * 0.34, 0.14);
  set(a.deep.gain, out * 0.09, 0.2);
  set(a.draw.gain, draws * 0.06, 0.1);
  a.low.frequency.setTargetAtTime(110 + out * 330, t, 0.25);
  a.high.frequency.setTargetAtTime(420 + draws * 620, t, 0.1);
}

function tone(kind: OscillatorType, from: number, to: number, after: number, long: number, loud: number, cut = 6000, soft = 0.006) {
  const c = channel();
  if (!c) return;
  const t = c.ctx.currentTime + 0.01 + after;
  const o = c.ctx.createOscillator();
  const f = c.ctx.createBiquadFilter();
  const g = c.ctx.createGain();
  o.type = kind;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + long * 0.8);
  f.type = 'lowpass';
  f.frequency.value = cut;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(loud, t + soft);
  g.gain.exponentialRampToValueAtTime(0.0004, t + long);
  o.connect(f).connect(g).connect(c.out);
  o.start(t);
  o.stop(t + long + 0.03);
}
function rush(hz: number, to: number, long: number, loud: number, after = 0, soft = 0.01) {
  const c = channel();
  if (!c) return;
  const t = c.ctx.currentTime + 0.01 + after;
  const n = c.ctx.createBufferSource();
  n.buffer = c.hiss;
  n.loop = true;
  const f = c.ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = 0.8;
  f.frequency.setValueAtTime(hz, t);
  f.frequency.exponentialRampToValueAtTime(to, t + long);
  const g = c.ctx.createGain();
  g.gain.setValueAtTime(0.0004, t);
  g.gain.linearRampToValueAtTime(loud, t + soft);
  g.gain.exponentialRampToValueAtTime(0.0004, t + long);
  n.connect(f).connect(g).connect(c.out);
  n.start(t, Math.random());
  n.stop(t + long + 0.05);
}

// Five notes that always sound well together, whichever one touches first.
const NOTES = [0, 2, 4, 7, 9];
/** A crystal rings: the longer it is, the deeper. */
export function chime(long: number, loud = 1, after = 0) {
  const k = Math.max(0, Math.min(13, Math.round(13 - long * 1.7)));
  const hz = 196 * 2 ** (Math.floor(k / 5) + NOTES[k % 5] / 12);
  tone('sine', hz, hz, after, 3.2, 0.055 * loud);
  tone('sine', hz * 2.76, hz * 2.75, after, 1.3, 0.022 * loud);
  tone('sine', hz * 5.4, hz * 5.38, after, 0.5, 0.01 * loud);
}
/** One drop after the other falls into the lake. */
export function drip(loud = 1) {
  const hz = 620 + Math.random() * 500;
  tone('sine', hz, hz * 1.7, 0, 0.16, 0.05 * loud);
  tone('sine', hz * 0.8, hz * 1.3, 0.21, 0.2, 0.013 * loud);
}
export function splash(hard: number) {
  rush(700, 260, 0.5 + hard * 0.4, 0.06 + hard * 0.12);
  for (let i = 0; i < 3; i++) tone('sine', 300 + Math.random() * 300, 700 + Math.random() * 300, i * 0.07, 0.14, 0.02 + hard * 0.02);
}
/** A stone rocks against rock. */
export function creak(hard: number) {
  tone('sawtooth', 58 + Math.random() * 14, 44, 0, 0.5, 0.05 * hard, 420, 0.08);
  rush(240, 120, 0.45, 0.16 * hard, 0, 0.06);
}
export function knock(hard: number) {
  tone('sine', 110, 42, 0, 0.3, 0.3 * hard);
  rush(900, 200, 0.18, 0.18 * hard);
}
/** Deep down something moves. n: 1 to 3, deeper every time. */
export function groan(n: number) {
  const hz = [74, 62, 49][n - 1] ?? 49;
  tone('sawtooth', hz, hz * 0.62, 0, 2.6 + n * 0.5, 0.12 + n * 0.02, 260 + n * 30, 0.5);
  tone('sawtooth', hz * 1.505, hz * 0.95, 0.15, 2.4 + n * 0.5, 0.07, 380, 0.6);
  tone('sine', hz / 2, hz / 3, 0, 3.2, 0.2, 200, 0.4);
  rush(180, 70, 3, 0.24, 0.1, 0.6);
}
/** It breathes again, all at once. */
export function burst() {
  tone('sine', 72, 26, 0, 2.6, 0.5, 300, 0.01);
  rush(140, 900, 1.6, 0.5, 0, 0.5);
  rush(900, 200, 3, 0.35, 1.4, 0.05);
  [0, 1, 2, 3, 4, 5].forEach(i => chime(7 - i, 1.2, 0.5 + i * 0.13));
}
/** An umbrella opens. */
export function flap() {
  rush(420, 1300, 0.16, 0.3);
  tone('sine', 160, 90, 0.02, 0.2, 0.18);
}
