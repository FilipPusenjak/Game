// Sounds that last: the ship's engine, the rover's motor, the wind, and the little voices when somebody speaks.
import { channel } from '../ui/sound/player';

interface Loop { gain: GainNode; filter: BiquadFilterNode; tones: OscillatorNode[] }
let loops: { ctx: AudioContext; fire: Loop; motor: Loop; wind: Loop } | null = null;

function build() {
  const c = channel();
  if (!c) return null;
  if (loops?.ctx === c.ctx) return loops;
  const make = (from: AudioNode[], kind: BiquadFilterType, at: number, q: number, tones: OscillatorNode[] = []): Loop => {
    const filter = c.ctx.createBiquadFilter();
    filter.type = kind;
    filter.frequency.value = at;
    filter.Q.value = q;
    const gain = c.ctx.createGain();
    gain.gain.value = 0;
    from.forEach(f => f.connect(filter));
    filter.connect(gain).connect(c.out);
    return { gain, filter, tones };
  };
  const hiss = () => {
    const s = c.ctx.createBufferSource();
    s.buffer = c.hiss;
    s.loop = true;
    s.start();
    return s;
  };
  const tone = (kind: OscillatorType, hz: number) => {
    const o = c.ctx.createOscillator();
    o.type = kind;
    o.frequency.value = hz;
    o.start();
    return o;
  };
  const low = tone('sawtooth', 42);
  const high = tone('triangle', 84);
  loops = { ctx: c.ctx, fire: make([hiss()], 'lowpass', 220, 0.6), motor: make([low, high], 'lowpass', 300, 1.5, [low, high]), wind: make([hiss()], 'bandpass', 380, 0.9) };
  return loops;
}

/** Called for every picture. Each number goes from 0 to 1. */
export function hum({ fire = 0, motor = 0, turns = 0, wind = 0 }: { fire?: number; motor?: number; turns?: number; wind?: number }) {
  const l = fire + motor + wind > 0 || loops ? build() : null;
  if (!l) return;
  const t = l.ctx.currentTime;
  l.fire.gain.gain.setTargetAtTime(fire * 0.5, t, 0.06);
  l.fire.filter.frequency.setTargetAtTime(130 + fire * 520, t, 0.08);
  l.motor.gain.gain.setTargetAtTime(motor * 0.07, t, 0.07);
  l.motor.filter.frequency.setTargetAtTime(180 + turns * 620, t, 0.07);
  l.motor.tones[0].frequency.setTargetAtTime(40 + turns * 92, t, 0.06);
  l.motor.tones[1].frequency.setTargetAtTime(81 + turns * 187, t, 0.06);
  l.wind.gain.gain.setTargetAtTime(wind * 0.42, t, 0.3);
  l.wind.filter.frequency.setTargetAtTime(260 + wind * 420 + Math.sin(t * 1.3) * 90, t, 0.3);
}

const VOICES: Record<string, { hz: number; kind: OscillatorType }> = {
  rosa: { hz: 300, kind: 'triangle' }, uma: { hz: 345, kind: 'triangle' }, ben: { hz: 172, kind: 'triangle' }, ada: { hz: 320, kind: 'triangle' }, tom: { hz: 155, kind: 'triangle' },
  noor: { hz: 370, kind: 'triangle' }, jun: { hz: 235, kind: 'triangle' }, olga: { hz: 275, kind: 'triangle' }, biscuit: { hz: 620, kind: 'square' }, percival: { hz: 250, kind: 'square' }, vane: { hz: 395, kind: 'sawtooth' },
};
/** A short babble that sounds like this person, as long as the sentence. */
export function speak(who: string, text: string) {
  const c = channel();
  const v = VOICES[who];
  if (!c || !v) return;
  const t0 = c.ctx.currentTime + 0.03;
  const words = Math.min(16, Math.ceil(text.length / 5.5));
  for (let i = 0; i < words; i++) {
    const t = t0 + i * 0.083;
    const letter = text.charCodeAt((i * 5) % text.length);
    const o = c.ctx.createOscillator();
    o.type = v.kind;
    const hz = v.hz * (0.9 + (letter % 9) * 0.032) * (text.endsWith('?') && i > words - 4 ? 1.22 : 1);
    o.frequency.setValueAtTime(hz, t);
    o.frequency.linearRampToValueAtTime(hz * 0.93, t + 0.07);
    const f = c.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = v.hz * 4.2;
    const g = c.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v.kind === 'triangle' ? 0.085 : 0.03, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.078);
    o.connect(f).connect(g).connect(c.out);
    o.start(t);
    o.stop(t + 0.09);
  }
}
