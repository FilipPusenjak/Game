// What one hears in the night of the stones and when the sand is dug away: air that hisses on the left or on the right, a high C, stones, lids and sand.
import { channel } from '../ui/sound/player';

interface Voice { gain: GainNode; pan: StereoPannerNode; low: BiquadFilterNode; tone: GainNode; whistle: OscillatorNode }
let rig: { ctx: AudioContext; voices: Voice[] } | null = null;

function build() {
  const c = channel();
  if (!c) return null;
  if (rig?.ctx === c.ctx) return rig;
  const { ctx } = c;
  const voices = Array.from({ length: 3 }, (_, i) => {
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const pan = ctx.createStereoPanner();
    const hiss = ctx.createBufferSource();
    hiss.buffer = c.hiss;
    hiss.loop = true;
    hiss.playbackRate.value = 0.9 + i * 0.13;
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 2400;
    const high = ctx.createBiquadFilter();
    high.type = 'highpass';
    high.frequency.value = 420;
    const whistle = ctx.createOscillator();
    whistle.type = 'sine';
    whistle.frequency.value = 1046.5;
    const wobble = ctx.createOscillator();
    wobble.frequency.value = 5.3;
    const deep = ctx.createGain();
    deep.gain.value = 7;
    wobble.connect(deep).connect(whistle.frequency);
    const tone = ctx.createGain();
    tone.gain.value = 0;
    hiss.connect(high).connect(low).connect(gain);
    whistle.connect(tone).connect(gain);
    gain.connect(pan).connect(c.out);
    hiss.start(0, i * 0.3);
    whistle.start();
    wobble.start();
    return { gain, pan, low, tone, whistle };
  });
  return (rig = { ctx, voices });
}
/** One stream: how loud (0 to 1), from which side (-1 to 1), and how much of it is a whistle. Far away it is dull, close by it is sharp. */
export interface Hiss { loud: number; side: number; sings: number }
/** Called in every moment while there are holes. Whoever stops calling hears them fade. */
export function hisses(all: Hiss[]) {
  const a = build();
  if (!a) return;
  const t = a.ctx.currentTime;
  a.voices.forEach((v, i) => {
    const h = all[i] ?? { loud: 0, side: 0, sings: 0 };
    v.gain.gain.cancelScheduledValues(t);
    v.gain.gain.setTargetAtTime(h.loud * 0.3, t, 0.06);
    v.gain.gain.setTargetAtTime(0, t + 0.3, 0.1);
    v.pan.pan.setTargetAtTime(Math.max(-0.95, Math.min(0.95, h.side)), t, 0.05);
    v.low.frequency.setTargetAtTime(700 + h.loud * 7500, t, 0.08);
    v.tone.gain.setTargetAtTime(h.sings * 0.28, t, 0.1);
  });
}

// ---------- short sounds ----------

interface Note { kind: OscillatorType; from: number; to: number; long: number; loud: number; at?: number }
interface Breath { kind: BiquadFilterType; from: number; to: number; long: number; loud: number; q?: number; at?: number }
function sounds(notes: Note[], breaths: Breath[], side = 0, late = 0) {
  const c = channel();
  if (!c) return;
  const { ctx, hiss } = c;
  const pan = ctx.createStereoPanner();
  pan.pan.value = Math.max(-0.95, Math.min(0.95, side));
  pan.connect(c.out);
  const begin = ctx.currentTime + 0.005 + late;
  const fades = (g: GainNode, t: number, loud: number, long: number) => {
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(loud, t + Math.min(0.012, long * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0006, t + long);
  };
  for (const n of notes) {
    const t = begin + (n.at ?? 0);
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = n.kind;
    o.frequency.setValueAtTime(n.from, t);
    o.frequency.exponentialRampToValueAtTime(n.to, t + n.long);
    fades(g, t, n.loud, n.long);
    o.connect(g).connect(pan);
    o.start(t);
    o.stop(t + n.long + 0.03);
  }
  for (const b of breaths) {
    const t = begin + (b.at ?? 0);
    const s = ctx.createBufferSource();
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    s.buffer = hiss;
    s.loop = true;
    f.type = b.kind;
    f.Q.value = b.q ?? 0.8;
    f.frequency.setValueAtTime(b.from, t);
    f.frequency.exponentialRampToValueAtTime(b.to, t + b.long);
    fades(g, t, b.loud, b.long);
    s.connect(f).connect(g).connect(pan);
    s.start(t, Math.random() * 0.5);
    s.stop(t + b.long + 0.03);
  }
}
/** A very small stone on a roof, and then it rolls down the tiles. */
export const tick = (side = 0, rolls = false) => {
  const hz = 2100 + Math.random() * 900;
  sounds([{ kind: 'triangle', from: hz, to: hz * 0.7, long: 0.06, loud: 0.13 }], [{ kind: 'bandpass', from: 3800, to: 2500, long: 0.04, loud: 0.14 }], side);
  if (rolls) [0.28, 0.46, 0.58, 0.67, 0.74, 0.8].forEach((at, i) => sounds([{ kind: 'triangle', from: hz * (0.9 - i * 0.04), to: hz * 0.6, long: 0.045, loud: 0.075 - i * 0.009 }], [], side, at));
};
/** One comes down far out in the desert. */
export const thud = (loud: number, side: number, late: number) => sounds([{ kind: 'sine', from: 74, to: 32, long: 0.5, loud: loud * 0.5 }], [{ kind: 'lowpass', from: 500, to: 90, long: 0.55, loud: loud * 0.4 }], side, late);
/** One goes through a roof. */
export const crack = (side: number) => sounds(
  [{ kind: 'triangle', from: 190, to: 48, long: 0.3, loud: 0.5 }, { kind: 'square', from: 940, to: 260, long: 0.06, loud: 0.09 }],
  [{ kind: 'highpass', from: 1800, to: 900, long: 0.16, loud: 0.4 }, { kind: 'bandpass', from: 700, to: 3000, long: 0.5, loud: 0.2, at: 0.05 }], side);
/** Something large goes by overhead. */
export const whoosh = (side = 0) => sounds([], [{ kind: 'bandpass', from: 300, to: 2400, long: 0.8, loud: 0.13, q: 1.6 }], side);
/** The lid sits, and it is quiet. */
export const lidOn = () => sounds(
  [{ kind: 'triangle', from: 150, to: 62, long: 0.22, loud: 0.5 }, { kind: 'sine', from: 523, to: 520, long: 0.5, loud: 0.1, at: 0.09 }, { kind: 'sine', from: 784, to: 780, long: 0.8, loud: 0.1, at: 0.2 }],
  [{ kind: 'bandpass', from: 1600, to: 160, long: 0.3, loud: 0.34 }]);
/** One is blown away. */
export const blown = () => sounds([{ kind: 'triangle', from: 320, to: 110, long: 0.5, loud: 0.14 }], [{ kind: 'bandpass', from: 500, to: 2600, long: 0.5, loud: 0.4 }]);
/** A shovel, a boot or a whole pilot goes into the sand. 0 to 1. */
export const sand = (much: number, side = 0) => sounds(
  much > 0.5 ? [{ kind: 'sine', from: 95, to: 38, long: 0.34, loud: 0.42 * much }] : [],
  [{ kind: 'lowpass', from: 2600, to: 380, long: 0.16 + much * 0.4, loud: 0.12 + 0.3 * much }, { kind: 'bandpass', from: 5200, to: 1700, long: 0.3 + much * 0.7, loud: 0.05 + 0.08 * much, at: 0.05 }], side);
/** One stroke of the shovel. In a good rhythm it sings a little, higher every time. */
export const shovel = (rhythm: number) => {
  sand(0.3 + rhythm * 0.06, 0.1);
  const hz = 196 * 2 ** ([0, 2, 4, 7, 9, 12][Math.min(5, rhythm)] / 12);
  sounds([{ kind: 'triangle', from: hz, to: hz * 0.99, long: 0.22, loud: 0.1 }], []);
};
/** Somebody knocks from the inside. Through a lot of sand it is dull, and through a little it is clear. */
export const knocks = (clear: number, side: number) => [0, 0.14, 0.28].forEach(at => sounds([{ kind: 'triangle', from: 150 + clear * 130, to: 84 + clear * 40, long: 0.09, loud: 0.14 + clear * 0.16 }], [{ kind: 'lowpass', from: 320 + clear * 1500, to: 200, long: 0.05, loud: 0.1 + clear * 0.1 }], side, at));
/** A door that was shut for a long time. */
export const doorGives = () => sounds(
  [{ kind: 'sawtooth', from: 68, to: 96, long: 0.34, loud: 0.05 }, { kind: 'triangle', from: 130, to: 52, long: 0.3, loud: 0.4 }], [{ kind: 'lowpass', from: 900, to: 240, long: 0.5, loud: 0.34 }]);
/** Sun on glass: one small clear note, higher every time. */
export const glint = (n: number) => { const hz = 523.25 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19][n % 9] / 12); sounds([{ kind: 'sine', from: hz, to: hz, long: 1.3, loud: 0.12 }, { kind: 'sine', from: hz * 2, to: hz * 2, long: 0.7, loud: 0.04, at: 0.03 }], []); };
/** A chime when it is all done. */
export const allDone = () => [0, 4, 7, 12].forEach((n, i) => sounds([{ kind: 'sine', from: 523.25 * 2 ** (n / 12), to: 523.25 * 2 ** (n / 12), long: 1.6, loud: 0.09 }], [], 0, i * 0.11));
