import { supper } from '../supper';
import type { Scene } from '../../flow';
import type { Play } from '../../play';
import { lines, scene, today } from '../words';

export function* feast(p: Play): Scene { yield* p.say(scene(p, 'news')); yield* p.say(lines(p, today(p).go)); yield* supper(p); }
