// What one hears of a rope: it hums like a low string when it is tight, and the load scrapes over the sand.
import { channel } from '../ui/sound/player';

interface Strings { ctx: AudioContext; hum: GainNode; tone: OscillatorNode; over: OscillatorNode; creak: GainNode; scrape: GainNode; sand: BiquadFilterNode }
let s: Strings | null = null;

function build(): Strings | null {
  const c = channel();
  if (!c) return null;
  if (s?.ctx === c.ctx) return s;
  const { ctx } = c;
  const quiet = () => { const g = ctx.createGain(); g.gain.value = 0; return g; };
  const tone = (kind: OscillatorType, hz: number) => { const o = ctx.createOscillator(); o.type = kind; o.frequency.value = hz; o.start(); return o; };
  const filter = (kind: BiquadFilterType, hz: number, q: number) => { const f = ctx.createBiquadFilter(); f.type = kind; f.frequency.value = hz; f.Q.value = q; return f; };
  const hum = quiet();
  const [low, over] = [tone('triangle', 98), tone('sine', 197)];
  const soft = filter('lowpass', 420, 1);
  low.connect(soft);
  over.connect(soft);
  soft.connect(hum).connect(c.out);
  // Fibres that give way one after the other.
  const creak = quiet();
  tone('sawtooth', 23).connect(filter('bandpass', 950, 7)).connect(creak).connect(c.out);
  const scrape = quiet();
  const hiss = ctx.createBufferSource();
  hiss.buffer = c.hiss;
  hiss.loop = true;
  hiss.start();
  const sand = filter('bandpass', 420, 0.8);
  hiss.connect(sand).connect(scrape).connect(c.out);
  s = { ctx, hum, tone: low, over, creak, scrape, sand };
  return s;
}

/** Called in every moment while something hangs on the rope. Both numbers go from 0 to 1. Whoever stops calling hears it fade. */
export function strain(tight: number, drags: number) {
  const a = build();
  if (!a) return;
  const t = a.ctx.currentTime;
  const set = (p: AudioParam, to: number, over: number) => {
    p.cancelScheduledValues(t);
    p.setTargetAtTime(to, t, over);
    p.setTargetAtTime(0, t + 0.25, 0.08);
  };
  set(a.hum.gain, tight * tight * 0.1, 0.05);
  set(a.creak.gain, Math.max(0, tight - 0.45) * 0.16, 0.04);
  set(a.scrape.gain, drags * 0.2, 0.07);
  a.tone.frequency.setTargetAtTime(74 + tight * 62, t, 0.04);
  a.over.frequency.setTargetAtTime(149 + tight * 125, t, 0.04);
  a.sand.frequency.setTargetAtTime(260 + drags * 520 + Math.sin(t * 7) * 60, t, 0.08);
}

/** What a load says when it gets a knock: the piano plays a wrong chord, and the hens have an opinion. */
export function complains(id: string, hard: number) {
  const c = channel();
  if (!c || (id !== 'piano' && id !== 'hens')) return;
  const { ctx, out } = c;
  const loud = 0.03 + Math.min(1, hard) * 0.07;
  const voice = (kind: OscillatorType, from: number, to: number, at: number, long: number, gain: number, cut: number) => {
    const t = ctx.currentTime + 0.01 + at;
    const o = ctx.createOscillator();
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    o.type = kind;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + long * 0.6);
    f.type = 'lowpass';
    f.frequency.value = cut;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0005, t + long);
    o.connect(f).connect(g).connect(out);
    o.start(t);
    o.stop(t + long + 0.02);
  };
  if (id === 'piano') {
    const low = Math.floor(Math.random() * 7);
    for (const [i, n] of [0, 3, 6, 13, 18].entries()) {
      const hz = 98 * 2 ** ((low + n) / 12);
      voice('triangle', hz, hz, i * 0.012, 1.5, loud, 1500);
      voice('sine', hz * 2.01, hz * 2.01, i * 0.012, 0.7, loud * 0.4, 3000);
    }
  } else for (let i = 0, t = 0; i < 2 + Math.floor(Math.random() * 3); i++) {
    const last = i > 1;
    voice('sawtooth', 420 + Math.random() * 120, last ? 980 : 330, t, last ? 0.24 : 0.09, loud * 0.5, 1700);
    t += 0.13 + Math.random() * 0.06;
  }
}
