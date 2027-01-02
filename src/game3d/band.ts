// A music box and four players. They play one small tune: in the evening every window that lights up is one note of it,
// so the town plays a little more of it every year, and at the feast everybody dances to the whole.
import { channel } from '../ui/sound/player';

/** The tune in G, as [note, how many beats]. Three beats are a bar. */
export const TUNE: [number, number][] = [
  [74, 2], [79, 1], [83, 2], [81, 1], [79, 2], [76, 1], [74, 3],
  [76, 2], [79, 1], [81, 2], [83, 1], [84, 2], [83, 1], [81, 3],
  [74, 2], [79, 1], [83, 2], [86, 1], [84, 2], [81, 1], [83, 2], [79, 1],
  [76, 1], [79, 1], [83, 1], [81, 2], [79, 1], [78, 2], [81, 1], [79, 3],
];
/** One chord for each bar: the bass, and two notes for the other beats. */
export const CHORDS: [number, number, number][] = [
  [43, 59, 62], [50, 59, 62], [48, 60, 64], [43, 59, 62], [52, 59, 64], [50, 60, 66], [45, 60, 64], [50, 60, 66],
  [43, 59, 62], [47, 62, 67], [48, 60, 64], [43, 59, 62], [52, 59, 64], [48, 60, 64], [50, 60, 66], [43, 59, 62],
];
/** The same tune, bar by bar: what is played in it, and on which beat. */
export const BARS: { note: number; at: number; long: number }[][] = (() => {
  const out: { note: number; at: number; long: number }[][] = [];
  let beat = 0;
  for (const [note, long] of TUNE) {
    (out[Math.floor(beat / 3)] ??= []).push({ note, at: beat % 3, long });
    beat += long;
  }
  return out;
})();

const hz = (note: number) => 440 * 2 ** ((note - 69) / 12);
type Shape = { wave: OscillatorType; /** other tones above the first: how high, how loud, how long */ tones: [number, number, number][]; rise: number; long: number; soft?: number; sways?: number };
const KINDS = {
  /** a music box */
  box: { wave: 'sine', tones: [[1, 1, 1], [3.01, 0.22, 0.45], [5.4, 0.1, 0.18]], rise: 0.004, long: 1.5 },
  /** a plucked string */
  pluck: { wave: 'triangle', tones: [[1, 1, 1], [2, 0.3, 0.5]], rise: 0.006, long: 0.55, soft: 1700 },
  /** a violin: it swells, and the tone sways a little */
  bow: { wave: 'sawtooth', tones: [[1, 0.5, 1], [1.004, 0.4, 1]], rise: 0.09, long: 1, soft: 2100, sways: 5.2 },
  /** the cello */
  bass: { wave: 'triangle', tones: [[1, 1, 1], [2, 0.35, 0.6]], rise: 0.02, long: 0.8, soft: 750 },
} satisfies Record<string, Shape>;

/** One note, now or a little later. "long" is in seconds. */
export function note(kind: keyof typeof KINDS, n: number, { loud = 0.1, long, after = 0, pan = 0 }: { loud?: number; long?: number; after?: number; pan?: number } = {}) {
  const c = channel();
  if (!c) return;
  const k: Shape = KINDS[kind];
  const { ctx } = c;
  const t = ctx.currentTime + after + 0.01;
  const all = long ?? k.long;
  const out = ctx.createGain();
  out.gain.value = loud;
  let into: AudioNode = out;
  if (k.soft) {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = k.soft;
    f.connect(out);
    into = f;
  }
  const side = ctx.createStereoPanner();
  side.pan.value = pan;
  out.connect(side).connect(c.out);
  for (const [high, much, part] of k.tones) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const end = t + Math.max(0.05, all * part);
    o.type = k.wave;
    o.frequency.value = hz(n) * high;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(much, t + k.rise);
    if (k.sways) {
      // A bow holds the tone, and lets it go only at the end.
      const s = ctx.createOscillator();
      const deep = ctx.createGain();
      s.frequency.value = k.sways;
      deep.gain.value = hz(n) * 0.006;
      s.connect(deep).connect(o.frequency);
      s.start(t + 0.12);
      s.stop(end + 0.15);
      g.gain.setValueAtTime(much, Math.max(t + k.rise, end - 0.08));
      g.gain.linearRampToValueAtTime(0.0001, end + 0.12);
    } else g.gain.exponentialRampToValueAtTime(0.0001, end);
    o.connect(g).connect(into);
    o.start(t);
    o.stop(end + 0.16);
  }
}
/** A big bell far away: the iron star. */
export function bellNote(loud = 0.16) {
  for (const [n, much, long] of [[43, 1, 5], [55, 0.7, 4], [62.2, 0.35, 2.6], [70.4, 0.25, 1.6]] as const) note('box', n, { loud: loud * much, long });
}
