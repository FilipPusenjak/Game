// Everybody babbles, and nobody sounds like anybody else. The vowels are the ones that are written there.
import { buffer } from './band';
import { hen } from './samples';
import { hiss, tape, type Room } from './tools';

interface Voice {
  /** how high, in hertz */
  hz: number;
  /** how large the head is: children are at 1.3, large people at 0.9 */
  head?: number;
  kind?: 'warm' | 'reed' | 'tin' | 'old';
  /** seconds for one syllable */
  pace?: number;
  /** how much it goes up and down */
  lilt?: number;
  /** a trembling voice */
  shaky?: number;
  /** over the radio. "bad" crackles */
  radio?: 'good' | 'bad';
  loud?: number;
  breath?: number;
}
const VOICES: Record<string, Voice> = {
  rosa: { hz: 262, head: 1.02, lilt: 0.8 }, uma: { hz: 304, head: 1.1, pace: 0.076 }, ben: { hz: 158, head: 0.94, pace: 0.096, lilt: 1.2 }, ada: { hz: 286, head: 1.06, pace: 0.088, lilt: 0.8 },
  tom: { hz: 142, head: 0.9, lilt: 1.3 }, noor: { hz: 330, head: 1.1, pace: 0.07, lilt: 1.5 }, jun: { hz: 208, head: 1, pace: 0.098, lilt: 0.55 }, olga: { hz: 226, head: 0.96, pace: 0.094, lilt: 0.5 },
  vane: { hz: 318, head: 1.04, pace: 0.096, lilt: 1.7, radio: 'good' },
  // The robots. A tin on tracks, a butler, a grandmother and a landing computer that is almost ready.
  biscuit: { hz: 560, head: 1.5, kind: 'tin', pace: 0.072, lilt: 1.2, loud: 0.5 }, percival: { hz: 176, head: 1.12, kind: 'reed', pace: 0.1, lilt: 0.45, loud: 0.8 },
  aunt: { hz: 196, head: 1.2, kind: 'old', pace: 0.17, lilt: 0.7, shaky: 0.03, radio: 'bad', loud: 2 }, computer: { hz: 294, head: 1.35, kind: 'tin', pace: 0.11, lilt: 0, loud: 0.5 },
  // Ship two
  amir: { hz: 150, head: 0.92, lilt: 1.1 }, salma: { hz: 244, pace: 0.09, lilt: 0.7 }, nadia: { hz: 232, head: 0.98, pace: 0.1, shaky: 0.014, lilt: 1.3 }, sami: { hz: 192, pace: 0.066, lilt: 1.4 },
  ilse: { hz: 268, head: 1.04, pace: 0.096, lilt: 0.6 }, bo: { hz: 128, head: 0.88, pace: 0.108, lilt: 0.7 }, femi: { hz: 166, head: 0.95, lilt: 1.5 }, kai: { hz: 200, pace: 0.08 },
  maja: { hz: 276, pace: 0.078 }, sten: { hz: 136, head: 0.9, pace: 0.104, lilt: 0.7 }, pip: { hz: 405, head: 1.24, pace: 0.07, lilt: 1.7 }, lotte: { hz: 455, head: 1.32, pace: 0.092, lilt: 0.7 },
  // Ship three
  mo: { hz: 162, pace: 0.078, lilt: 1.4 }, dina: { hz: 288, pace: 0.07 }, paco: { hz: 148, lilt: 1.1 }, wes: { hz: 132, head: 0.9, pace: 0.116, lilt: 0.4 },
  clem: { hz: 140, pace: 0.1, lilt: 0.6, breath: 0.5, loud: 0.7 }, yara: { hz: 262, pace: 0.09 }, otis: { hz: 120, head: 0.88, pace: 0.11, lilt: 0.5 }, wren: { hz: 312, head: 1.08, pace: 0.08 },
  grace: { hz: 228, pace: 0.104, lilt: 0.6, breath: 0.25 }, marek: { hz: 156, pace: 0.1, lilt: 0.7 }, lupe: { hz: 274 }, tess: { hz: 298, pace: 0.084 },
  walter: { hz: 146, head: 0.92, shaky: 0.02, pace: 0.106 }, irma: { hz: 218, shaky: 0.018, pace: 0.1, lilt: 1.3 }, hugo: { hz: 134, head: 0.9, shaky: 0.026, pace: 0.12 }, bea: { hz: 240, shaky: 0.012, pace: 0.088, lilt: 1.3 },
  // The last ship, and somebody who was born here
  young: { hz: 222, pace: 0.072, lilt: 1.3, radio: 'good' }, child: { hz: 500, head: 1.4, pace: 0.13, lilt: 1.2, loud: 0.85 },
};
/** Somebody new gets a voice that belongs to their name, and keeps it. */
export function voiceOf(who: string): Voice {
  if (VOICES[who]) return VOICES[who];
  let h = 7;
  for (let i = 0; i < who.length; i++) h = (Math.imul(h, 31) + who.charCodeAt(i)) >>> 0;
  const high = h % 2 === 1;
  return { hz: (high ? 225 : 132) + ((h >>> 3) % 75), head: high ? 1.06 : 0.94, pace: 0.076 + ((h >>> 9) % 30) / 1000, lilt: 0.5 + ((h >>> 14) % 10) / 10 };
}

/** Two places in the mouth for every vowel. */
const MOUTH: Record<string, [number, number]> = { a: [780, 1320], e: [520, 1850], i: [320, 2300], o: [500, 900], u: [350, 800], y: [330, 2050] };
interface Syllable { at: number; long: number; mouth: [number, number]; up: number; hard: boolean }
/** The sentence, cut into syllables, with room where there is a comma. Long speeches are only begun. */
export function syllables(text: string, v: Voice): Syllable[] {
  const pace = v.pace ?? 0.084;
  const most = pace > 0.14 ? 4.4 : 2.3;
  const out: Syllable[] = [];
  let t = 0;
  const words = text.toLowerCase().split(/\s+/);
  for (const [w, word] of words.entries()) {
    if (/^[.…]+$/.test(word)) { t += 0.3; continue; }
    const vowels = word.match(/[aeiouy]+/g) ?? (/[a-z0-9]/.test(word) ? ['e'] : []);
    // A silent "e" at the end stays silent.
    const said = vowels.length > 1 && /[^aeiouy]e[^a-z]*$/.test(word) ? vowels.slice(0, -1) : vowels;
    said.slice(0, 4).forEach((x, i) => {
      const code = word.charCodeAt(i % word.length) + x.charCodeAt(0) * 3 + w * 7;
      const long = pace * (i === 0 && said.length > 1 ? 1.15 : said.length === 1 && word.length < 4 ? 0.85 : 1);
      out.push({ at: t, long, mouth: MOUTH[x[0]] ?? MOUTH.e, up: ((code % 9) - 4) * 0.032, hard: i === 0 && /^[stkpfcxzh]/.test(word) });
      t += long;
    });
    t += /[.!?:]/.test(word) ? pace * 2.6 : /,/.test(word) ? pace * 1.5 : pace * 0.22;
    if (t > most) break;
  }
  return out;
}

const waves = new WeakMap<BaseAudioContext, Map<string, PeriodicWave>>();
function wave(ctx: BaseAudioContext, kind: NonNullable<Voice['kind']>): PeriodicWave {
  let own = waves.get(ctx);
  if (!own) waves.set(ctx, (own = new Map()));
  let w = own.get(kind);
  if (!w) {
    const n = 24;
    const im = new Float32Array(n);
    for (let i = 1; i < n; i++) im[i] = kind === 'warm' ? i ** -1.15 : kind === 'reed' ? (i % 2 ? i ** -0.9 : 0.15 / i) : kind === 'tin' ? (i % 2 ? 1 / i : 0) : i ** -0.7;
    own.set(kind, (w = ctx.createPeriodicWave(new Float32Array(n), im)));
  }
  return w;
}

let lastGood = -99;
/** Says it. Tells how many seconds it takes. */
export function babble(r: Room, t0: number, who: string, text: string, loud = 1): number {
  const { ctx } = r;
  if (who === 'hen') { tape(r, t0, buffer(`hen${text.length % 4}`, () => hen(text.length % 4)), { loud: 0.3 * loud }); return 0.6; }
  const v = voiceOf(who);
  const all = syllables(text, v);
  if (!all.length) return 0;
  const last = all[all.length - 1];
  const end = t0 + last.at + last.long;
  const asks = /\?["')]*$/.test(text.trim());
  const kind = v.kind ?? 'warm';
  const head = v.head ?? 1;
  const machine = kind === 'tin' || kind === 'reed';

  const o = ctx.createOscillator();
  o.setPeriodicWave(wave(ctx, kind));
  const g = ctx.createGain();
  g.gain.value = 0;
  g.gain.setValueAtTime(0, t0);
  const filters = [0, 1].map(i => {
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = i ? 7 : 4.5;
    const much = ctx.createGain();
    much.gain.value = i ? 0.55 : 1;
    o.connect(f).connect(much).connect(g);
    return f;
  });
  // The chest: without it a voice is only a telephone.
  const chest = ctx.createBiquadFilter();
  chest.type = 'lowpass';
  chest.frequency.value = v.hz * 1.5;
  const some = ctx.createGain();
  some.gain.value = v.radio ? 0.1 : 0.4;
  o.connect(chest).connect(some).connect(g);
  if (v.shaky) {
    const l = ctx.createOscillator();
    const much = ctx.createGain();
    l.frequency.value = 6.1;
    much.gain.value = v.hz * v.shaky;
    l.connect(much).connect(o.frequency);
    l.start(t0);
    l.stop(end + 0.1);
  }
  const top = 0.29 * loud * (v.loud ?? 1);
  all.forEach((s, i) => {
    const t = t0 + s.at;
    const left = all.length - i;
    // Sentences sink towards their end, and questions climb.
    let k = 1.06 - 0.16 * (i / all.length) + s.up * (v.lilt ?? 1);
    if (asks && left <= 3) k *= [1.3, 1.18, 1.05][left - 1];
    let hz = v.hz * k;
    if (machine) hz = v.hz * 2 ** (Math.round(Math.log2(k) * 6) / 6);
    o.frequency.setValueAtTime(hz, t);
    if (!machine) o.frequency.linearRampToValueAtTime(hz * (asks && left === 1 ? 1.12 : 0.95), t + s.long * 0.9);
    filters.forEach((f, j) => f.frequency.setTargetAtTime(s.mouth[j] * head, t, machine ? 0.003 : 0.014));
    const open = s.hard ? 0.018 : 0.009;
    g.gain.setValueAtTime(top * 0.06, t);
    g.gain.linearRampToValueAtTime(top * (i % 3 === 0 ? 1 : 0.84), t + open + 0.01);
    // Between two syllables the voice goes on a little, and between two sentences it does not.
    const gap = i + 1 < all.length && all[i + 1].at - s.at - s.long > 0.06;
    g.gain.setTargetAtTime(gap ? 0 : top * 0.06, t + s.long * (gap ? 0.75 : 0.62), s.long * 0.14);
    if (s.hard) hiss(r, t - 0.006, { from: 3600 * head, loud: 0.022 * loud, long: 0.035, sharp: 1.1 });
  });
  g.gain.setTargetAtTime(0, end, 0.02);
  o.start(t0);
  o.stop(end + 0.2);
  if (v.breath) hiss(r, t0, { from: 1400 * head, loud: 0.05 * v.breath * loud, long: Math.max(0.2, end - t0), rise: 0.06, stay: 0.7, sharp: 0.8 });

  if (!v.radio) { g.connect(r.dry); return end - t0; }
  const low = ctx.createBiquadFilter();
  low.type = 'highpass';
  low.frequency.value = v.radio === 'bad' ? 560 : 330;
  const high = ctx.createBiquadFilter();
  high.type = 'lowpass';
  high.frequency.value = v.radio === 'bad' ? 1900 : 3400;
  g.connect(low).connect(high).connect(r.dry);
  if (v.radio === 'bad') {
    // Forty years of sand in the aerial.
    hiss(r, t0 - 0.02, { from: 1700, loud: 0.016 * loud, long: end - t0 + 0.3, rise: 0.05, stay: 0.85, sharp: 0.8 });
    for (let t = t0; t < end; t += 0.05 + Math.random() * 0.3) hiss(r, t, { from: 1200 + Math.random() * 1500, loud: 0.11 * loud * Math.random(), long: 0.022, sharp: 2 });
  } else {
    if (who === 'vane' && t0 - lastGood > 9) for (const [i, hz] of [1480, 1865].entries()) tape(r, t0 - 0.02 + i * 0.07, buffer('ping', () => new Float32Array(9000).map((_, j) => Math.sin(j * 0.2906) * Math.exp(-j / 1700) * Math.min(1, j / 50))), { loud: 0.05 * loud, rate: hz / 1480, echo: 0.6 });
    lastGood = who === 'vane' ? end : lastGood;
  }
  return end - t0;
}
