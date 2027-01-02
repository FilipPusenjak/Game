// The band: it plays written notes on calculated instruments. Each player has a place on the stage, a loudness, and a
// share of the echo. Nothing here knows which tune it is.
import { hallFor } from '../../ui/sound/effects';
import { luck } from '../rules/noise';
import { barOf, plan, type Note, type TuneName, type Who } from './score';
import { hertz, holds, make, nearest, RATE } from './samples';

interface Chair { /** -1 left, 1 right */ side: number; loud: number; echo: number; /** seconds until it is there, and until it is gone */ rise?: number; fade: number; /** how much it trembles */ shiver?: number; /** it slides up into the note */ slide?: number; /** twenty people do not stand in one place */ many?: boolean; /** two reeds beside each other */ twin?: number }
const CHAIRS: Record<Who, Chair> = {
  piano: { side: -0.12, loud: 0.5, echo: 0.3, fade: 0.28 },
  marimba: { side: 0.34, loud: 0.38, echo: 0.34, fade: 0.2 },
  glass: { side: 0.2, loud: 0.33, echo: 0.75, fade: 0.9 },
  pluck: { side: -0.38, loud: 0.34, echo: 0.3, fade: 0.14 },
  bass: { side: 0, loud: 0.44, echo: 0.08, fade: 0.1 },
  choir: { side: 0, loud: 0.3, echo: 0.6, rise: 0.9, fade: 0.55, many: true },
  strings: { side: -0.1, loud: 0.56, echo: 0.5, rise: 0.32, fade: 0.28, many: true },
  melodica: { side: 0.16, loud: 0.5, echo: 0.42, rise: 0.06, fade: 0.07, shiver: 0.0035 },
  whistle: { side: 0.28, loud: 0.22, echo: 0.6, rise: 0.05, fade: 0.06, shiver: 0.0085, slide: 0.03 },
  singer: { side: 0.06, loud: 0.5, echo: 0.55, rise: 0.12, fade: 0.14, shiver: 0.006, slide: 0.02 },
  brass: { side: 0.3, loud: 0.34, echo: 0.36, rise: 0.045, fade: 0.06, shiver: 0.003 },
  fiddle: { side: -0.3, loud: 0.34, echo: 0.4, rise: 0.05, fade: 0.06, shiver: 0.006, slide: 0.012 },
  accordion: { side: 0.34, loud: 0.3, echo: 0.3, rise: 0.04, fade: 0.05, twin: 0.006 },
  drum: { side: 0.06, loud: 0.42, echo: 0.2, fade: 0.1 },
  boom: { side: 0, loud: 0.5, echo: 0.24, fade: 0.2 },
  shaker: { side: 0.44, loud: 0.24, echo: 0.1, fade: 0.05 },
  block: { side: -0.44, loud: 0.26, echo: 0.24, fade: 0.05 },
};
/** In the town's own songs everybody comes in one after the other, and leaves in the same order. The piano stays. */
export const COMES: Partial<Record<Who, number>> = { bass: 0.1, pluck: 0.22, marimba: 0.36, strings: 0.5, glass: 0.62, shaker: 0.7, choir: 0.78, melodica: 0.9, singer: 0.9 };
export const SHARED: TuneName[] = ['town', 'night', 'dark'];
/** Measured: with these numbers all tunes are about equally loud, and the quiet ones stay a little quieter. */
const LOUD: Partial<Record<TuneName, number>> = { title: 1.3, night: 1.15, cave: 1.45, dark: 1.25, drive: 1.12, storm: 0.9, birth: 1.55, quiet: 1.5 };

// ---------- samples ----------

const shelf = new Map<string, AudioBuffer>();
export function buffer(name: string, from: () => Float32Array): AudioBuffer {
  let b = shelf.get(name);
  if (!b) {
    const a = from();
    b = new AudioBuffer({ length: a.length, numberOfChannels: 1, sampleRate: RATE });
    b.getChannelData(0).set(a);
    shelf.set(name, b);
  }
  return b;
}
export const ready = (name: string) => shelf.has(name);
const sampleOf = (who: Who, key: number) => buffer(`${who}${key}`, () => make(who, key));
const needs = new Map<TuneName, [Who, number][]>();
/** All samples that a tune needs and that are not on the shelf yet. */
export function missing(name: TuneName): [Who, number][] {
  let all = needs.get(name);
  if (!all) {
    const found = new Map<string, [Who, number]>();
    for (let n = 0; n < plan(name).length; n++) for (const x of barOf(name, n).notes) {
      const key = nearest(x.who, x.pitch);
      found.set(`${x.who}${key}`, [x.who, key]);
    }
    needs.set(name, (all = [...found.values()]));
  }
  return all.filter(([who, key]) => !shelf.has(`${who}${key}`));
}
export const fetch = ([who, key]: [Who, number]) => void sampleOf(who, key);

// ---------- the stage ----------

/** The way of the music to the loudspeaker: an echo as in a large warm room, and a hand that holds back what is too loud. */
export interface Desk { ctx: BaseAudioContext; dry: GainNode; hall: GainNode; out: GainNode }
export function makeDesk(ctx: BaseAudioContext, to: AudioNode = ctx.destination): Desk {
  const guard = ctx.createDynamicsCompressor();
  guard.threshold.value = -10;
  guard.knee.value = 12;
  guard.ratio.value = 3;
  guard.attack.value = 0.012;
  guard.release.value = 0.3;
  const out = ctx.createGain();
  // The limiter makes everything a little louder by itself, so this takes that away again.
  out.gain.value = 0.72;
  // All these instruments are soft and dark. A little air on top, or it sounds as if somebody sat on them.
  const air = ctx.createBiquadFilter();
  air.type = 'highshelf';
  air.frequency.value = 2100;
  air.gain.value = 5;
  out.connect(air).connect(guard).connect(to);
  const dry = ctx.createGain();
  dry.connect(out);
  const hall = ctx.createGain();
  const room = ctx.createConvolver();
  room.buffer = hallFor(ctx);
  const warm = ctx.createBiquadFilter();
  warm.type = 'lowpass';
  warm.frequency.value = 4600;
  // The echo begins a little later than the note, or it makes everything muddy.
  const late = ctx.createDelay(0.1);
  late.delayTime.value = 0.022;
  const floor = ctx.createBiquadFilter();
  floor.type = 'highpass';
  floor.frequency.value = 130;
  hall.connect(floor).connect(late).connect(room).connect(warm).connect(out);
  return { ctx, dry, hall, out };
}

interface Seat { gain: GainNode; into: AudioNode[]; chair: Chair }
/** Everybody who plays one tune. When the tune is over, all of them go home together. */
export class Band {
  private dry: GainNode;
  private hall: GainNode;
  private seats = new Map<Who, Seat>();
  private r = luck(17);
  private many = 1;
  private leave: () => void;
  private shared: boolean;
  constructor(private desk: Desk, name: TuneName) {
    this.shared = SHARED.includes(name);
    this.dry = desk.ctx.createGain();
    this.hall = desk.ctx.createGain();
    const near = desk.ctx.createGain();
    const far = desk.ctx.createGain();
    near.gain.value = far.gain.value = LOUD[name] ?? 1;
    this.dry.connect(near).connect(desk.dry);
    this.hall.connect(far).connect(desk.hall);
    this.leave = () => { near.disconnect(); far.disconnect(); };
  }
  /** 0 to 1, as it is heard after so many seconds */
  fade(to: number, t: number, slow: number) {
    for (const g of [this.dry, this.hall]) g.gain.setTargetAtTime(to, t, slow);
  }
  end() { this.leave(); }

  private part(who: Who) {
    const from = this.shared ? COMES[who] ?? 0 : 0;
    return from ? Math.min(1, Math.max(0, (this.many - from) / 0.08 + 0.5)) : 1;
  }
  /** How many of them play, 0 to 1. */
  layers(n: number, t: number, slow = 1.4) {
    this.many = n;
    this.seats.forEach((s, who) => s.gain.gain.setTargetAtTime(this.part(who), t, slow));
  }
  private seat(who: Who): Seat {
    let s = this.seats.get(who);
    if (s) return s;
    const { ctx } = this.desk;
    const chair = CHAIRS[who];
    const gain = ctx.createGain();
    gain.gain.value = this.part(who);
    const send = ctx.createGain();
    send.gain.value = chair.echo;
    gain.connect(this.dry);
    gain.connect(send).connect(this.hall);
    const into = (chair.many ? [-0.75, 0.75] : [chair.side]).map(side => {
      const pan = ctx.createStereoPanner();
      pan.pan.value = side;
      pan.connect(gain);
      return pan;
    });
    this.seats.set(who, (s = { gain, into, chair }));
    return s;
  }

  play(x: Note, t: number) {
    // Whoever has gone home does not have to be calculated.
    if (this.part(x.who) === 0) return;
    const { ctx } = this.desk;
    const { into, chair } = this.seat(x.who);
    const key = nearest(x.who, x.pitch);
    const b = sampleOf(x.who, key);
    const rate = 2 ** ((x.pitch - key) / 12);
    const loud = x.loud * chair.loud;
    const end = t + x.long;
    if (!holds(x.who)) {
      const s = ctx.createBufferSource();
      s.buffer = b;
      s.playbackRate.value = x.pitch === 60 && ['drum', 'boom', 'shaker', 'block'].includes(x.who) ? 0.96 + this.r() * 0.08 : rate;
      const g = ctx.createGain();
      g.gain.value = loud;
      g.gain.setValueAtTime(loud, t);
      g.gain.setTargetAtTime(0, end, chair.fade);
      if (x.who === 'piano') {
        // Who plays softly plays darkly.
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.Q.value = 0.3;
        f.frequency.value = 700 + hertz(x.pitch) * 1.8 + 6500 * x.loud * x.loud;
        s.connect(f).connect(g);
      } else s.connect(g);
      g.connect(into[0]);
      s.start(t);
      s.stop(end + chair.fade * 7);
      return;
    }
    const rise = Math.min(chair.rise ?? 0.05, x.long * 0.45);
    const voices = chair.twin ? [1 - chair.twin, 1 + chair.twin] : into.length > 1 ? [1, 1] : [1];
    voices.forEach((off, i) => {
      const s = ctx.createBufferSource();
      s.buffer = b;
      s.loop = true;
      const r = rate * off;
      if (chair.slide) {
        s.playbackRate.setValueAtTime(r * (1 - chair.slide), t);
        s.playbackRate.linearRampToValueAtTime(r, t + 0.08);
      } else s.playbackRate.setValueAtTime(r, t);
      if (chair.shiver && x.long > 0.5) {
        const o = ctx.createOscillator();
        o.frequency.value = 4.9 + this.r() * 0.7;
        const much = ctx.createGain();
        // Still at first, and only then it begins to tremble.
        much.gain.value = 0;
        much.gain.setValueAtTime(0, t + 0.18);
        much.gain.linearRampToValueAtTime(r * chair.shiver, t + 0.7);
        o.connect(much).connect(s.playbackRate);
        o.start(t);
        o.stop(end + chair.fade * 6);
      }
      const g = ctx.createGain();
      const top = loud / Math.sqrt(voices.length);
      // Shut before it begins, or its first moment slips through as a click.
      g.gain.value = 0;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(top, t + rise);
      // A long tone breathes: it is never quite the same from its beginning to its end.
      if (x.long > 1.2) g.gain.linearRampToValueAtTime(top * 0.82, end);
      g.gain.setTargetAtTime(0, end, chair.fade);
      s.connect(g).connect(into[i % into.length]);
      s.start(t, this.r() * b.duration * 0.98);
      s.stop(end + chair.fade * 7);
    });
  }
}

/** Plays a whole tune into a machine without a loudspeaker, so that it can be measured and looked at. */
export function rehearse(desk: Desk, name: TuneName, bars: number, { n = 1, from = 0, only }: { n?: number; from?: number; only?: Who } = {}): number {
  const band = new Band(desk, name);
  band.layers(n, 0, 0.001);
  let t = 0.05;
  for (let i = 0; i < bars; i++) {
    const bar = barOf(name, from + i);
    for (const x of bar.notes) if (!only || x.who === only) band.play(x, t + x.at);
    t += bar.long;
  }
  return t;
}
