import { lightsOn } from '../supper';
import type { Scene } from '../../flow';
import type { Play } from '../../play';
import { lines, scene, today } from '../words';

export function* longDark(p: Play): Scene { yield* p.say(lines(p, today(p).morning)); yield* p.say(scene(p, 'name')); p.game = { ...p.game!, child: 'Pepper' }; yield* lightsOn(p); }
