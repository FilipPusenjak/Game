// The music, written down as notes. Every place has its own chords, and the melody grows out of small ideas
// that come back. Nothing here makes a sound: player.ts does that. The same bar always gives the same notes.

export interface Note {
  /** seconds after the start of the bar */
  at: number;
  /** seconds */
  long: number;
  /** the key on a piano, where 60 is the middle C */
  pitch: number;
  /** 0 to 1 */
  loud: number;
  voice: 'pad' | 'bell' | 'bass' | 'thump';
}

interface Mood {
  /** seconds for one of the four beats in a bar */
  beat: number;
  /** a low note and the soft chord above it, one for each bar */
  chords: [number, number[]][];
  /** the notes that the melody may use, as keys within an octave */
  scale: number[];
  /** the lowest key of the melody */
  from: number;
  /** how much happens, 0 to 1 */
  busy: number;
  /** how open the soft chords sound, in hertz */
  bright: number;
  /** a beat like a heart, as [beat, how loud] */
  heart?: [number, number][];
}

export type MoodName = 'earth' | 'moon' | 'mars' | 'ceres' | 'venus' | 'mercury' | 'deep' | 'lake' | 'sky' | 'quiet' | 'unheard' | 'danger' | 'over';

export const MOODS: Record<MoodName, Mood> = {
  earth: {
    beat: 0.94, busy: 0.7, bright: 1500, from: 72, scale: [0, 2, 4, 7, 9],
    chords: [[36, [52, 55, 59, 62]], [45, [52, 55, 60, 64]], [41, [52, 57, 60, 67]], [43, [50, 57, 60, 64]], [36, [55, 60, 64, 67]], [40, [55, 59, 62, 67]], [38, [53, 57, 60, 64]], [43, [53, 57, 59, 64]]],
  },
  mars: {
    beat: 1.04, busy: 0.6, bright: 1300, from: 69, scale: [9, 0, 2, 4, 7],
    chords: [[45, [52, 55, 59, 64]], [41, [52, 57, 60, 64]], [36, [55, 60, 62, 67]], [43, [50, 55, 59, 64]], [45, [52, 57, 60, 67]], [40, [55, 59, 62, 67]], [41, [53, 57, 60, 67]], [43, [50, 55, 60, 62]]],
  },
  moon: {
    beat: 1.3, busy: 0.38, bright: 1700, from: 74, scale: [2, 4, 6, 9, 11],
    chords: [[38, [54, 57, 61, 64]], [38, [56, 59, 64, 68]], [47, [54, 57, 62, 66]], [45, [52, 59, 61, 64]]],
  },
  ceres: {
    beat: 1.4, busy: 0.34, bright: 1100, from: 71, scale: [4, 7, 9, 11, 2],
    chords: [[40, [52, 59, 66, 71]], [36, [55, 59, 64, 66]], [43, [50, 57, 59, 62]], [38, [54, 57, 59, 64]]],
  },
  // A slow waltz for people in deck chairs: bright chords, and a melody that is never in a hurry.
  venus: {
    beat: 1.12, busy: 0.5, bright: 1900, from: 74, scale: [4, 6, 8, 11, 1],
    chords: [[40, [56, 59, 63, 68]], [45, [56, 61, 64, 68]], [37, [56, 59, 64, 68]], [42, [57, 61, 64, 68]], [40, [56, 59, 66, 71]], [47, [54, 59, 61, 66]]],
  },
  // Wheels on rails, very softly, and a melody that has seen a lot of land go by.
  mercury: {
    beat: 0.86, busy: 0.46, bright: 1150, from: 69, scale: [2, 5, 7, 9, 0], heart: [[0, 0.3], [0.5, 0.2], [2, 0.3], [2.5, 0.2]],
    chords: [[38, [53, 57, 60, 65]], [38, [53, 57, 62, 64]], [43, [53, 58, 62, 65]], [43, [50, 55, 58, 65]], [41, [53, 57, 60, 65]], [36, [52, 55, 60, 64]], [34, [53, 58, 62, 65]], [45, [52, 57, 60, 64]]],
  },
  // Far down: one low note that never ends, and somebody who blinks back after a while.
  deep: {
    beat: 1.56, busy: 0.28, bright: 850, from: 73, scale: [1, 4, 6, 8, 11], heart: [[0, 0.22], [2.6, 0.16]],
    chords: [[37, [56, 59, 64, 68]], [37, [56, 61, 63, 68]], [33, [57, 61, 64, 68]], [40, [56, 59, 66, 68]], [42, [57, 61, 64, 69]], [37, [56, 59, 63, 68]]],
  },
  // A boat on a slow lake: two chords that rock to and fro, and a low sun that never quite comes through.
  lake: {
    beat: 1.2, busy: 0.42, bright: 1000, from: 67, scale: [7, 9, 11, 2, 4],
    chords: [[43, [50, 55, 59, 62]], [43, [52, 55, 59, 64]], [36, [52, 55, 60, 64]], [43, [50, 55, 59, 62]], [40, [52, 55, 59, 67]], [38, [50, 54, 57, 62]], [36, [55, 59, 64, 67]], [38, [54, 57, 62, 66]]],
  },
  sky: {
    beat: 1.5, busy: 0.3, bright: 900, from: 70, scale: [10, 0, 2, 5, 7],
    chords: [[46, [53, 57, 60, 62]], [43, [50, 58, 65, 69]], [39, [55, 58, 62, 65]], [41, [48, 55, 57, 60]]],
  },
  quiet: {
    beat: 1.15, busy: 0.22, bright: 800, from: 69, scale: [2, 5, 7, 9, 0], heart: [[0, 1], [0.34, 0.6]],
    chords: [[38, [53, 57, 64, 69]], [46, [50, 53, 57, 62]], [43, [50, 53, 58, 62]], [45, [52, 57, 62, 64]]],
  },
  // Nobody on Earth hears this: a question that goes up, and waits, and goes up again.
  unheard: {
    beat: 1.44, busy: 0.3, bright: 760, from: 71, scale: [2, 4, 5, 9, 0], heart: [[0, 0.5], [0.4, 0.3]],
    chords: [[38, [53, 57, 62, 64]], [34, [53, 57, 62, 65]], [41, [53, 57, 60, 67]], [36, [52, 55, 62, 64]], [38, [53, 57, 60, 64]], [43, [50, 58, 62, 69]], [45, [52, 57, 60, 64]], [45, [52, 57, 62, 64]]],
  },
  danger: {
    beat: 0.55, busy: 0, bright: 900, from: 62, scale: [2, 5, 7, 9, 0], heart: [[0, 1], [1, 0.5], [1.5, 0.35], [2, 0.8], [3, 0.5], [3.5, 0.35]],
    chords: [[38, [50, 53, 57]], [38, [50, 53, 57]], [38, [50, 53, 58]], [38, [50, 53, 58]], [38, [50, 55, 58]], [38, [50, 55, 58]], [37, [49, 52, 57]], [37, [49, 52, 57]]],
  },
  over: {
    beat: 1.4, busy: 0.26, bright: 900, from: 69, scale: [9, 0, 2, 4, 7],
    chords: [[45, [52, 57, 60, 64]], [40, [52, 55, 59, 64]], [41, [53, 57, 60, 65]], [48, [52, 55, 60, 64]]],
  },
};

/** An even number from 0 to 1 that belongs to these numbers. */
function pick(...of: number[]): number {
  let h = 2166136261;
  for (const n of of) h = Math.imul(h ^ (n + 0x9e37), 16777619) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 3266489917) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const from = <T,>(list: T[], x: number): T => list[Math.min(list.length - 1, Math.floor(x * list.length))];

/** When the notes of a small idea fall, in beats. */
const RHYTHMS = [[0, 1.5, 2], [0, 1, 1.5, 3], [0.5, 1, 2], [0, 0.5, 1, 2.5], [0, 2, 3], [1, 1.5, 2, 3]];
/** What each four bars do. Music that never rests becomes a nuisance. */
const PARTS = ['chords', 'idea', 'idea', 'ripple', 'chords', 'idea', 'ripple', 'idea', 'chords', 'rest'] as const;

export const barLong = (mood: MoodName) => MOODS[mood].beat * 4;

/** The highest note of the scale that is not above this one. */
function near(scale: number[], pitch: number, down = true): number {
  for (let i = 0; i < 12; i++) {
    const p = pitch + (down ? -i : i);
    if (scale.includes(((p % 12) + 12) % 12)) return p;
  }
  return pitch;
}
function climb(scale: number[], pitch: number, steps: number): number {
  let p = pitch;
  for (let i = 0; i < Math.abs(steps); i++) p = near(scale, p + Math.sign(steps), steps < 0);
  return p;
}

export function barOf(name: MoodName, n: number): Note[] {
  const m = MOODS[name];
  const [low, chord] = m.chords[n % m.chords.length];
  const bar = m.beat * 4;
  const phrase = Math.floor(n / 4);
  const place = n % 4;
  const part = PARTS[phrase % PARTS.length];
  const notes: Note[] = [];
  const soft = part === 'rest' ? 0.55 : 1;
  // Chords begin before the last one is gone, and never all four keys at the same moment.
  chord.forEach((pitch, i) => notes.push({ at: i * 0.09, long: bar * 1.12, pitch, loud: 0.5 * soft, voice: 'pad' }));
  notes.push({ at: 0, long: bar * 0.95, pitch: low, loud: 0.62 * soft, voice: 'bass' });
  for (const [beat, loud] of m.heart ?? []) notes.push({ at: beat * m.beat, long: 0.3, pitch: name === 'danger' ? low : 33, loud, voice: 'thump' });
  if (m.busy === 0 || part === 'rest' || part === 'chords') return notes;

  /** The melody steps aside where it would rub against the chord. */
  const rubs = (pitch: number) => [low, ...chord].some(p => [1, 11].includes((((pitch - p) % 12) + 12) % 12));
  const ring = (at: number, long: number, wish: number, loud: number) => {
    let pitch = wish;
    for (let i = 0; i < 5 && rubs(pitch); i++) pitch = climb(m.scale, pitch, -1);
    notes.push({ at, long, pitch, loud, voice: 'bell' });
  };
  const tones = [...new Set(chord.map(p => p % 12))].filter(p => m.scale.includes(p));
  if (part === 'ripple') {
    // The chord, one key after another, up and down again.
    const keys = [...tones].map(p => { let k = p; while (k < m.from) k += 12; return k; }).sort((a, b) => a - b);
    const all = [...keys, keys[0] + 12];
    const way = [0, 1, 2, 3, 2, 1, 2, 1];
    way.forEach((k, i) => {
      if (pick(phrase, i, 3) > 0.35 + m.busy) return;
      ring(i * 0.5 * m.beat, 1.6, all[k % all.length], i === 0 ? 0.42 : 0.26 + 0.1 * pick(n, i, 4));
    });
    return notes;
  }
  // A small idea: said, answered, said again a little differently, and brought to rest.
  const set = Math.floor(phrase / 2);
  const rhythm = from(RHYTHMS, pick(set, 1));
  const shape = rhythm.map((_, i) => (i === 0 ? 0 : Math.round(pick(set, i, 2) * 4 - 2) || 1));
  const start = near(m.scale, m.from + 3 + Math.floor(pick(set, 9) * 6));
  if (place === 1 && pick(phrase, 5) > m.busy) return notes;
  if (place === 3) {
    const home = tones.length > 0 ? near(tones, start) : start;
    ring(0, 2.6, home, 0.48);
    if (pick(phrase, 6) < m.busy) ring(2 * m.beat, 2.4, climb(m.scale, home, 2), 0.28);
    return notes;
  }
  let pitch = start;
  rhythm.forEach((beat, i) => {
    pitch = climb(m.scale, pitch, place === 1 ? -shape[i] : shape[i]);
    if (pitch < m.from - 5) pitch += 12;
    if (pitch > m.from + 14) pitch -= 12;
    // Notes on the first beat belong to the chord, so they never rub against it.
    const played = beat === 0 && tones.length > 0 ? near(tones, pitch) : pitch;
    if (place === 2 && i === rhythm.length - 1 && pick(phrase, 7) < 0.5) return;
    ring(beat * m.beat, 2, played, beat === 0 ? 0.52 : 0.4 - 0.05 * i);
  });
  return notes;
}
