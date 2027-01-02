// All the music of Mars, written down by hand. Nothing here makes a sound: band.ts does that.
//
// One small idea hides in everything. Five notes, like a breath: in, up, and out again (d e a, f# ...). Everywhere on
// Mars the last note stops one step before home and stays a question. Only at the very end does it come home.
// Every tune uses the same family of notes (D major), so one can melt into another without grinding.

export type Who = 'piano' | 'marimba' | 'glass' | 'pluck' | 'bass' | 'choir' | 'strings' | 'melodica' | 'whistle' | 'singer' | 'brass' | 'fiddle' | 'accordion' | 'drum' | 'boom' | 'shaker' | 'block';
export interface Note {
  /** seconds after the start of the bar */
  at: number;
  /** seconds */
  long: number;
  /** the key on a piano, where 60 is the middle C */
  pitch: number;
  /** 0 to 1 */
  loud: number;
  who: Who;
}
export type TuneName = 'title' | 'landing' | 'town' | 'drive' | 'danger' | 'night' | 'cave' | 'race' | 'storm' | 'dark' | 'birth' | 'home' | 'quiet' | 'feast';

/** The breath, as keys on a piano. The question and the answer differ in the last note only. */
export const ASKS = [62, 64, 69, 66, 64];
export const WHOLE = [62, 64, 69, 66, 62];

/** For each chord: the lowest note, three notes for the left hand, and a soft chord that stays below the melody. */
const CHORDS: Record<string, { b: number; l: number[]; s: number[] }> = {
  D: { b: 38, l: [38, 45, 54], s: [54, 57, 62] },
  'D/F#': { b: 42, l: [42, 50, 57], s: [54, 57, 62] },
  'D/A': { b: 45, l: [45, 54, 57], s: [54, 57, 62] },
  D7: { b: 38, l: [38, 45, 54], s: [54, 57, 60] },
  G: { b: 43, l: [43, 50, 59], s: [57, 59, 62] },
  Gm: { b: 43, l: [43, 50, 58], s: [55, 58, 62] },
  Em: { b: 40, l: [40, 47, 55], s: [55, 59, 62] },
  E7: { b: 40, l: [40, 47, 56], s: [56, 59, 62] },
  A11: { b: 45, l: [45, 52, 59], s: [55, 59, 62] },
  A: { b: 45, l: [45, 52, 57], s: [52, 57, 61] },
  A7: { b: 45, l: [45, 52, 55], s: [55, 57, 61] },
  Bm: { b: 47, l: [47, 54, 57], s: [54, 57, 62] },
  'F#m': { b: 42, l: [42, 49, 57], s: [54, 57, 61] },
  'F#7': { b: 42, l: [42, 49, 58], s: [54, 58, 61] },
  C: { b: 36, l: [36, 43, 52], s: [52, 55, 60] },
};
const KEYS: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };

/**
 * How notes are written: "d4:1 e4:1 a4:2 | f#4:4". A name and how many beats, and a line between two bars.
 * "-" is a rest and "~" holds the note before it. "[d3 a3]:4" sounds together. "!" is louder, "," is softer, "'" is short.
 * b, l0 to l2 and s0 to s5 are notes of the chord that stands over the bar, and "x" is a drum.
 * A line that is shorter than its section is played again and again.
 */
export interface Part { who: Who; loud: number; notes: string }
export interface Section {
  chords: string;
  parts: Part[];
  /** the last bar takes its time, 1.1 is a tenth longer */
  sigh?: number;
}
export interface Tune {
  /** seconds for one beat */
  beat: number;
  /** beats in a bar */
  bar: number;
  /** small notes between two beats come a little late */
  swing?: number;
  sections: Record<string, Section>;
  /** which section follows which. The second time round it may be another order. */
  form: string[][];
  /** it always begins at its beginning, instead of somewhere new each time */
  opens?: boolean;
  /** notes outside of the family that are meant */
  guests?: number[];
}

const p = (who: Who, loud: number, notes: string): Part => ({ who, loud, notes });
const soft = (who: Who, loud: number, beats: number) => p(who, loud, `[s0 s1 s2]:${beats}`);

// ---------- the town's song: everybody knows it by the second evening ----------

const TOWN_A = 'd4:1 e4:1 a4:2 | f#4:1.5 e4:2.5 | g4:1 a4:1 b4:1.5 a4:.5 | e4:3 -:1 | d4:1 e4:1 a4:2 | c#5:1.5 a4:2.5 | b4:1 a4:.5 g4:.5 f#4:1 d4:1 | e4:4';
const TOWN_A2 = 'd4:1 e4:1 a4:1.5 b4:.5 | f#4:1.5 e4:2.5 | g4:.5 a4:.5 b4:1 d5:1 b4:1 | a4:1 e4:2 -:1 | d4:1 e4:1 a4:2 | c#5:1 e5:1 c#5:.5 a4:1.5 | b4:1 a4:.5 g4:.5 f#4:.5 e4:.5 d4:1 | e4:4';
const TOWN_B = 'b4:1.5 a4:.5 g4:1 b4:1 | a4:1.5 f#4:.5 e4:1 f#4:1 | g4:1.5 f#4:.5 e4:1 g4:1 | f#4:2 d4:2 | b4:1.5 c#5:.5 d5:2 | c#5:1 a4:1 f#4:2 | g4:1 f#4:1 e4:1 d4:1 | e4:4';
const TOWN_C = '-:1 f#4:.5 a4:.5 b4:2 | a4:1 g4:1 d4:2 | -:1 e4:.5 f#4:.5 a4:2 | g4:3 -:1 | -:1 f#4:.5 a4:.5 d5:2 | b4:2 a4:1 g4:1 | f#4:1 g4:1 e4:2 | e4:4';
/** The same tune as single notes, for windows that get light one after the other. */
export const EVENING = [62, 64, 69, 66, 64, 67, 69, 71, 69, 64, 62, 64, 69, 73, 69, 71, 69, 67, 66, 62, 64];
const WALKS = 'l0:1 l1:1 l2:1 l1:1';
const PICKS = 's0:.5 s1:.5 s2:.5 s3:.5 s2:.5 s1:.5 s2:.5 s1:.5';
const STEPS = 'b:1.5 b:.5, l1:1.5 b:.5,';
const SKIPS = 'x:1 x:.5, x:.5 x:1 x:.5, x:.5';

const town: Tune = {
  beat: 0.68, bar: 4, swing: 0.06,
  sections: {
    in: { chords: 'D G D A11', parts: [p('piano', 0.34, WALKS), p('piano', 0.46, '-:2 a4:1 f#4:1 | e4:2 -:2 | -:2 a4:1 b4:1 | a4:2 e4:2'), soft('choir', 0.3, 4), p('bass', 0.4, 'b:3 l1:1')] },
    a: {
      chords: 'D Bm G A11 D F#m G A11',
      parts: [
        p('piano', 0.6, TOWN_A), p('piano', 0.34, WALKS), p('bass', 0.5, STEPS), p('pluck', 0.32, PICKS), soft('choir', 0.34, 4), p('shaker', 0.3, SKIPS),
        p('marimba', 0.5, '-:4 | -:2 f#5:.5 a5:.5 f#5:.5 e5:.5 | -:4 | -:1 b4:.5 d5:.5 e5:1 -:1 | -:4 | -:2 e5:.5 c#5:.5 a4:1 | -:4 | -:1 e5:.5 d5:.5 b4:1 a4:1'),
        p('strings', 0.34, 'f#3:4 | d3:2 f#3:2 | g3:4 | e3:4 | f#3:4 | a3:4 | b3:2 a3:1 g3:1 | g3:2 e3:2'),
        p('glass', 0.3, 'd6:2, -:2 | -:4 | -:4 | -:3 e6:1, | d6:2, -:2 | -:4 | -:4 | -:4'),
      ],
    },
    a2: {
      chords: 'D Bm G A11 D F#m G A11',
      parts: [
        p('piano', 0.6, TOWN_A2), p('piano', 0.34, WALKS), p('bass', 0.5, STEPS), p('pluck', 0.32, PICKS), soft('choir', 0.36, 4), p('shaker', 0.34, SKIPS),
        p('marimba', 0.42, 'd5:.5 a4:.5 f#4:.5 a4:.5 d5:.5 a4:.5 f#4:1 | d5:.5 b4:.5 f#4:.5 b4:.5 d5:.5 b4:.5 f#4:1 | d5:.5 b4:.5 g4:.5 b4:.5 d5:.5 b4:.5 g4:1 | e5:.5 b4:.5 g4:.5 b4:.5 e5:.5 b4:.5 g4:1 | d5:.5 a4:.5 f#4:.5 a4:.5 d5:.5 a4:.5 f#4:1 | e5:.5 c#5:.5 a4:.5 c#5:.5 e5:.5 c#5:.5 a4:1 | d5:.5 b4:.5 g4:.5 b4:.5 d5:.5 b4:.5 g4:1 | e5:.5 d5:.5 b4:.5 d5:.5 e5:2'),
        p('strings', 0.36, 'a3:4 | f#3:2 b3:2 | b3:4 | a3:2 g3:2 | f#3:2 a3:2 | c#4:4 | b3:2 a3:1 g3:1 | a3:4'),
        p('glass', 0.34, 'd5:1 e5:1 a5:2 | f#5:1.5 e5:2.5 | -:4 | -:4 | d5:1 e5:1 a5:2 | -:4 | -:4 | -:2 b5:1, a5:1,'),
        p('melodica', 0.3, '-:4 | -:4 | -:2 d5:1 b4:1 | a4:3 -:1 | -:4 | -:2 c#5:.5 a4:1.5 | -:4 | -:1 b4:1 a4:2'),
      ],
    },
    b: {
      chords: 'G F#m Em D/F# G F#m Em A11',
      parts: [
        p('piano', 0.56, TOWN_B), p('piano', 0.34, 'l0:1 l1:.5 l2:.5 l1:2'), p('bass', 0.5, 'b:2 l1:1 b:1'), p('pluck', 0.3, 's0:.5 s2:.5 s1:.5 s2:.5 s3:.5 s2:.5 s1:.5 s2:.5'), soft('choir', 0.42, 4), p('shaker', 0.28, SKIPS),
        p('melodica', 0.4, TOWN_B), p('strings', 0.4, 'd4:4 | c#4:4 | b3:4 | a3:4 | d4:2 b3:2 | a3:4 | g3:2 b3:2 | a3:4'),
        p('marimba', 0.36, '-:1 d5:.5 b4:.5 -:2 | -:1 c#5:.5 a4:.5 -:2 | -:1 b4:.5 e4:.5 -:2 | -:1 a4:.5 f#4:.5 d5:1 -:1 | -:1 d5:.5 b4:.5 -:2 | -:1 c#5:.5 a4:.5 -:2 | -:1 b4:.5 e4:.5 -:2 | -:1 e5:.5 d5:.5 b4:.5 a4:1.5'),
        p('glass', 0.28, '-:4 | -:4 | -:4 | -:2 f#5:1 a5:1 | -:4 | -:4 | -:4 | -:2 e5:2'),
      ],
    },
    c: {
      chords: 'Bm G D/F# Em Bm G Em A11', sigh: 1.06,
      parts: [
        p('piano', 0.52, TOWN_C), p('piano', 0.34, 'l0:2 l1:1 l2:1'), p('bass', 0.42, 'b:4'), soft('choir', 0.44, 4),
        p('pluck', 0.28, 's0:1 s1:1 s2:1 s1:1'), p('strings', 0.32, 'f#3:4 | g3:4 | a3:4 | g3:2 b3:2 | d4:4 | b3:4 | b3:2 g3:2 | a3:4'),
        p('glass', 0.36, 'f#5:2 -:2 | -:2 d5:1 a5:1 | -:4 | -:2 b5:1 g5:1 | -:4 | -:2 d5:1 a5:1 | -:4 | -:1 b5:1 a5:1 e5:1'),
        p('marimba', 0.3, '-:4 | -:4 | -:2 a4:.5 d5:.5 f#5:1 | -:4 | -:4 | -:4 | -:2 b4:.5 e5:.5 g5:1 | -:4'),
      ],
    },
    rest: {
      chords: 'D G D A11', sigh: 1.1,
      parts: [p('piano', 0.34, '[d3 a3]:4 | -:4 | -:2 f#4:1 e4:1 | -:4'), soft('choir', 0.34, 4), p('bass', 0.34, 'b:4 | b:4 | b:4 | -:4'), p('glass', 0.26, '-:4 | -:2 a5:2 | -:4 | e5:2 -:2'), p('pluck', 0.2, 's0:1 s2:1 s3:2 | -:4 | s0:1 s2:1 s3:2 | -:4')],
    },
  },
  form: [['in', 'a', 'b', 'a2', 'rest', 'c', 'b', 'a', 'rest'], ['c', 'a2', 'b', 'rest', 'a', 'c', 'a2', 'rest']],
};

// ---------- the first page: somebody sits down at the piano because nobody is listening ----------

const title: Tune = {
  beat: 0.92, bar: 4,
  sections: {
    in: { chords: 'G D/F# G D', parts: [p('piano', 0.5, 'd4:1 e4:1 a4:2 | ~:2 f#4:2 | -:1 d4:1 e4:1 a4:1 | f#4:1.5 e4:2.5'), p('piano', 0.34, 'l0:1 l1:3 | -:4 | l0:1 l1:3 | l0:4'), soft('choir', 0.26, 4)] },
    one: {
      chords: 'G D/F# Em A11 Bm G Em A11', sigh: 1.08,
      parts: [
        p('piano', 0.58, 'd4:1 e4:1 a4:2 | f#4:1.5 e4:2.5 | g4:1 f#4:1 b3:2 | -:1 d4:1 e4:2 | d4:1 e4:1 a4:2 | b4:1.5 a4:1 f#4:1.5 | e4:1 g4:1 f#4:1 e4:1 | e4:4'),
        p('piano', 0.36, 'l0:1 l1:1 l2:2'), soft('choir', 0.36, 4), p('bass', 0.34, 'b:4'),
        p('glass', 0.34, '-:4 | -:2 f#5:1 e5:1 | -:4 | -:3 a5:1 | -:4 | -:2 a5:2 | -:4 | -:1 b5:1 a5:1 e5:1'),
      ],
    },
    two: {
      chords: 'Bm F#m G D/F# Em F#m G A11', sigh: 1.06,
      parts: [
        p('melodica', 0.52, 'f#4:2 a4:1 b4:1 | c#5:1.5 b4:.5 a4:2 | b4:1 a4:1 f#4:2 | a4:1.5 f#4:.5 d4:2 | g4:2 f#4:1 e4:1 | e4:1 f#4:1 a4:2 | b4:2 a4:1 g4:1 | a4:1 e4:3'),
        p('piano', 0.38, 'l0:1 l1:1 l2:1 l1:1'), p('pluck', 0.26, '-:.5 s0:.5 s1:.5 s2:.5 s1:.5 s2:.5 s1:1'), soft('choir', 0.38, 4), p('bass', 0.4, 'b:3 l1:1'),
        p('glass', 0.28, '-:4 | -:4 | -:3 d6:1 | -:4 | -:4 | -:4 | -:3 d6:1 | -:2 e5:1 a5:1'),
      ],
    },
    air: { chords: 'G D G D', sigh: 1.1, parts: [soft('choir', 0.34, 4), p('glass', 0.34, 'a5:2 f#5:2 | e5:4 | -:4 | -:2 b5:1 a5:1'), p('piano', 0.3, 'l0:4 | -:4 | l0:4 | -:4')] },
    high: {
      chords: 'G D/F# Em A11 D Bm G A11', sigh: 1.1,
      parts: [
        p('glass', 0.44, 'd5:1 e5:1 a5:2 | f#5:1.5 e5:2.5 | b4:2 d5:2 | e5:4 | d5:1 e5:1 a5:2 | f#5:1.5 e5:2.5 | d5:2 b4:2 | a4:4'),
        p('singer', 0.34, 'b3:4 | a3:4 | g3:2 b3:2 | a3:4 | f#3:2 a3:2 | b3:4 | d4:2 b3:2 | a3:4'),
        p('piano', 0.36, 'l0:1 l1:1 l2:2'), soft('choir', 0.32, 4), p('bass', 0.36, 'b:4'),
      ],
    },
  },
  form: [['in', 'one', 'two', 'air', 'high', 'one', 'air'], ['high', 'two', 'one', 'air']],
  opens: true,
};

// ---------- the landing: everybody breathes in, and nobody breathes out before the ship stands ----------

const landing: Tune = {
  beat: 0.6, bar: 4,
  sections: {
    one: {
      chords: 'Bm Bm G G Em Em A11 A11',
      parts: [
        p('pluck', 0.4, 's0:.5 s1:.5 s2:.5 s1:.5 s3:.5 s1:.5 s2:.5 s1:.5'), p('bass', 0.5, 'b:2 b:2,'), p('boom', 0.5, 'x:1.5 x:2.5,'), soft('choir', 0.36, 4),
        p('glass', 0.42, '-:4 | d5:.5 e5:.5 a5:3 | -:4 | d5:.5 e5:.5 b5:3 | -:4 | e5:.5 f#5:.5 b5:3 | -:4 | d5:.5 e5:.5 a5:3'),
      ],
    },
    two: {
      chords: 'Bm Bm D/F# D/F# G G F#m F#m',
      parts: [
        p('pluck', 0.42, 's0:.5 s2:.5 s1:.5 s3:.5 s2:.5 s3:.5 s1:.5 s2:.5'), p('bass', 0.54, 'b:1.5 b:.5, b:2'), p('boom', 0.56, 'x:1.5 x:1, x:1.5,'), soft('choir', 0.4, 4),
        p('strings', 0.44, 'f#4:4 | ~:3 e4:1 | a4:4 | ~:4 | b4:3 a4:1 | f#4:4 | e4:4 | ~:3 -:1'),
        p('marimba', 0.34, '-:4 | -:2 f#5:.5 d5:.5 b4:1 | -:4 | -:2 a5:.5 f#5:.5 d5:1 | -:4 | -:2 d5:.5 b4:.5 a4:1 | -:4 | -:2 e5:.5 c#5:.5 a4:1'),
      ],
    },
    three: {
      chords: 'Em F#m G A11 Em F#m G A',
      parts: [
        p('pluck', 0.44, 's0:.5 s1:.5 s2:.5 s3:.5 s2:.5 s1:.5 s2:.5 s3:.5'), p('bass', 0.56, 'b:1 b:1, b:1, b:1,'), p('boom', 0.6, 'x:1 x:1, x:1 x:1,'), soft('choir', 0.46, 4), p('shaker', 0.3, 'x:.5, x:.5 x:.5, x:.5 x:.5, x:.5 x:.5, x:.5'),
        p('strings', 0.5, 'd4:4 | e4:4 | a4:4 | ~:4 | f#4:4 | e4:4 | b4:4 | c#5:3 -:1'),
        p('glass', 0.34, 'b5:1 -:3 | a5:1 -:3 | a5:1 -:3 | -:2 e5:1 a5:1 | b5:1 -:3 | a5:1 -:3 | d5:.5 e5:.5 a5:3 | -:4'),
      ],
    },
    wait: { chords: 'Bm Bm G G', parts: [p('boom', 0.5, 'x:1.5 x:2.5,'), p('bass', 0.46, 'b:4'), soft('choir', 0.34, 4), p('glass', 0.34, '-:4 | -:2 a5:2 | -:4 | -:2 b5:2'), p('pluck', 0.3, 's0:1 s1:1 s2:1 s1:1')] },
  },
  form: [['one', 'two', 'three', 'wait', 'two', 'three', 'wait']],
  opens: true,
};

// ---------- driving: wheels, a long road, and somebody who whistles ----------

const ROLLS = 's0:.5 s2:.5, s1:.5 s3:.5, s2:.5 s1:.5, s3:.5 s2:.5,';
const drive: Tune = {
  beat: 0.5, bar: 4, swing: 0.04,
  sections: {
    go: { chords: 'Em Em G G D D A11 A11', parts: [p('pluck', 0.5, ROLLS), p('bass', 0.56, 'b:1.5 b:.5, l1:1 b:1,'), p('drum', 0.42, 'x:1.5, x:1, x:1.5,'), p('shaker', 0.34, 'x:.5, x:.5 x:.5, x:.5 x:.5, x:.5 x:.5, x:.5'), p('marimba', 0.34, '-:4 | -:4 | -:4 | -:1 b4:.5 d5:.5 a4:2 | -:4 | -:4 | -:4 | -:1 e5:.5 d5:.5 b4:2')] },
    whistle: {
      chords: 'Em Em G G D D A11 A11 Em Em G G Bm Bm A11 A',
      parts: [
        p('whistle', 0.46, 'd5:2 e5:2 | a5:3 -:1 | f#5:3 e5:1 | e5:3 -:1 | -:1 d5:1 e5:1 f#5:1 | a5:3 f#5:1 | e5:4 | -:4 | d5:2 e5:2 | a5:3 b5:1 | b5:2 a5:1 g5:1 | f#5:3 d5:1 | f#5:2 e5:1 d5:1 | b4:2 d5:2 | e5:4 | ~:2 -:2'),
        p('pluck', 0.44, ROLLS), p('bass', 0.56, 'b:1.5 b:.5, l1:1 b:1,'), p('drum', 0.42, 'x:1.5 x:1, x:1.5,'), p('shaker', 0.36, 'x:.5, x:.5 x:.5, x:.5 x:.5, x:.5 x:.5, x:.5'), soft('choir', 0.34, 4),
        p('marimba', 0.36, '-:.5 b4:.5 -:.5 b4:.5 -:.5 g4:.5 -:1 | -:.5 b4:.5 -:.5 b4:.5 -:2 | -:.5 b4:.5 -:.5 d5:.5 -:.5 b4:.5 -:1 | -:.5 b4:.5 -:.5 d5:.5 -:2 | -:.5 a4:.5 -:.5 a4:.5 -:.5 f#4:.5 -:1 | -:.5 a4:.5 -:.5 d5:.5 -:2 | -:.5 b4:.5 -:.5 a4:.5 -:.5 b4:.5 -:1 | -:.5 b4:.5 d5:.5 b4:.5 a4:2'),
      ],
    },
    wide: {
      chords: 'G G D D Em Em Bm Bm C C G G A A A11 A11',
      parts: [
        p('melodica', 0.5, 'b4:3 a4:1 | g4:2 b4:2 | a4:3 f#4:1 | d4:3 -:1 | g4:3 f#4:1 | e4:2 g4:2 | f#4:4 | -:4 | e4:1 g4:1 c5:2 | b4:2 g4:2 | d5:3 b4:1 | g4:3 -:1 | a4:3 b4:1 | c#5:2 a4:2 | e4:4 | ~:2 -:2'),
        p('strings', 0.4, 'd4:4 | ~:4 | d4:4 | ~:4 | b3:4 | ~:4 | b3:4 | ~:2 d4:2 | c4:4 | ~:4 | b3:4 | ~:4 | c#4:4 | ~:4 | b3:4 | ~:4'),
        p('pluck', 0.42, ROLLS), p('bass', 0.56, 'b:1.5 b:.5, l1:1 b:1,'), p('drum', 0.4, 'x:1.5 x:1, x:1.5,'), p('shaker', 0.32, 'x:.5, x:.5 x:.5, x:.5 x:.5, x:.5 x:.5, x:.5'), soft('choir', 0.36, 4),
      ],
    },
    coast: { chords: 'Em Em D D G G A11 A11', parts: [p('pluck', 0.4, 's0:.5 s1:.5 s2:.5 s3:.5 s2:1 s1:1'), p('bass', 0.44, 'b:4'), p('glass', 0.3, '-:4 | -:2 e5:1 a5:1 | -:4 | f#5:4 | -:4 | -:2 a5:1 b5:1 | -:4 | e5:4'), soft('choir', 0.3, 4)] },
  },
  form: [['go', 'whistle', 'coast', 'wide', 'go', 'whistle', 'coast'], ['wide', 'go', 'coast', 'whistle', 'coast']],
  // One chord from next door, when the land gets wide.
  guests: [0],
};

// ---------- danger: something has begun, and nobody runs yet ----------

const danger: Tune = {
  beat: 0.54, bar: 4,
  sections: {
    one: {
      chords: 'Bm Bm G G Em Em F#m F#7',
      parts: [
        p('marimba', 0.42, 'b3:.5 c#4:.5 f#4:.5 d4:.5 c#4:1 f#3:1 | b3:.5 c#4:.5 f#4:.5 d4:.5 c#4:2 | b3:.5 d4:.5 g4:.5 d4:.5 b3:1 g3:1 | b3:.5 d4:.5 g4:.5 d4:.5 b3:2 | b3:.5 e4:.5 g4:.5 e4:.5 b3:1 g3:1 | b3:.5 e4:.5 g4:.5 e4:.5 b3:2 | c#4:.5 f#4:.5 a4:.5 f#4:.5 c#4:1 a3:1 | c#4:.5 f#4:.5 a#4:.5 f#4:.5 c#4:2'),
        p('bass', 0.6, 'b:1 b:1, b:1, b:1,'), p('boom', 0.6, 'x:.5 x:1.5, x:.5 x:1.5,'), p('strings', 0.4, '[b2 f#3]:4 | ~:4 | [b2 g3]:4 | ~:4 | [e3 b3]:4 | ~:4 | [f#3 c#4]:4 | [f#3 a#3]:4'),
      ],
    },
    two: {
      chords: 'Bm G D A Bm G Em F#7',
      parts: [
        p('strings', 0.46, 'f#4:3 e4:1 | d4:4 | f#4:2 a4:2 | e4:4 | f#4:3 e4:1 | d4:2 b3:2 | e4:2 g4:2 | f#4:3 -:1'),
        p('pluck', 0.42, 's0:.5 s1:.5 s2:.5 s1:.5 s0:.5 s1:.5 s2:.5 s1:.5'), p('bass', 0.6, 'b:1 b:1, b:1, b:1,'), p('boom', 0.6, 'x:.5 x:1.5, x:.5 x:1, x:.5,'), soft('choir', 0.4, 4),
        p('glass', 0.3, '-:4 | -:2 b5:1 a5:1 | -:4 | -:2 c#6:1 a5:1 | -:4 | -:2 b5:1 a5:1 | -:4 | -:4'),
      ],
    },
    still: { chords: 'Bm Bm G G', parts: [p('boom', 0.54, 'x:.5 x:3.5,'), p('bass', 0.5, 'b:4'), p('strings', 0.34, '[b2 f#3]:4 | ~:4 | [b2 g3]:4 | ~:4'), p('glass', 0.26, '-:2 f#5:2 | -:4 | -:2 d5:2 | -:4')] },
  },
  form: [['one', 'two', 'one', 'still', 'two', 'still']],
  opens: true, guests: [10],
};

// ---------- the storm: run ----------

const GALLOPS = 's0:.25 s1:.25, s2:.5 s1:.25 s2:.25, s3:.5 s0:.25 s1:.25, s2:.5 s3:.25 s2:.25, s1:.5';
const storm: Tune = {
  beat: 0.46, bar: 4,
  sections: {
    run: {
      chords: 'Bm Bm G A Bm Bm G F#7',
      parts: [
        p('pluck', 0.46, GALLOPS), p('bass', 0.66, 'b:.5 b:.5, b:.5 b:.5, b:.5 b:.5, l1:.5 b:.5,'), p('drum', 0.54, 'x:1 x:.5, x:.5 x:1 x:.5, x:.5,'), p('boom', 0.6, 'x:2 x:2,'),
        p('strings', 0.44, '[f#3 b3]:3 -:1 | -:4 | [g3 b3]:4 | [a3 c#4]:4 | [f#3 b3]:3 -:1 | -:4 | [g3 d4]:4 | [f#3 a#3 c#4]:4'),
      ],
    },
    call: {
      chords: 'Bm D G A Bm G Em F#7',
      parts: [
        p('brass', 0.5, 'b3:1 c#4:1 f#4:2 | d4:1.5 a3:2.5 | b3:1 d4:1 g4:2 | e4:1.5 c#4:2.5 | b3:1 c#4:1 f#4:2 | g4:2 b4:2 | b4:1 g4:1 e4:2 | c#4:3 -:1'),
        p('pluck', 0.4, GALLOPS), p('bass', 0.66, 'b:.5 b:.5, b:.5 b:.5, b:.5 b:.5, l1:.5 b:.5,'), p('drum', 0.56, 'x:1 x:.5, x:.5 x:1 x:.25, x:.25, x:.5'), p('boom', 0.6, 'x:2 x:2,'), p('strings', 0.44, '[l0 l1 l2]:3.5 -:.5'),
      ],
    },
    lift: {
      chords: 'G A D/F# Bm G A F#7 F#7',
      parts: [
        p('strings', 0.52, 'b4:2 a4:1 g4:1 | a4:3 e4:1 | a4:2 f#4:2 | d4:4 | b4:2 a4:1 g4:1 | a4:2 c#5:2 | c#5:4 | a#4:3 -:1'),
        p('brass', 0.34, '-:4 | -:2 c#4:1 e4:1 | f#4:4 | -:2 b3:1 f#4:1 | d4:4 | e4:4 | c#4:4 | ~:3 -:1'),
        p('pluck', 0.42, GALLOPS), p('bass', 0.64, 'b:1 b:.5, b:.5 l1:1 b:1,'), p('drum', 0.56, 'x:1 x:.5, x:.5 x:1 x:.5, x:.5'), p('boom', 0.56, 'x:4'), soft('choir', 0.5, 4),
      ],
    },
    gasp: { chords: 'Bm Bm G A', parts: [p('boom', 0.62, 'x:1.5 x:2.5,'), p('bass', 0.6, 'b:.5 b:.5, b:.5 b:.5, b:.5 b:.5, b:.5 b:.5,'), p('glass', 0.34, 'f#5:.5 d5:.5 b4:1 -:2 | -:4 | d5:.5 b4:.5 g4:1 -:2 | e5:.5 c#5:.5 a4:1 -:2'), p('pluck', 0.34, GALLOPS)] },
  },
  form: [['run', 'call', 'lift', 'gasp', 'call', 'run', 'lift', 'gasp']],
  opens: true, guests: [10],
};

// ---------- the evening: the town's song, when everybody is already in bed ----------

const ROCKS = 'l0:1 l1:1 l2:1';
const night: Tune = {
  beat: 0.9, bar: 3,
  sections: {
    one: {
      chords: 'D G D/F# Em D Bm G A11', sigh: 1.08,
      parts: [
        p('piano', 0.54, 'd4:2 e4:1 | a4:3 | f#4:2 e4:1 | e4:3 | d4:2 e4:1 | a4:2 b4:1 | b4:1.5 a4:.5 g4:1 | e4:3'), p('piano', 0.34, ROCKS),
        p('bass', 0.36, 'b:3'), p('pluck', 0.22, '-:1 s1:1 s2:1'), p('glass', 0.32, '-:3 | -:1 a5:1 b5:1 | -:3 | -:1 g5:1 b5:1 | -:3 | -:3 | -:1 d5:1 a5:1 | -:3'),
        p('strings', 0.3, 'f#3:3 | g3:3 | a3:3 | b3:3 | a3:3 | f#3:3 | g3:3 | g3:3'), soft('choir', 0.32, 3), p('marimba', 0.24, '-:3 | -:3 | -:2 d5:1 | b4:3 | -:3 | -:3 | -:3 | -:1 d5:.5 b4:.5 a4:1'),
      ],
    },
    two: {
      chords: 'Bm G D/F# A11 Bm G Em A11', sigh: 1.08,
      parts: [
        p('piano', 0.52, 'f#4:2 a4:1 | b4:3 | a4:2 f#4:1 | e4:3 | f#4:2 a4:1 | d5:3 | b4:1 g4:1 f#4:1 | e4:3'), p('piano', 0.34, ROCKS),
        p('bass', 0.36, 'b:3'), p('pluck', 0.22, 's0:1 s1:1 s2:1'), p('strings', 0.32, 'd4:3 | b3:3 | d4:3 | b3:3 | d4:3 | b3:2 a3:1 | g3:3 | a3:3'), soft('choir', 0.34, 3),
        p('glass', 0.3, '-:3 | -:1 d5:1 g5:1 | -:3 | -:2 a5:1 | -:3 | -:1 a5:1 d6:1 | -:3 | -:1 b5:1 e5:1'), p('marimba', 0.24, '-:3 | -:3 | -:1 d5:1 a4:1 | -:3 | -:3 | -:3 | -:3 | -:3'),
      ],
    },
    three: {
      chords: 'G F#m Em D G F#m Em D', sigh: 1.1,
      parts: [
        p('piano', 0.52, 'b4:2 a4:1 | a4:1 e4:2 | g4:2 f#4:1 | f#4:3 | b4:1 c#5:1 d5:1 | c#5:2 a4:1 | g4:1 f#4:1 e4:1 | f#4:3'), p('piano', 0.34, ROCKS),
        p('bass', 0.36, 'b:3'), p('pluck', 0.22, '-:1 s1:1 s2:1'), p('melodica', 0.26, '-:3 | -:3 | -:3 | -:1 a4:2 | -:3 | -:3 | -:3 | -:1 a4:2'), soft('choir', 0.36, 3),
        p('strings', 0.32, 'd4:3 | c#4:3 | b3:3 | a3:3 | d4:3 | a3:3 | g3:3 | a3:3'), p('glass', 0.3, '-:3 | -:3 | -:3 | -:1 d5:1 a5:1 | -:3 | -:3 | -:3 | -:1 d6:1 a5:1'),
      ],
    },
    four: {
      chords: 'G D/F# Em A11', sigh: 1.14,
      parts: [p('piano', 0.44, 'd5:1 e5:1 a5:1 | f#5:1 e5:2 | -:3 | -:1 b4:1 e4:1'), p('piano', 0.3, 'l0:3 | l0:3 | l0:3 | [l0 l1]:3'), p('singer', 0.34, 'b3:3 | a3:3 | b3:2 g3:1 | a3:3'), soft('choir', 0.32, 3), p('bass', 0.3, 'b:3')],
    },
    rest: { chords: 'D G', parts: [soft('choir', 0.28, 3), p('piano', 0.26, '[d3 a3]:3 | -:3'), p('bass', 0.28, 'b:3')] },
  },
  form: [['one', 'two', 'four', 'rest', 'three', 'one', 'rest', 'two', 'three', 'four', 'rest']],
};

// ---------- the long dark: the same song, and under every note it is colder ----------

const dark: Tune = {
  beat: 1.02, bar: 4,
  sections: {
    one: {
      chords: 'Bm G Em F#m Bm F#m G F#7', sigh: 1.08,
      parts: [
        p('piano', 0.52, 'd4:1 e4:1 a4:2 | f#4:1.5 e4:2.5 | g4:1 a4:1 b4:1.5 a4:.5 | e4:3 -:1 | d4:1 e4:1 a4:2 | c#5:1.5 a4:2.5 | b4:1 a4:.5 g4:.5 f#4:1 d4:1 | c#4:4'), p('piano', 0.32, 'l0:2 l1:2'),
        p('bass', 0.44, 'b:4'), p('pluck', 0.26, 's0:1 s1:1 s2:1 s1:1'), p('strings', 0.36, 'f#3:4 | g3:4 | g3:4 | f#3:4 | f#3:4 | a3:4 | b3:4 | a#3:4'), soft('choir', 0.34, 4),
        p('marimba', 0.3, '-:4 | -:2 b4:.5 d5:.5 b4:1 | -:4 | -:2 c#5:1 a4:1 | -:4 | -:2 e5:.5 c#5:.5 a4:1 | -:4 | -:4'), p('glass', 0.26, '-:4 | -:4 | -:3 b5:1 | -:4 | -:4 | -:4 | -:4 | -:2 c#5:1 f#5:1'),
      ],
    },
    two: {
      chords: 'G D/F# Em Bm G D/F# Em F#m', sigh: 1.1,
      parts: [
        p('piano', 0.48, '-:1 d4:.5 e4:.5 b4:2 | a4:2 f#4:2 | g4:1.5 f#4:.5 e4:2 | d4:4 | -:1 d4:.5 e4:.5 b4:2 | a4:2 d5:2 | b4:1 g4:1 e4:2 | c#4:4'), p('piano', 0.32, 'l0:2 l1:1 l2:1'),
        p('bass', 0.42, 'b:4'), p('strings', 0.38, 'b3:4 | a3:4 | b3:4 | f#3:4 | b3:4 | a3:4 | g3:4 | a3:4'), p('pluck', 0.24, 's0:1 s1:1 s2:2'), soft('choir', 0.36, 4),
        p('marimba', 0.26, '-:4 | -:4 | -:4 | -:2 f#4:.5 b4:.5 d5:1 | -:4 | -:4 | -:4 | -:4'), p('melodica', 0.24, '-:4 | -:4 | -:4 | -:4 | -:4 | -:4 | -:2 b4:2 | a4:3 -:1'),
      ],
    },
    rest: { chords: 'Bm G Bm', parts: [p('piano', 0.34, '[b2 f#3]:4 | -:2 d4:1 e4:1 | -:4'), soft('choir', 0.26, 4), p('bass', 0.32, 'b:4')] },
  },
  form: [['one', 'rest', 'two', 'rest']],
  opens: true, guests: [10],
};

// ---------- the cave: one bar is one breath of the ground, eleven seconds ----------

const cave: Tune = {
  beat: 2.75, bar: 4,
  sections: {
    one: {
      chords: 'G D/F# Em Bm',
      parts: [
        soft('choir', 0.5, 4), p('bass', 0.5, 'b:4'), p('boom', 0.44, 'x:4'),
        p('glass', 0.4, 'd5:.25 e5:.25 a5:1.5 f#5:.5 e5:1.5 | -:4 | d5:.25 e5:.25 b5:1.5 g5:.5 e5:1.5 | -:4'),
        p('marimba', 0.3, '-:1.5 b4:.5 -:1 d5:1 | -:.5 a5:.5 -:1.5 f#5:.25 d5:1.25 | -:2 b4:.5 -:.75 g5:.75 | -:1 f#5:.5 d5:.25 -:1.25 a4:1'),
        p('strings', 0.32, 'd3:4 | a3:4 | b3:4 | f#3:4'),
      ],
    },
    two: {
      chords: 'C G D A11', sigh: 1.02,
      parts: [
        soft('choir', 0.54, 4), p('bass', 0.5, 'b:4'), p('boom', 0.44, 'x:4'),
        p('singer', 0.4, 'e4:1.5 g4:2.5 | d4:.5 e4:.5 a4:1.75 -:1.25 | f#4:1 e4:3 | -:4'),
        p('glass', 0.32, '-:2 b5:.5 g5:1.5 | -:3 a5:1 | -:2.5 a5:.5 d6:1 | e5:.25 a5:.25 b5:3.5'),
        p('marimba', 0.28, '-:1 e5:1 -:.5 b4:1.5 | -:2 d5:.25 g5:1.75 | -:.5 f#5:.5 -:2 a4:1 | -:1.5 d5:.5 b4:2'),
      ],
    },
    three: { chords: 'Em D/F#', parts: [soft('choir', 0.4, 4), p('bass', 0.46, 'b:4'), p('boom', 0.44, 'x:4'), p('glass', 0.28, '-:1 b5:3 | -:1.5 a5:2.5')] },
  },
  form: [['one', 'two', 'three', 'one', 'three']],
  opens: true, guests: [0],
};

// ---------- the race: the breath as a joke, and a brass band that is pleased with itself ----------

const OOM = 'b:.5\' [s0 s1 s2]:.5\' l1:.5\' [s0 s1 s2]:.5\' b:.5\' [s0 s1 s2]:.5\' l1:.5\' [s0 s1 s2]:.5\'';
const CLOPS = 'x:.5 x:.25, x:.25 x:.5 x:.25, x:.25 x:.5 x:.25, x:.25 x:.5 x:.5';
const race: Tune = {
  beat: 0.42, bar: 4,
  sections: {
    hop: {
      chords: 'D D A7 A7 D G A7 D',
      parts: [
        p('melodica', 0.52, 'd5:.5\' e5:.5\' a5:1 f#5:.5\' e5:.5\' -:1 | d5:.5\' e5:.5\' a5:.5\' f#5:.5\' e5:1 -:1 | c#5:.5\' d5:.5\' g5:1 e5:.5\' c#5:.5\' -:1 | c#5:.5\' d5:.5\' g5:.5\' e5:.5\' c#5:1 -:1 | d5:.5\' e5:.5\' a5:1 f#5:1 a5:1 | b5:1 a5:.5 g5:.5 d5:1 g5:1 | a5:.5 g5:.5 e5:.5 c#5:.5 a4:.5 b4:.5 c#5:.5 e5:.5 | e5:1 -:3'),
        p('pluck', 0.5, OOM), p('bass', 0.6, 'b:1\' l1:1\' b:1\' l1:1\''), p('block', 0.34, CLOPS), p('drum', 0.4, 'x:1 x:1, x:1 x:1,'),
        p('brass', 0.4, '-:4 | -:3 f#4:.5\' a4:.5\' | -:4 | -:3 e4:.5\' g4:.5\' | -:4 | -:4 | -:4 | -:1 f#4:.5 f4:.5 e4:1.5 -:.5'),
      ],
    },
    vane: {
      chords: 'G G D D A7 A7 D A7',
      parts: [
        p('brass', 0.54, 'd5:1.5 b4:.5 g4:1 b4:1 | d5:2 e5:.5 d5:.5 b4:1 | a4:1.5 f#4:.5 d4:1 f#4:1 | a4:3 -:1 | c#5:1.5 a4:.5 e4:1 g4:1 | b4:1 a4:1 g4:1 e4:1 | f#4:1 a4:1 d5:1 f#5:1 | e5:3 -:1'),
        p('pluck', 0.48, OOM), p('bass', 0.6, 'b:1\' l1:1\' b:1\' l1:1\''), p('block', 0.3, CLOPS), p('drum', 0.42, 'x:1 x:1, x:1 x:1,'), p('shaker', 0.36, 'x:.5, x:.5 x:.5, x:.5 x:.5, x:.5 x:.5, x:.5'),
        p('whistle', 0.3, '-:4 | -:2 g5:.25 a5:.25 b5:1.5 | -:4 | -:1 f#5:.5 a5:.5 d6:1 -:1 | -:4 | -:4 | -:4 | -:1 a5:.25 b5:.25 a5:.5 e5:2'),
      ],
    },
    chase: {
      chords: 'Bm Bm G G Em E7 A7 A7',
      parts: [
        p('marimba', 0.46, 'b4:.25 d5:.25 f#5:.25 d5:.25 b4:.25 d5:.25 f#5:.25 d5:.25 b4:.25 d5:.25 f#5:.5 b5:1 | b4:.25 d5:.25 f#5:.25 d5:.25 b4:.25 d5:.25 f#5:.25 d5:.25 a5:.5 f#5:.5 d5:1 | b4:.25 d5:.25 g5:.25 d5:.25 b4:.25 d5:.25 g5:.25 d5:.25 b4:.25 d5:.25 g5:.5 b5:1 | b4:.25 d5:.25 g5:.25 d5:.25 b4:.25 d5:.25 g5:.25 d5:.25 a5:.5 g5:.5 d5:1 | b4:.25 e5:.25 g5:.25 e5:.25 b4:.25 e5:.25 g5:.25 e5:.25 b5:.5 g5:.5 e5:1 | b4:.25 e5:.25 g#5:.25 e5:.25 b4:.25 e5:.25 g#5:.25 e5:.25 b5:.5 g#5:.5 e5:1 | a4:.25 c#5:.25 e5:.25 c#5:.25 a4:.25 c#5:.25 e5:.25 g5:.25 a5:.5 g5:.5 e5:1 | a5:.5 g5:.5 e5:.5 c#5:.5 a4:1 -:1'),
        p('pluck', 0.48, OOM), p('bass', 0.62, 'b:1\' l1:1\' b:1\' l1:1\''), p('block', 0.34, CLOPS), p('drum', 0.44, 'x:1 x:.5, x:.5 x:1 x:1,'),
        p('strings', 0.34, 'd4:4 | f#4:4 | d4:4 | b3:4 | b3:2 e4:2 | d4:4 | c#4:4 | e4:3 -:1'),
      ],
    },
    turn: { chords: 'D D', parts: [p('pluck', 0.5, OOM), p('bass', 0.6, 'b:1\' l1:1\' b:1\' l1:1\''), p('block', 0.36, CLOPS), p('drum', 0.44, 'x:1 x:1, x:1 x:.5, x:.5'), p('melodica', 0.3, '-:4 | -:2 a4:.5\' d5:.5\' f#5:1\'')] },
  },
  form: [['turn', 'hop', 'vane', 'hop', 'chase', 'turn', 'vane', 'chase']],
  opens: true, guests: [8],
};

// ---------- a child is born: one music box, very small, and after a while somebody hums ----------

const birth: Tune = {
  beat: 1, bar: 3,
  sections: {
    wait: { chords: 'G G', parts: [p('glass', 0.3, '-:3 | -:1 d5:1 e5:1')] },
    one: {
      chords: 'G D/F# Em D G D/F# Em A11', sigh: 1.1,
      parts: [
        p('glass', 0.44, 'a5:3 | f#5:2 e5:1 | e5:3 | -:1 d5:1 e5:1 | a5:2 b5:1 | a5:2 f#5:1 | g5:1 f#5:1 e5:1 | e5:3'),
        p('piano', 0.34, 'l0:1 l1:2 | l0:1 l2:2 | l0:1 l1:2 | l0:1 l2:2'), soft('choir', 0.22, 3),
      ],
    },
    two: {
      chords: 'G D/F# Em D G Gm D A11', sigh: 1.12,
      parts: [
        p('singer', 0.46, 'd4:1 b3:2 | a3:2 d4:1 | b3:2 g3:1 | a3:3 | d4:2 e4:1 | d4:3 | a3:3 | b3:2 a3:1'),
        p('glass', 0.34, '-:3 | -:3 | -:1 b5:1 g5:1 | f#5:3 | -:3 | -:1 d6:1 a#5:1 | a5:3 | -:1 e5:1 a5:1'),
        p('piano', 0.36, 'l0:1 l1:1 l2:1'), soft('choir', 0.28, 3), p('bass', 0.3, 'b:3'),
      ],
    },
    rest: { chords: 'D G D', parts: [soft('choir', 0.22, 3), p('glass', 0.28, '-:3 | -:3 | -:1 d5:1 e5:1')] },
  },
  form: [['wait', 'one', 'two', 'rest', 'one', 'rest']],
  opens: true, guests: [10],
};

// ---------- nothing to be done: a few notes, and a lot of room between them ----------

const quiet: Tune = {
  beat: 1.14, bar: 4,
  sections: {
    one: {
      chords: 'Bm G D/F# A11 Bm G', sigh: 1.06,
      parts: [
        p('piano', 0.48, '-:1 d4:1 e4:2 | a4:4 | -:4 | -:1 f#4:1 e4:2 | -:4 | -:4'), p('piano', 0.32, 'l0:2 l1:2 | l0:2 l1:2 | l0:4 | l0:2 l1:2 | l0:4 | -:4'),
        p('strings', 0.3, 'f#3:4 | g3:4 | a3:4 | g3:4 | f#3:4 | d3:4'), soft('choir', 0.24, 4),
      ],
    },
    two: {
      chords: 'Em Bm G D/F# Em Bm', sigh: 1.06,
      parts: [
        p('piano', 0.46, 'b4:2 a4:1 g4:1 | f#4:4 | -:4 | d4:1 e4:1 f#4:2 | e4:4 | -:4'), p('piano', 0.32, 'l0:2 l1:2 | l0:2 l1:2 | l0:4 | l0:2 l1:2 | l0:2 l1:2 | l0:4'),
        p('strings', 0.32, 'b3:4 | a3:4 | b3:4 | a3:4 | g3:4 | f#3:4'), p('glass', 0.24, '-:4 | -:4 | -:2 a5:2 | -:4 | -:4 | -:2 f#5:2'), soft('choir', 0.24, 4),
      ],
    },
    rest: { chords: 'G Bm', parts: [p('strings', 0.22, 'd3:4 | f#3:4')] },
  },
  form: [['one', 'rest', 'two', 'rest']],
  opens: true,
};

// ---------- the feast: a round dance for boots, in a third of the weight ----------

const TURNS = 'b:1 [s0 s1 s2]:1\' [s0 s1 s2]:1\'';
const feast: Tune = {
  beat: 0.38, bar: 3,
  sections: {
    call: { chords: 'D D G A7', parts: [p('pluck', 0.46, TURNS), p('bass', 0.6, 'b:2 -:1'), p('drum', 0.46, 'x:1 x:1, x:1,')] },
    one: {
      chords: 'D D G G D Bm Em A7 D D G G D Em A7 D',
      parts: [
        p('fiddle', 0.5, 'd5:1 e5:1 a5:1 | ~:2 f#5:1 | e5:3 | -:1 d5:1 b4:1 | d5:1 e5:1 a5:1 | ~:1 b5:1 a5:1 | g5:1 f#5:1 e5:1 | e5:3 | d5:1 e5:1 a5:1 | ~:2 f#5:1 | g5:1 b5:1 a5:1 | g5:2 d5:1 | f#5:1 a5:1 f#5:1 | g5:1 e5:1 b4:1 | c#5:1 e5:1 g5:1 | f#5:3'),
        p('accordion', 0.36, TURNS), p('bass', 0.62, 'b:2 l1:1\''), p('drum', 0.48, 'x:1 x:1, x:1,'), p('shaker', 0.3, '-:1 x:1 x:1,'),
      ],
    },
    two: {
      chords: 'G G D D E7 E7 A7 A7 G G D Bm Em A7 D D',
      parts: [
        p('accordion', 0.5, 'b4:1 d5:1 g5:1 | ~:1 f#5:1 g5:1 | a5:1 f#5:1 d5:1 | a4:3 | b4:1 d5:1 e5:1 | ~:1 f#5:1 e5:1 | e5:1 c#5:1 e5:1 | a5:3 | b5:1 g5:1 d5:1 | g5:1 a5:1 b5:1 | a5:1 f#5:1 d5:1 | f#5:2 b4:1 | e5:1 g5:1 b4:1 | c#5:1 b4:1 a4:1 | d5:1 a4:1 f#4:1 | e4:3'),
        p('pluck', 0.46, TURNS), p('bass', 0.62, 'b:2 l1:1\''), p('drum', 0.5, 'x:1 x:.5, x:.5, x:1,'), p('shaker', 0.32, '-:1 x:1 x:1,'),
        p('fiddle', 0.34, 'd4:3 | ~:3 | f#4:3 | ~:3 | e4:3 | d4:3 | c#4:3 | e4:3 | d4:3 | ~:3 | f#4:3 | ~:3 | g4:3 | e4:3 | f#4:3 | ~:3'),
      ],
    },
    high: {
      chords: 'D A7 Bm F#m G D/F# Em A7 D A7 Bm F#m G D/F# A7 D',
      parts: [
        p('fiddle', 0.52, 'f#5:2 a5:1 | e5:2 a5:1 | d5:1 e5:1 f#5:1 | c#5:3 | b4:1 d5:1 g5:1 | f#5:2 d5:1 | e5:1 f#5:1 g5:1 | a5:3 | f#5:1 a5:1 d6:1 | c#6:1 a5:1 e5:1 | f#5:1 b5:1 a5:1 | a5:2 f#5:1 | g5:1 b5:1 d6:1 | a5:1 f#5:1 d5:1 | e5:1 f#5:1 g5:1 | f#5:3'),
        p('whistle', 0.28, 'd6:3, | ~:3 | -:3 | -:3 | -:3 | d6:1 a5:1 f#5:1 | -:3 | -:3 | -:3 | -:3 | d6:3, | c#6:3, | -:3 | -:3 | -:3 | d6:3,'),
        p('accordion', 0.38, TURNS), p('bass', 0.64, 'b:1 l1:1 b:1,'), p('drum', 0.52, 'x:1 x:1, x:.5, x:.5,'), p('shaker', 0.34, 'x:1, x:1 x:1,'),
      ],
    },
  },
  form: [['call', 'one', 'two', 'one', 'high', 'two', 'high', 'call']],
  opens: true, guests: [8],
};

// ---------- home: the whole town plays, and at last the breath is whole ----------

const home: Tune = {
  beat: 0.78, bar: 4,
  sections: {
    door: { chords: 'G D/F# Em A11', sigh: 1.06, parts: [p('piano', 0.52, 'd4:1 e4:1 a4:2 | f#4:1.5 e4:2.5 | -:1 g4:1 b4:2 | a4:4'), p('piano', 0.34, 'l0:1 l1:1 l2:2'), p('strings', 0.28, 'd3:4 | f#3:4 | g3:4 | g3:4')] },
    a: {
      chords: 'D Bm G A11 D F#m G A11',
      parts: [
        p('piano', 0.56, TOWN_A), p('piano', 0.34, WALKS), p('bass', 0.5, 'b:2 l1:2'), p('pluck', 0.3, PICKS), soft('choir', 0.4, 4),
        p('strings', 0.44, 'f#3:2 a3:2 | b3:2 f#3:2 | b3:2 d4:2 | b3:4 | a3:4 | c#4:4 | d4:2 b3:2 | a3:4'),
        p('melodica', 0.3, '-:4 | -:2 f#4:1 e4:1 | -:4 | -:1 b4:1 a4:2 | -:4 | -:4 | -:4 | -:1 b4:1 a4:2'),
        p('glass', 0.3, 'd5:1 e5:1 a5:2 | -:4 | -:2 b5:2 | -:4 | d5:1 e5:1 a5:2 | -:4 | -:4 | -:2 e5:2'),
      ],
    },
    b: {
      chords: 'G F#m Em D/F# G F#m Em A',
      parts: [
        p('whistle', 0.4, 'b5:1.5 a5:.5 g5:1 b5:1 | a5:1.5 f#5:.5 e5:1 f#5:1 | g5:1.5 f#5:.5 e5:1 g5:1 | f#5:2 d5:2 | b5:1.5 c#6:.5 d6:2 | c#6:1 a5:1 f#5:2 | g5:1 f#5:1 e5:1 d5:1 | e5:4'),
        p('piano', 0.5, TOWN_B), p('piano', 0.34, 'l0:1 l1:.5 l2:.5 l1:2'), p('bass', 0.52, 'b:2 l1:1 b:1'), soft('choir', 0.5, 4), p('pluck', 0.3, 's0:.5 s2:.5 s1:.5 s2:.5 s0:.5 s2:.5 s1:.5 s2:.5'), p('shaker', 0.3, SKIPS),
        p('strings', 0.5, 'd4:4 | c#4:4 | b3:4 | a3:2 d4:2 | g4:4 | e4:4 | b3:2 g3:2 | c#4:4'),
        p('marimba', 0.34, '-:1 d5:.5 b4:.5 -:2 | -:1 c#5:.5 a4:.5 -:2 | -:1 b4:.5 e4:.5 -:2 | -:1 a4:.5 f#4:.5 d5:1 -:1 | -:1 d5:.5 b4:.5 -:2 | -:1 c#5:.5 a4:.5 -:2 | -:1 b4:.5 e4:.5 -:2 | -:1 e5:.5 c#5:.5 a4:2'),
      ],
    },
    whole: {
      chords: 'G A D D G Gm D D', sigh: 1.16,
      parts: [
        p('piano', 0.6, 'd5:1 e5:1 a5:2 | f#5:4 | d5:4 | -:4 | d4:1 e4:1 a4:2 | -:4 | f#4:2 d4:2 | ~:4'),
        p('piano', 0.36, 'l0:1 l1:1 l2:2 | l0:1 l1:1 l2:2 | l0:1 l1:1 l2:2 | l0:4 | l0:1 l1:3 | l0:1 l1:3 | l0:1 l1:3 | -:4'),
        p('strings', 0.52, 'b3:2 d4:2 | c#4:4 | d4:4 | a3:4 | b3:4 | a#3:4 | a3:4 | ~:4'), p('choir', 0.56, '[s0 s1 s2]:4'), p('bass', 0.54, 'b:4'),
        p('glass', 0.4, 'd5:1 e5:1 a5:2 | f#5:4 | d5:2 f#5:2 | a5:4 | -:4 | -:4 | -:2 a5:2 | d6:4'), p('whistle', 0.3, '-:4 | f#5:4 | d5:4 | -:4 | -:4 | -:4 | -:4 | -:4'),
        p('singer', 0.34, '-:4 | -:4 | -:4 | -:4 | d4:2 b3:2 | d4:4 | a3:4 | ~:4'),
      ],
    },
    rest: { chords: 'D G D D', parts: [soft('choir', 0.3, 4), p('piano', 0.28, '[d3 a3]:4 | -:4 | -:2 f#4:1 d4:1 | -:4'), p('bass', 0.3, 'b:4')] },
  },
  form: [['door', 'a', 'b', 'whole', 'rest', 'a', 'whole', 'rest']],
  opens: true, guests: [10],
};

export const TUNES: Record<TuneName, Tune> = { title, landing, town, drive, danger, night, cave, race, storm, dark, birth, home, quiet, feast };

// ---------- from writing to notes ----------

interface Written { beat: number; beats: number; keys: string[]; loud: number; short: boolean; held: boolean }
/** Reads one line of music, bar by bar. */
export function read(notes: string): Written[][] {
  return notes.split('|').map(bar => {
    let beat = 0;
    return bar.trim().replace(/\[[^\]]*\]/g, x => x.replace(/ /g, '+')).split(/\s+/).filter(Boolean).map(word => {
      const [, name, beats, marks] = /^(.+?):([\d.]+)([!,']*)$/.exec(word) ?? [];
      if (!name) throw new Error(`What is "${word}"?`);
      const at = beat;
      beat += Number(beats);
      return {
        beat: at, beats: Number(beats), held: name === '~',
        keys: name === '-' || name === '~' ? [] : name.replace(/[[\]]/g, '').split('+'),
        loud: marks.includes('!') ? 1.25 : marks.includes(',') ? 0.66 : 1, short: marks.includes('\''),
      };
    });
  });
}
function keyOf(name: string, chord: string): number {
  const c = CHORDS[chord];
  if (!c) throw new Error(`There is no chord "${chord}".`);
  if (name === 'x') return 60;
  if (name === 'b') return c.b;
  const part = /^([ls])(\d)$/.exec(name);
  if (part) {
    const all = part[1] === 'l' ? c.l : c.s;
    const i = Number(part[2]);
    return all[i % all.length] + 12 * Math.floor(i / all.length);
  }
  const key = /^([a-g])(#?)(\d)$/.exec(name);
  if (!key) throw new Error(`There is no note "${name}".`);
  return (Number(key[3]) + 1) * 12 + KEYS[key[1]] + (key[2] ? 1 : 0);
}

/** An even number from 0 to 1 that belongs to these numbers, so the same bar is always played the same way. */
function pick(...of: number[]): number {
  let h = 2166136261;
  for (const n of of) h = Math.imul(h ^ (n + 0x9e37), 16777619) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 3266489917) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export interface Bar { notes: Note[]; long: number; section: string; /** this is the first bar of a section */ first: boolean }
interface Place { section: string; bar: number; of: number; pass: number }
const places = new Map<TuneName, Place[]>();
/** Every bar of a tune, one after the other, until it begins again. */
export function plan(name: TuneName): Place[] {
  let all = places.get(name);
  if (!all) {
    const t = TUNES[name];
    all = t.form.flatMap((form, pass) => form.flatMap(section => {
      const of = t.sections[section].chords.split(' ').length;
      return Array.from({ length: of }, (_, bar) => ({ section, bar, of, pass }));
    }));
    places.set(name, all);
  }
  return all;
}
const sheets = new Map<Section, { chords: string[]; parts: Written[][][] }>();

/** What is played in bar number n. */
export function barOf(name: TuneName, n: number): Bar {
  const t = TUNES[name];
  const all = plan(name);
  const at = all[n % all.length];
  const s = t.sections[at.section];
  let sheet = sheets.get(s);
  if (!sheet) sheets.set(s, (sheet = { chords: s.chords.split(' '), parts: s.parts.map(x => read(x.notes)) }));
  const sigh = at.bar === at.of - 1 ? s.sigh ?? 1 : 1;
  const beat = t.beat * sigh;
  const notes: Note[] = [];
  s.parts.forEach((part, k) => {
    const bars = sheet.parts[k];
    bars[at.bar % bars.length].forEach((w, i) => {
      if (!w.keys.length || w.beats === 0) return;
      let beats = w.beats;
      // A note may be held over the line into the next bars.
      if (w.beat + w.beats >= t.bar) for (let b = at.bar + 1; b < at.of; b++) {
        const next = bars[b % bars.length][0];
        if (!next?.held) break;
        beats += next.beats;
        if (next.beats < t.bar) break;
      }
      const late = t.swing && w.beat % 1 === 0.5 ? t.swing : 0;
      // Nobody is a machine: every note is a few thousandths of a second early or late.
      const human = (pick(n, k, i) - 0.5) * Math.min(0.024, t.beat * 0.03);
      const lean = part.who === 'piano' && w.keys.length === 1 && w.beat === 0 && k > 0 ? 0.008 : 0;
      w.keys.forEach((key, j) => notes.push({
        who: part.who, pitch: keyOf(key, sheet.chords[at.bar]),
        at: Math.max(0, (w.beat + late) * beat + human + lean + j * (part.who === 'piano' ? 0.022 : part.who === 'pluck' ? 0.01 : 0)),
        long: beats * beat * (w.short ? 0.42 : 1), loud: part.loud * w.loud * (0.93 + 0.14 * pick(n, k, i, 7)),
      }));
    });
  });
  return { notes, long: t.bar * beat, section: at.section, first: at.bar === 0 };
}
