// A stand-in until the real music comes: only the three sounds that the pilot's boots make.
import { channel } from '../ui/sound/player';

export function tune(_name: string | null) {}
export function layers(_n: number) {}

const BOOTS: Record<string, { hz: number; to: number; long: number; loud: number; hiss: number }> = {
  step: { hz: 120, to: 70, long: 0.05, loud: 0.05, hiss: 0.05 },
  jump: { hz: 150, to: 330, long: 0.16, loud: 0.05, hiss: 0.07 },
  thump: { hz: 105, to: 42, long: 0.17, loud: 0.26, hiss: 0.12 },
};
export function ding(name: string) {
  const c = channel();
  const b = BOOTS[name];
  if (!c || !b) return;
  const t = c.ctx.currentTime;
  const k = 0.85 + Math.random() * 0.3;
  const o = c.ctx.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(b.hz * k, t);
  o.frequency.exponentialRampToValueAtTime(b.to * k, t + b.long);
  const g = c.ctx.createGain();
  g.gain.setValueAtTime(b.loud, t);
  g.gain.exponentialRampToValueAtTime(0.0008, t + b.long * 1.4);
  o.connect(g).connect(c.out);
  o.start(t);
  o.stop(t + b.long * 1.5);
  // Sand under the sole.
  const n = c.ctx.createBufferSource();
  n.buffer = c.hiss;
  const f = c.ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 1500 * k;
  f.Q.value = 0.7;
  const h = c.ctx.createGain();
  h.gain.setValueAtTime(0.0008, t);
  h.gain.linearRampToValueAtTime(b.hiss, t + 0.012);
  h.gain.exponentialRampToValueAtTime(0.0008, t + 0.06 + b.long);
  n.connect(f).connect(h).connect(c.out);
  n.start(t, Math.random() * 0.5);
  n.stop(t + 0.1 + b.long);
}
