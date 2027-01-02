import type { Scene } from '../../flow';
import type { Play } from '../../play';
import { lines, scene, today } from '../words';

export function* digging(p: Play): Scene { yield* p.say(lines(p, today(p).go)); yield* p.say(scene(p, 'green')); }
