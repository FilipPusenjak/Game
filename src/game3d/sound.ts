// Sounds that last: the ship's engine, the rover's motor, the wind, the breath of the ground, a rope, a leak.
// And speak(), for everybody who says something.
import { breathes, ding, hush } from './music';
import { CLEAR, world, type World } from './tones/out';
import { babble } from './tones/voices';

/** What one hears all the time. Everything goes from 0 to 1, and what is not said is 0. */
export interface Hum {
  /** the engine of a ship */
  fire?: number;
  /** the motor of the rover: is it on, how fast it turns, and how heavy its load is */
  motor?: number;
  turns?: number;
  load?: number;
  wind?: number;
  /** the ground breathes out. Below 0 it breathes in. */
  breath?: number;
  /** how tight the rope is */
  rope?: number;
  /** small stones fall on the roofs */
  stones?: number;
  /** air goes out through a hole. "side" is where: -1 left, 1 right */
  leak?: number;
  side?: number;
  /** one wears a helmet and hears the world from far away, and oneself */
  helmet?: number;
  /** how fast one breathes in there */
  tired?: number;
  /** many people talk at the table */
  people?: number;
  /** a small fire, such as the one under Tom's pot */
  pot?: number;
}

type Filter = BiquadFilterNode;
interface Loop { gain: GainNode; filter: Filter }
interface Loops {
  w: World;
  rumble: Loop; roar: Loop; spit: Loop; flutter: GainNode;
  motor: Loop; shake: GainNode; gears: GainNode; whine: GainNode; tones: OscillatorNode[]; growl: OscillatorNode; wheels: Loop;
  air: Loop; grains: Loop; howl: Loop; storm: Loop;
  ground: Loop; sigh: Loop; chest: GainNode; lungs: OscillatorNode[];
  rope: Loop; strings: OscillatorNode;
  leak: Loop; whistle: Loop; where: StereoPannerNode;
  mouth: Loop; pot: Loop;
}
let loops: Loops | null = null;

function build(w: World): Loops {
  if (loops?.w === w) return loops;
  const { ctx } = w;
  const gain = (to: AudioNode | AudioParam, value = 0) => { const g = ctx.createGain(); g.gain.value = value; if (to instanceof AudioParam) g.connect(to); else g.connect(to); return g; };
  const tone = (kind: OscillatorType, hz: number, to: AudioNode) => { const o = ctx.createOscillator(); o.type = kind; o.frequency.value = hz; o.connect(to); o.start(); return o; };
  // One tape of hiss is enough for everybody, if each one listens to another place of it.
  const tapes = [0, 0.43, 0.91, 1.37].map(at => { const s = ctx.createBufferSource(); s.buffer = w.hiss; s.loop = true; s.playbackRate.value = 0.9 + at * 0.13; s.start(0, at); return s; });
  const hiss = (tape: number, kind: BiquadFilterType, hz: number, q: number, to: AudioNode = w.dry): Loop => {
    const filter = ctx.createBiquadFilter();
    filter.type = kind;
    filter.frequency.value = hz;
    filter.Q.value = q;
    const g = gain(to);
    tapes[tape].connect(filter).connect(g);
    return { gain: g, filter };
  };

  const roar = hiss(0, 'lowpass', 220, 0.6);
  // Fire flutters. Without that it would sound like rain.
  const flutter = gain(roar.gain.gain);
  tone('sawtooth', 27, flutter);
  const rumble = hiss(1, 'lowpass', 75, 1.1);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 300;
  filter.Q.value = 1.3;
  const body = gain(w.dry);
  filter.connect(body);
  const gears = gain(filter, 0.5);
  const whine = gain(w.dry);
  const tones = [tone('sawtooth', 42, filter), tone('triangle', 84, filter), tone('square', 21, gears), tone('sine', 420, whine)];
  const shake = gain(body.gain);
  const growl = tone('sine', 9, shake);

  const where = ctx.createStereoPanner();
  // A hole is heard with a helmet on, too. Whoever looks for one in the dark has only their ears.
  where.connect(w.near);
  const ropeFilter = ctx.createBiquadFilter();
  ropeFilter.type = 'bandpass';
  ropeFilter.frequency.value = 640;
  ropeFilter.Q.value = 5;
  const rope = gain(w.dry);
  ropeFilter.connect(rope);

  const chest = gain(w.dry);
  loops = {
    w, roar, rumble, flutter, shake, spit: hiss(2, 'bandpass', 2300, 0.5),
    motor: { gain: body, filter }, gears, whine, tones, growl, wheels: hiss(3, 'bandpass', 700, 0.7),
    air: hiss(1, 'bandpass', 380, 0.8), grains: hiss(2, 'highpass', 3200, 0.4), howl: hiss(0, 'bandpass', 620, 13), storm: hiss(3, 'lowpass', 95, 0.9),
    ground: hiss(3, 'lowpass', 160, 0.7), sigh: hiss(0, 'bandpass', 480, 1.1), chest, lungs: [tone('sine', 41, chest), tone('sine', 82.6, gain(chest, 0.25))],
    rope: { gain: rope, filter: ropeFilter }, strings: tone('sawtooth', 24, ropeFilter),
    leak: hiss(2, 'highpass', 2700, 0.5, where), whistle: hiss(1, 'bandpass', 2150, 16, where), where,
    // One's own breath is inside the helmet, so it does not go through the glass.
    mouth: hiss(0, 'bandpass', 900, 1.1, w.near), pot: hiss(2, 'bandpass', 480, 0.6),
  };
  return loops;
}

let heard = 0;
let calls = 0;
let gusts = 0;
let lung = 0;
/** Called for every picture. */
export function hum(h: Hum) {
  const { fire = 0, motor = 0, turns = 0, load = 0, wind = 0, breath = 0, rope = 0, stones = 0, leak = 0, side = 0, helmet = 0, tired = 0, people = 0, pot = 0 } = h;
  breathes(breath);
  const w = world();
  if (!w) return;
  const t = w.ctx.currentTime;
  // Thirty times a second is enough for an ear.
  const dt = t - heard;
  if (loops?.w === w && dt >= 0 && dt < 0.03) return;
  heard = t;
  if (!loops && fire + motor + wind + Math.abs(breath) + rope + stones + leak + helmet + people + pot === 0) return;
  const l = build(w);
  const to = (p: AudioParam, value: number, slow = 0.08) => p.setTargetAtTime(value, t, slow);

  // A ship: a rumble in the stomach, a roar above it, and something that spits.
  to(l.rumble.gain.gain, fire ? 0.5 + fire * 0.9 : 0, 0.09);
  to(l.rumble.filter.frequency, 60 + fire * 45);
  to(l.roar.gain.gain, fire * 0.46, 0.06);
  to(l.roar.filter.frequency, 150 + fire * 620);
  to(l.spit.gain.gain, fire * fire * 0.06);
  to(l.flutter.gain, fire * 0.09);
  if (fire > 0.35 && ++calls % 20 === 0) hush(0.72, 0.9);

  // The rover. With something heavy on the rope it turns more slowly and growls.
  const pull = Math.min(1, load);
  const hz = (41 + turns * 88) * (1 - pull * 0.2);
  const even = Math.sin(t * 2.3) * 0.6 + Math.sin(t * 5.9) * 0.4;
  to(l.motor.gain.gain, motor * (0.044 + pull * 0.022), 0.07);
  to(l.motor.filter.frequency, 190 + turns * 560 + motor * 130 + pull * 180, 0.07);
  to(l.tones[0].frequency, hz + even * 0.5, 0.07);
  to(l.tones[1].frequency, hz * 2.012, 0.07);
  to(l.tones[2].frequency, hz * 0.5, 0.07);
  to(l.tones[3].frequency, hz * 7.1, 0.09);
  to(l.whine.gain, motor * turns * 0.0075);
  to(l.gears.gain, 0.22 + pull * 0.5);
  to(l.growl.frequency, 7 + turns * 13 - pull * 3);
  to(l.shake.gain, motor * (0.006 + pull * 0.022));
  to(l.wheels.gain.gain, motor * turns * (0.07 + pull * 0.07), 0.12);
  to(l.wheels.filter.frequency, 480 + turns * 520);

  // Wind is never even: it comes in long gusts, and when it is strong it carries sand and begins to sing.
  gusts += Math.min(0.1, dt) * (0.35 + wind);
  const gust = 0.72 + 0.28 * Math.sin(gusts * 2.1 + Math.sin(gusts * 0.83) * 2.2);
  const strong = Math.max(0, wind - 0.3) / 0.7;
  to(l.air.gain.gain, wind * 0.36 * gust, 0.3);
  to(l.air.filter.frequency, 250 + wind * 380 + gust * 130, 0.35);
  to(l.grains.gain.gain, strong * 0.05 * gust, 0.2);
  to(l.howl.gain.gain, strong * strong * 0.42 * gust, 0.35);
  to(l.howl.filter.frequency, 380 + gust * 360 + strong * 160, 0.4);
  to(l.storm.gain.gain, strong * 0.85, 0.5);

  // The ground. Out is lower and longer than in.
  const out = Math.max(0, breath);
  const into = Math.max(0, -breath);
  to(l.ground.gain.gain, out * 0.4 + into * 0.18, 0.16);
  to(l.ground.filter.frequency, 110 + out * 190 + into * 90, 0.2);
  to(l.sigh.gain.gain, out * 0.16 + into * 0.1, 0.16);
  to(l.sigh.filter.frequency, 300 + out * 260 + into * 420, 0.25);
  to(l.chest.gain, out * 0.17 + into * 0.08, 0.2);
  to(l.lungs[0].frequency, 38 + out * 9 + into * 5, 0.3);

  const creak = Math.max(0, rope - 0.15) / 0.85;
  to(l.rope.gain.gain, creak * creak * (0.16 + 0.12 * Math.sin(t * 7.3) * Math.sin(t * 2.9)), 0.05);
  to(l.strings.frequency, 17 + creak * 19 + Math.sin(t * 3.7) * 5, 0.06);
  to(l.rope.filter.frequency, 520 + creak * 420, 0.1);

  to(l.leak.gain.gain, leak * 0.1, 0.05);
  to(l.whistle.gain.gain, leak * 0.26, 0.05);
  to(l.whistle.filter.frequency, 1950 + leak * 320 + Math.sin(t * 9) * 40, 0.05);
  to(l.where.pan, side * 0.85, 0.08);

  to(l.w.glass.frequency, helmet > 0 ? CLEAR * (1 - helmet) ** 3 + 950 : CLEAR, 0.15);
  lung += Math.min(0.1, dt) * (1.75 + tired * 2.6);
  const phase = lung % (2 * Math.PI);
  const inhale = phase < 2.5;
  const puff = inhale ? Math.sin((phase / 2.5) * Math.PI) * 0.7 : Math.max(0, Math.sin(((phase - 3) / 2.9) * Math.PI));
  to(l.mouth.gain.gain, helmet * puff * (0.03 + tired * 0.05), 0.07);
  to(l.mouth.filter.frequency, inhale ? 1500 : 820, 0.12);

  to(l.pot.gain.gain, pot * 0.035, 0.2);
  // Things that happen now and then, more often when there is more of them.
  const often = (much: number, perSecond: number) => Math.random() < much * perSecond * Math.min(0.1, dt);
  if (stones > 0 && often(stones, 16)) ding('stone', { loud: 0.35 + Math.random() * 0.65, side: Math.random() * 2 - 1, far: Math.random() * 0.7 });
  if (pot > 0 && often(pot, 5)) ding('spit', { loud: 0.3 + Math.random() * 0.5 });
  if (people > 0 && often(people, 7)) mutter(w, t, people);
}

const TABLE = ['tom', 'ben', 'salma', 'ilse', 'olga', 'sten', 'maja', 'femi', 'walter', 'irma', 'noor', 'paco', 'yara', 'bo'];
const WORDS = ['and then', 'more soup', 'oh really', 'no no', 'a little', 'who was it', 'yes', 'on the roof', 'tomorrow', 'mm', 'the other one'];
/** Somebody at the far end of the table says something. */
function mutter(w: World, t: number, much: number) {
  const pan = w.ctx.createStereoPanner();
  pan.pan.value = Math.random() * 1.4 - 0.7;
  const far = w.ctx.createBiquadFilter();
  far.type = 'lowpass';
  far.frequency.value = 1700;
  pan.connect(far).connect(w.dry);
  const any = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];
  babble({ ...w, dry: pan }, t + 0.03, any(TABLE), any(WORDS), 0.24 + 0.12 * much);
  setTimeout(() => far.disconnect(), 3000);
}

/** A short babble that sounds like this person, as long as the sentence. */
export function speak(who: string, text: string) {
  const w = world();
  if (!w) return;
  const long = babble(w, w.ctx.currentTime + 0.03, who, text);
  if (long > 0) hush(0.62, long + 0.15);
}
