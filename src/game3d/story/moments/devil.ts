import type { Scene } from '../../flow';
import type { Play } from '../../play';
import { lines, scene, today } from '../words';

export function* devil(p: Play): Scene { yield* p.say(scene(p, 'none')); yield* p.say(lines(p, [])); void today; }
