// The way out: everything that can be heard on Mars goes through here. With a helmet on, the world is far away.
import { hallFor } from '../../ui/sound/effects';
import { channel } from '../../ui/sound/player';
import type { Room } from './tools';

/** The world without a helmet, in hertz. */
export const CLEAR = 15000;
export interface World extends Room { ctx: AudioContext; /** the glass of the helmet */ glass: BiquadFilterNode; /** what is inside of the helmet */ near: AudioNode }
/** Builds it for a loudspeaker, or for a machine that only measures. */
export function makeWorld<C extends BaseAudioContext>(ctx: C, to: AudioNode, noise: AudioBuffer): Room & { ctx: C; glass: BiquadFilterNode; near: AudioNode } {
  const glass = ctx.createBiquadFilter();
  glass.type = 'lowpass';
  glass.frequency.value = CLEAR;
  glass.Q.value = 0.4;
  glass.connect(to);
  const hall = ctx.createConvolver();
  hall.buffer = hallFor(ctx);
  hall.connect(glass);
  return { ctx, dry: glass, hall, hiss: noise, glass, near: to };
}
let now: World | null = null;
/** Null while nothing can be heard. */
export function world(): World | null {
  const c = channel();
  if (!c) return null;
  if (now?.ctx !== c.ctx) now = makeWorld(c.ctx, c.out, c.hiss);
  return now;
}
