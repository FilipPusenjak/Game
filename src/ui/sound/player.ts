// Plays the music and the sounds. It starts with the first tap, because browsers allow nothing earlier.
// A browser that cannot play sound changes nothing in the game.
import { hallFor, hissFor, playNote, SOUNDS, type Room, type SoundName } from './effects';
import { barLong, barOf, type MoodName } from './tunes';

export interface Settings {
  on: boolean;
  /** 0 to 10 */
  music: number;
  sounds: number;
  /** which launches and landings fill the screen */
  shows: 'big' | 'first' | 'never';
}
/** Kept beside the saved game and not in it, so it stays the same in every game. */
const KEPT = 'missed-window-sound';
const USUAL: Settings = { on: true, music: 6, sounds: 7, shows: 'big' };

function read(): Settings {
  try {
    const kept = JSON.parse(localStorage.getItem(KEPT) ?? '{}') as Partial<Settings>;
    const level = (x: unknown, usual: number) => (typeof x === 'number' && x >= 0 && x <= 10 ? x : usual);
    return {
      on: kept.on !== false,
      music: level(kept.music, USUAL.music),
      sounds: level(kept.sounds, USUAL.sounds),
      shows: kept.shows === 'first' || kept.shows === 'never' ? kept.shows : 'big',
    };
  } catch {
    return { ...USUAL };
  }
}

let settings = read();
const listeners = new Set<() => void>();

interface Machine {
  ctx: AudioContext;
  music: GainNode;
  /** the music sinks a little while a rocket roars */
  duck: GainNode;
  sounds: GainNode;
  room: Room;
  musicHall: GainNode;
}
let machine: Machine | null = null;
let broken = false;

/** 0 to 10 on the screen, as a loudness that ears find even. */
const loudness = (level: number) => (level / 10) ** 1.6;

/** Builds the way from every sound to the loudspeaker. Also used without a loudspeaker, to measure it. */
export function wire(ctx: BaseAudioContext) {
  // The last step holds back whatever would be too loud.
  const guard = ctx.createDynamicsCompressor();
  guard.threshold.value = -14;
  guard.knee.value = 14;
  guard.ratio.value = 6;
  guard.attack.value = 0.004;
  guard.release.value = 0.22;
  guard.connect(ctx.destination);
  const music = ctx.createGain();
  const duck = ctx.createGain();
  const sounds = ctx.createGain();
  music.connect(duck).connect(guard);
  sounds.connect(guard);
  const hall = () => {
    const c = ctx.createConvolver();
    c.buffer = hallFor(ctx);
    return c;
  };
  const near = hall();
  near.connect(sounds);
  const far = hall();
  const musicHall = ctx.createGain();
  musicHall.connect(far).connect(music);
  return { music, duck, sounds, musicHall, room: { ctx, dry: sounds, hall: near, hiss: hissFor(ctx) } satisfies Room };
}

function start(): Machine | null {
  if (machine || broken) return machine;
  try {
    const ctx = new AudioContext({ latencyHint: 'balanced' });
    machine = { ctx, ...wire(ctx) };
    level(0);
    // A browser may stop the sound of a page that nobody looks at. It starts again by itself.
    document.addEventListener('visibilitychange', wake);
    setInterval(compose, 400);
  } catch {
    broken = true;
  }
  return machine;
}

function wake() {
  if (!machine) return;
  const wanted = settings.on && !document.hidden;
  if (wanted && machine.ctx.state !== 'running') void machine.ctx.resume().catch(() => {});
  if (!wanted && machine.ctx.state === 'running') void machine.ctx.suspend().catch(() => {});
}

function level(soon = 0.12) {
  if (!machine) return;
  const now = machine.ctx.currentTime;
  machine.music.gain.setTargetAtTime(settings.on ? loudness(settings.music) * 0.9 : 0, now, soon || 0.001);
  machine.sounds.gain.setTargetAtTime(settings.on ? loudness(settings.sounds) * 1.7 : 0, now, soon || 0.001);
}

/** The first tap or key anywhere starts everything. Every tap on a button makes a small sound. */
function touched(e: Event) {
  if (!settings.on) return;
  if (start()?.ctx.state !== 'running') wake();
  if (e.type !== 'click' || !(e.target instanceof Element)) return;
  const b = e.target.closest('button, summary, select, [role="button"]');
  if (!b || b.hasAttribute('data-quiet')) return;
  const name = b.getAttribute('aria-label') ?? '';
  play(name.startsWith('One more') ? 'more' : name.startsWith('One fewer') ? 'fewer' : 'tap');
}
if (typeof document !== 'undefined') for (const kind of ['click', 'keydown', 'touchend']) document.addEventListener(kind, touched, { capture: true, passive: true });

/** The same sound twice in this many seconds is heard once. */
const GAP: Partial<Record<SoundName, number>> = { launch: 2.2, land: 2.2, coins: 1.2, tap: 0.04, more: 0.03, fewer: 0.03, ding: 1.5 };
const lastTime = new Map<SoundName, number>();
const LOUD: SoundName[] = ['bigLaunch', 'bigLanding', 'bigLoss', 'bigArrival', 'alarm', 'triumph', 'loss', 'hold'];

/** Plays a sound now. Returns a way to stop it, for scenes that the player skips. */
export function play(name: SoundName, { loud = 1, after = 0 }: { loud?: number; after?: number } = {}): () => void {
  const nothing = () => {};
  if (!settings.on || settings.sounds === 0 || !machine || machine.ctx.state !== 'running') return nothing;
  const { ctx, room, sounds, duck } = machine;
  const t = ctx.currentTime + 0.01 + after;
  if (t - (lastTime.get(name) ?? -99) < (GAP[name] ?? 0.15)) return nothing;
  lastTime.set(name, t);
  const dry = ctx.createGain();
  const hall = ctx.createGain();
  for (const g of [dry, hall]) g.gain.value = loud;
  dry.connect(sounds);
  hall.connect(room.hall);
  SOUNDS[name]({ ...room, dry, hall }, t);
  if (LOUD.includes(name)) {
    duck.gain.cancelScheduledValues(t);
    duck.gain.setTargetAtTime(0.35, t, 0.25);
    duck.gain.setTargetAtTime(1, t + (name.startsWith('big') ? 6 : 2.4), 1.2);
  }
  setTimeout(() => { dry.disconnect(); hall.disconnect(); }, (after + 13) * 1000);
  return () => {
    const now = ctx.currentTime;
    for (const g of [dry, hall]) g.gain.setTargetAtTime(0, now, 0.09);
    if (LOUD.includes(name)) {
      duck.gain.cancelScheduledValues(now);
      duck.gain.setTargetAtTime(1, now, 0.6);
    }
  };
}

/** For sounds that go on and change all the time, such as an engine. Null while nothing can be heard. */
export const channel = () => (machine && settings.on && machine.ctx.state === 'running' ? { ctx: machine.ctx, out: machine.sounds, hiss: machine.room.hiss } : null);

// ---------- the music ----------

interface Deck { mood: MoodName; bar: number; next: number; dry: GainNode; hall: GainNode }
let deck: Deck | null = null;
let wanted: MoodName = 'earth';
let wantedSince = 0;
/** where each piece of music was when the player left, so coming back does not start it again */
const left = new Map<MoodName, number>();
/** seconds of music that are written ahead */
const AHEAD = 1.6;

export function setMood(mood: MoodName): void {
  if (mood === wanted) return;
  wanted = mood;
  wantedSince = performance.now();
}

function compose() {
  if (!machine || machine.ctx.state !== 'running') return;
  const { ctx, music, musicHall, room } = machine;
  const now = ctx.currentTime;
  // Whoever only passes through a place does not change the music. An emergency changes it at once.
  if (deck && deck.mood !== wanted && (wanted === 'danger' || deck.mood === 'danger' || performance.now() - wantedSince > 1300)) {
    const old = deck;
    left.set(old.mood, old.bar);
    const slow = wanted === 'danger' ? 0.35 : 1.1;
    for (const g of [old.dry, old.hall]) g.gain.setTargetAtTime(0, now, slow);
    setTimeout(() => { old.dry.disconnect(); old.hall.disconnect(); }, slow * 7000);
    deck = null;
  }
  if (!deck) {
    const dry = ctx.createGain();
    const hall = ctx.createGain();
    for (const g of [dry, hall]) {
      g.gain.setValueAtTime(0, now);
      g.gain.linearRampToValueAtTime(1, now + (wanted === 'danger' ? 0.4 : 2.2));
    }
    dry.connect(music);
    hall.connect(musicHall);
    deck = { mood: wanted, bar: left.get(wanted) ?? 0, next: now + (wanted === 'danger' ? 0.1 : 0.7), dry, hall };
  }
  if (settings.music === 0) {
    deck.next = Math.max(deck.next, now + 0.1);
    return;
  }
  // After a pause the music goes on from now, and does not hurry to catch up.
  if (deck.next < now) deck.next = now + 0.1;
  while (deck.next < now + AHEAD) {
    for (const x of barOf(deck.mood, deck.bar)) playNote({ ...room, dry: deck.dry, hall: deck.hall }, deck.mood, deck.next + x.at, x);
    deck.next += barLong(deck.mood);
    deck.bar += 1;
  }
}

// ---------- what the player set ----------

export const getSettings = (): Settings => settings;
export function change(part: Partial<Settings>): void {
  settings = { ...settings, ...part };
  try {
    localStorage.setItem(KEPT, JSON.stringify(settings));
  } catch {
    // The choice still holds until the page is closed.
  }
  if (settings.on) start();
  level();
  // Let it fade before the machine goes to sleep.
  if (settings.on) wake();
  else setTimeout(wake, 400);
  listeners.forEach(f => f());
}
export function onChange(f: () => void): () => void {
  listeners.add(f);
  return () => listeners.delete(f);
}
