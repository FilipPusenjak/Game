// The small tools that short sounds are made of: a tone, a hiss, and a gate that opens and closes.
import { RATE } from './samples';

/** Where a sound goes: "dry" is heard as it is, "hall" gives it an echo. */
export interface Room { ctx: BaseAudioContext; dry: AudioNode; hall: AudioNode; hiss: AudioBuffer }

export interface Shape { loud: number; long: number; /** seconds until it is at its loudest */ rise?: number; /** how much goes into the hall */ echo?: number; /** the part of the time that it stays at its loudest */ stay?: number }
export function gate(r: Room, t: number, { loud, long, rise = 0.004, echo = 0, stay = 0 }: Shape): GainNode {
  const g = r.ctx.createGain();
  // A new gate stands open. If it is not shut at once, the first tiny moment of the sound slips through, as a loud click.
  g.gain.value = 0;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(loud, t + rise);
  if (stay > 0) g.gain.setValueAtTime(loud, t + rise + (long - rise) * stay);
  g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(long, rise + 0.02));
  g.connect(r.dry);
  if (echo > 0) {
    const e = r.ctx.createGain();
    e.gain.value = echo;
    g.connect(e).connect(r.hall);
  }
  return g;
}
/** From one height to another, in hertz. */
export function tone(r: Room, t: number, hz: number, shape: Shape & { to?: number; bend?: number; kind?: OscillatorType }) {
  const o = r.ctx.createOscillator();
  o.type = shape.kind ?? 'sine';
  o.frequency.setValueAtTime(hz, t);
  if (shape.to) o.frequency.exponentialRampToValueAtTime(shape.to, t + (shape.bend ?? shape.long));
  o.connect(gate(r, t, shape));
  o.start(t);
  o.stop(t + shape.long + 0.05);
}
/** Hiss through a filter that moves: sand, steam, cloth, wind. */
export function hiss(r: Room, t: number, shape: Shape & { from: number; to?: number; bend?: number; sharp?: number; kind?: BiquadFilterType }) {
  const n = r.ctx.createBufferSource();
  const f = r.ctx.createBiquadFilter();
  n.buffer = r.hiss;
  n.loop = true;
  f.type = shape.kind ?? 'bandpass';
  f.Q.value = shape.sharp ?? 0.7;
  f.frequency.setValueAtTime(shape.from, t);
  if (shape.to) f.frequency.exponentialRampToValueAtTime(shape.to, t + (shape.bend ?? shape.long));
  n.connect(f).connect(gate(r, t, shape));
  n.start(t, Math.random() * 1.8);
  n.stop(t + shape.long + 0.05);
}
/** Something that lies on a shelf already. */
export function tape(r: Room, t: number, b: AudioBuffer, { loud, echo = 0, rate = 1 }: { loud: number; echo?: number; rate?: number }) {
  const s = r.ctx.createBufferSource();
  s.buffer = b;
  s.playbackRate.value = rate;
  const g = r.ctx.createGain();
  g.gain.value = loud;
  s.connect(g).connect(r.dry);
  if (echo) {
    const e = r.ctx.createGain();
    e.gain.value = echo;
    g.connect(e).connect(r.hall);
  }
  s.start(t);
  s.stop(t + b.length / RATE / rate + 0.05);
}
