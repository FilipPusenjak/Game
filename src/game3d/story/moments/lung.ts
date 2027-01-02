import type { Scene } from '../../flow';
import type { Play } from '../../play';
import { lines, scene, today } from '../words';

export function* lung(p: Play): Scene { yield* p.say(scene(p, 'hall')); yield* p.say(scene(p, 'table')); }
export function* noBreath(p: Play): Scene { yield* p.say(lines(p, today(p).go)); }
