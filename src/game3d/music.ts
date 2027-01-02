// The music and the short sounds of Mars. tune() says which music, layers() how many people play the town's song,
// ding() makes one short sound, and pulse() tells where the beat is, for whoever wants to dance to it.
import { SOUNDS, type SoundName } from '../ui/sound/effects';
import { channel, getSettings, onChange, play } from '../ui/sound/player';
import { MOODS } from '../ui/sound/tunes';
import { Band, fetch, makeDesk, missing, type Desk } from './tones/band';
import { GAPS, HUSH, NOISES, prepare, type NoiseName } from './tones/noises';
import { world } from './tones/out';
import { barOf, plan, TUNES, type TuneName } from './tones/score';

export type { TuneName } from './tones/score';
export type { NoiseName } from './tones/noises';

// The loudspeaker of the first game is used here too, and it would play the music of the first game.
// Its notes are taken away, so that a forgotten setMood() does no harm.
for (const m of Object.values(MOODS)) Object.assign(m, { beat: 60, busy: 0, heart: undefined, chords: [[-400, []]] });

/** 0 to 10 in the settings, as a loudness. The usual 6 is exactly 1. */
const level = () => { const s = getSettings(); return s.on ? (s.music / 6) ** 1.6 : 0; };

let desk: (Desk & { ctx: AudioContext; volume: GainNode; duck: GainNode }) | null = null;
function open() {
  const c = channel();
  if (!c) return null;
  if (desk?.ctx !== c.ctx) {
    const volume = c.ctx.createGain();
    const duck = c.ctx.createGain();
    volume.gain.value = level();
    duck.connect(volume).connect(c.ctx.destination);
    desk = { ...makeDesk(c.ctx, duck), ctx: c.ctx, volume, duck };
  }
  return desk;
}
onChange(() => desk?.volume.gain.setTargetAtTime(level(), desk.ctx.currentTime, 0.1));

interface Deck { name: TuneName; band: Band; bar: number; next: number; /** the bars that are written already, for pulse() */ bars: { t: number; long: number }[] }
let deck: Deck | null = null;
let wanted: TuneName | null = null;
let many = 1;
/** the bar with which a tune goes on when it comes back */
const left = new Map<TuneName, number>();
/** Seconds of music that are written ahead. */
const AHEAD = 1.3;
/** After a quiet part comes a real silence, at most this many seconds long. Who hears a song for two hours needs it. */
const SILENCE: Partial<Record<TuneName, [after: string, seconds: number]>> = { title: ['air', 7], town: ['rest', 20], night: ['rest', 9], drive: ['coast', 24], dark: ['rest', 7] };
const HURRY: TuneName[] = ['danger', 'storm', 'race'];

/** Changes the music. The old one fades out while the new one begins. Null is silence. */
export function tune(name: TuneName | null) {
  if (name === wanted) return;
  wanted = name;
  compose();
}
/** Which music was asked for last. */
export const playing = () => wanted;
/**
 * How many people play the town's songs (town, night and dark), from 0 to 1. With 0 there is one piano.
 * Then come: bass, harp, marimba, strings, glass, shaker, choir, melodica.
 */
export function layers(n: number) {
  many = Math.min(1, Math.max(0, n));
  if (deck && desk) deck.band.layers(many, desk.ctx.currentTime);
}
/** Which bar it begins with: songs of the town go on with the next part, so an evening is not like the one before. */
function begins(name: TuneName): number {
  const from = left.get(name) ?? 0;
  if (TUNES[name].opens) return 0;
  const all = plan(name);
  for (let i = 0; i < all.length; i++) { const n = (from + i) % all.length; if (all[n].bar === 0 && all[n].section !== 'rest') return n; }
  return 0;
}

// The breath of the ground, if somebody tells hum() about it. One bar of the music in the cave is one breath.
const breaths = { was: 0, last: -99, every: 11 };
export function breathes(strong: number) {
  if (!desk) return;
  const t = desk.ctx.currentTime;
  if (strong > 0.12 && breaths.was <= 0.12 && t - breaths.last > 4) {
    if (t - breaths.last < 16) breaths.every = t - breaths.last;
    breaths.last = t;
  }
  breaths.was = strong;
}

function compose() {
  const d = open();
  if (!d) return;
  const now = d.ctx.currentTime;
  if (deck && deck.name !== wanted) {
    const old = deck;
    const slow = wanted && HURRY.includes(wanted) ? 0.3 : 0.9;
    left.set(old.name, old.bar);
    old.band.fade(0, now, slow);
    setTimeout(() => old.band.end(), slow * 7000);
    deck = null;
  }
  if (!wanted) return;
  if (!deck) {
    // The instruments are made before the music begins, a few at a time, so that no picture has to wait for them.
    const need = missing(wanted);
    if (need.length) { need.slice(0, 2).forEach(fetch); setTimeout(compose, 20); return; }
    const band = new Band(d, wanted);
    band.layers(many, now, 0.001);
    deck = { name: wanted, band, bar: begins(wanted), next: now + (HURRY.includes(wanted) ? 0.1 : 0.8), bars: [] };
  }
  if (getSettings().music === 0) { deck.next = Math.max(deck.next, now + 0.1); return; }
  // After a pause it goes on from now, and does not hurry to catch up.
  if (deck.next < now) deck.next = now + 0.06;
  // In the cave one has to look further ahead, to begin together with the ground.
  const ahead = deck.name === 'cave' ? 3.5 : AHEAD;
  while (deck.next < now + ahead) {
    const bar = barOf(deck.name, deck.bar);
    if (deck.name === 'cave' && now - breaths.last < 14) {
      // The bar waits for the ground, or begins a little sooner. After the first one they are together.
      const due = breaths.last + Math.ceil((deck.next - breaths.last - 2.5) / breaths.every) * breaths.every;
      deck.next = Math.max(now + 0.05, due);
      if (deck.next >= now + ahead) break;
    }
    for (const x of bar.notes) deck.band.play(x, deck.next + x.at);
    deck.bars = [...deck.bars.slice(-3), { t: deck.next, long: bar.long }];
    deck.next += bar.long;
    deck.bar++;
    const [after, seconds] = SILENCE[deck.name] ?? ['', 0];
    const all = plan(deck.name);
    if (bar.section === after && all[deck.bar % all.length].bar === 0) deck.next += seconds * (0.4 + Math.random() * 0.6);
  }
}
if (typeof window !== 'undefined') {
  setInterval(compose, 250);
  // While the first page is open there is time to make instruments for everything that comes soon.
  const order: TuneName[] = ['title', 'landing', 'town', 'night', 'drive', 'danger', 'storm', 'quiet', 'dark', 'cave', 'home', 'birth', 'race', 'feast'];
  const wait = (f: () => void) => (typeof requestIdleCallback === 'function' ? void requestIdleCallback(f, { timeout: 2000 }) : void setTimeout(f, 120));
  const ahead = () => {
    const name = order.find(n => missing(n).length > 0);
    if (name) fetch(missing(name)[0]);
    else if (!prepare()) return;
    setTimeout(() => wait(ahead), 90);
  };
  if (typeof AudioBuffer === 'function') setTimeout(() => wait(ahead), 1500);
}

/** Where the beat is right now: how far into the bar (0 to 1), how far into the beat, and how long a beat is. Null in silence. */
export function pulse(): { bar: number; beat: number; long: number } | null {
  if (!deck || !desk) return null;
  const now = desk.ctx.currentTime;
  // In the cave a bar may begin before the one before it is over, so the newest one counts.
  const b = [...deck.bars].reverse().find(x => now >= x.t && now < x.t + x.long);
  if (!b) return null;
  const beats = TUNES[deck.name].bar;
  const k = (now - b.t) / b.long;
  return { bar: k, beat: (k * beats) % 1, long: b.long / beats };
}

/** The music makes room for somebody who speaks, or for an engine. "much" is what is left of it. */
export function hush(much: number, seconds: number) {
  if (!desk) return;
  const t = desk.ctx.currentTime;
  desk.duck.gain.cancelScheduledValues(t);
  desk.duck.gain.setTargetAtTime(much, t, 0.16);
  desk.duck.gain.setTargetAtTime(1, t + seconds, 0.7);
}

const before = new Map<string, number>();
/**
 * One short sound. "side" is -1 for left and 1 for right, "far" from 0 to 1 is how far away it is.
 * Names of the first game work too ("triumph", "idea").
 */
export function ding(name: NoiseName | (string & {}), { loud = 1, side = 0, far = 0, after = 0 }: { loud?: number; side?: number; far?: number; after?: number } = {}) {
  const make = NOISES[name as NoiseName] as (typeof NOISES)[NoiseName] | undefined;
  if (!make) { if (name in SOUNDS) play(name as SoundName, { loud, after }); return; }
  const w = world();
  if (!w || getSettings().sounds === 0) return;
  const t = w.ctx.currentTime + 0.01 + after;
  if (t - (before.get(name) ?? -99) < (GAPS[name as NoiseName] ?? 0.1)) return;
  before.set(name, t);
  const dry = w.ctx.createGain();
  const hall = w.ctx.createGain();
  const pan = w.ctx.createStereoPanner();
  pan.pan.value = Math.min(1, Math.max(-1, side)) * 0.85;
  dry.gain.value = loud * (1 - far * 0.75);
  hall.gain.value = loud * (1 - far * 0.35);
  if (far > 0) {
    const air = w.ctx.createBiquadFilter();
    air.type = 'lowpass';
    air.frequency.value = 9000 * (1 - far) ** 2 + 500;
    dry.connect(air).connect(pan);
  } else dry.connect(pan);
  pan.connect(w.dry);
  hall.connect(w.hall);
  make({ ctx: w.ctx, dry, hall, hiss: w.hiss }, t);
  const quiet = HUSH[name as NoiseName];
  if (quiet && loud > 0.3) hush(quiet[0], quiet[1]);
  setTimeout(() => { pan.disconnect(); hall.disconnect(); }, (after + 14) * 1000);
}
