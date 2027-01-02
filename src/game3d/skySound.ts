// The sounds of two things that come out of the sky: stones that ring like glasses, and a wind that walks about and hums.
import { channel } from '../ui/sound/player';

/** Five notes that always sound well together, whatever comes after what. */
const SCALE = [0, 2, 4, 7, 9];
/** One stone after the other climbs up a little tune. "big" rings with three voices. */
export function chime(step: number, big = false) {
  const c = channel();
  if (!c) return;
  const { ctx, out } = c;
  const t = ctx.currentTime + 0.005;
  const k = step % 15;
  const hz = 392 * 2 ** ((SCALE[k % 5] + 12 * Math.floor(k / 5)) / 12);
  const voice = (f: number, at: number, loud: number, long: number) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = f;
    g.gain.setValueAtTime(0, t + at);
    g.gain.linearRampToValueAtTime(loud, t + at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0004, t + at + long);
    o.connect(g).connect(out);
    o.start(t + at);
    o.stop(t + at + long + 0.05);
  };
  voice(hz, 0, 0.16, 1.1);
  voice(hz * 2.76, 0, 0.035, 0.5);
  if (!big) return;
  voice(hz * 1.5, 0.07, 0.13, 1.4);
  voice(hz * 2, 0.14, 0.13, 1.9);
}

interface Wind { ctx: AudioContext; low: BiquadFilterNode; high: BiquadFilterNode; a: GainNode; b: GainNode }
let wind: Wind | null = null;
/** The wind inside something that turns. Called in every moment; whoever stops calling hears it fade. near: 0 to 1, wild: 0 to 1. */
export function moan(near: number, wild: number) {
  const c = channel();
  if (!c) return;
  if (wind?.ctx !== c.ctx) {
    const { ctx } = c;
    const filter = (hz: number, q: number) => { const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = hz; f.Q.value = q; return f; };
    const gain = () => { const g = ctx.createGain(); g.gain.value = 0; g.connect(c.out); return g; };
    const n = ctx.createBufferSource();
    n.buffer = c.hiss;
    n.loop = true;
    n.start();
    const [low, high, a, b] = [filter(180, 5), filter(620, 9), gain(), gain()];
    n.connect(low).connect(a);
    n.connect(high).connect(b);
    wind = { ctx, low, high, a, b };
  }
  const t = c.ctx.currentTime;
  const set = (p: AudioParam, to: number) => { p.cancelScheduledValues(t); p.setTargetAtTime(to, t, 0.08); p.setTargetAtTime(0, t + 0.3, 0.2); };
  const turns = Math.sin(t * 2.1) * 0.5 + Math.sin(t * 3.7) * 0.3;
  set(wind.a.gain, near * near * 1.1);
  set(wind.b.gain, near * near * (0.16 + wild * 0.5) * (0.7 + 0.3 * turns));
  wind.low.frequency.setTargetAtTime(150 + 60 * turns + wild * 90, t, 0.1);
  wind.high.frequency.setTargetAtTime(520 + 190 * turns + wild * 420, t, 0.1);
}
