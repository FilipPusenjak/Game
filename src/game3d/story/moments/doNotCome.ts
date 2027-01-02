import type { Scene } from '../../flow';
import type { Play } from '../../play';
import { lines, scene, today } from '../words';

export function* doNotCome(p: Play): Scene { yield* p.say(lines(p, today(p).go)); yield* p.say(scene(p, 'rings')); yield* p.say(scene(p, 'silence')); }
