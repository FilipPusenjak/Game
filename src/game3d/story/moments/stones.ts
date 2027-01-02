import type { Scene } from '../../flow';
import type { Play } from '../../play';
import { lines, scene, today } from '../words';

export function* nightOfStones(p: Play): Scene { yield* p.say(lines(p, today(p).morning)); yield* p.say(scene(p, 'none')); }
