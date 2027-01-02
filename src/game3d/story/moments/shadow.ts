import type { Scene } from '../../flow';
import type { Play } from '../../play';
import { lines, scene, today } from '../words';

export function* littleNight(p: Play): Scene { yield* p.say(scene(p, 'blue')); yield* p.say(lines(p, [])); void today; }
