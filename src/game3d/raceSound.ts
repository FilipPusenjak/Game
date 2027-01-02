// What one hears of a race on salt: tyres that hiss and sing, sparks that get higher until they are ripe, and the roar of a push.
import { channel } from '../ui/sound/player';

interface Parts { ctx: AudioContext; salt: GainNode; cut: BiquadFilterNode; sing: GainNode; tone: OscillatorNode; over: OscillatorNode; fire: GainNode; fireCut: BiquadFilterNode }
let s: Parts | null = null;

function build(): Parts | null {
  const c = channel();
  if (!c) return null;
  if (s?.ctx === c.ctx) return s;
  const { ctx } = c;
  const quiet = () => { const g = ctx.createGain(); g.gain.value = 0; g.connect(c.out); return g; };
  const filter = (kind: BiquadFilterType, hz: number, q: number) => { const f = ctx.createBiquadFilter(); f.type = kind; f.frequency.value = hz; f.Q.value = q; return f; };
  const hiss = ctx.createBufferSource();
  hiss.buffer = c.hiss;
  hiss.loop = true;
  hiss.start();
  const salt = quiet();
  const cut = filter('bandpass', 1400, 0.9);
  hiss.connect(cut).connect(salt);
  const sing = quiet();
  const soft = filter('lowpass', 2400, 0.6);
  const tone = ctx.createOscillator();
  tone.type = 'triangle';
  const over = ctx.createOscillator();
  over.type = 'sine';
  for (const o of [tone, over]) { o.frequency.value = 300; o.connect(soft); o.start(); }
  soft.connect(sing);
  const fire = quiet();
  const fireCut = filter('lowpass', 500, 2);
  hiss.connect(fireCut).connect(fire);
  s = { ctx, salt, cut, sing, tone, over, fire, fireCut };
  return s;
}

/** Called in every moment of the race, each number from 0 to 1: how much it slides, how ripe the sparks are, and whether it is being pushed. */
export function screech(slides: number, ripe: number, push = 0) {
  if (!s && slides + ripe + push === 0) return;
  const a = build();
  if (!a) return;
  const t = a.ctx.currentTime;
  const set = (p: AudioParam, to: number, over: number) => {
    p.cancelScheduledValues(t);
    p.setTargetAtTime(to, t, over);
    p.setTargetAtTime(0, t + 0.3, 0.08);
  };
  set(a.salt.gain, slides * 0.17, 0.05);
  a.cut.frequency.setTargetAtTime(1000 + slides * 1500, t, 0.06);
  set(a.sing.gain, ripe > 0 ? 0.012 + ripe * 0.022 : 0, 0.05);
  const hz = 330 * 2 ** (ripe * 1.25) * (ripe >= 1 ? 1 + 0.012 * Math.sin(t * 44) : 1);
  a.tone.frequency.setTargetAtTime(hz, t, 0.03);
  a.over.frequency.setTargetAtTime(hz * 1.5, t, 0.03);
  set(a.fire.gain, push * 0.22, 0.06);
  a.fireCut.frequency.setTargetAtTime(push ? 900 : 300, t, push ? 0.05 : 0.5);
}
