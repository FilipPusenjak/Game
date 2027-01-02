// Miss Vane was here. Her flags stand on the way to everything, and there is nothing to collect: one reads them, or not.
import type { Scene } from '../../flow';
import type { Play } from '../../play';
import { choose } from '../../rules/game';
import { FLAGS } from '../../rules/land';
import type { Deed } from '../roam';
import { words } from '../words';
import { rustle } from './sounds';

const told = words.flags as { first: [string, string]; fifth: [string, string]; last: [string, string] };
/** which of them somebody has come by, as a word of letters, so that it is kept with the game */
const KEY = 'told flags';

/** Somebody mentions the first one and the fifth one, and the one that she wrote by hand. */
function pass(p: Play, i: number) {
  const seen = p.game!.choices[KEY] ?? '';
  const letter = String.fromCharCode(97 + i);
  if (seen.includes(letter) || p.talk.busy || p.talk.line) return;
  p.game = choose(p.game!, KEY, seen + letter);
  rustle();
  const line = i === FLAGS.length - 1 ? told.last : seen.length === 0 ? told.first : seen.length === 4 ? told.fifth : null;
  if (line) p.talk.call(line, 5.5);
}
export function flagDeeds(p: Play): Deed[] {
  const w = p.world;
  const walks = w.pilot.visible;
  const at = walks ? w.me : w.r;
  const i = FLAGS.findIndex(f => Math.hypot(f.x - at.x, f.z - at.z) < 15);
  if (i < 0) return [];
  pass(p, i);
  if (!walks) return [];
  const f = FLAGS[i];
  const go = function* (): Scene {
    rustle();
    w.pilot.do('wave', 2.4);
    yield* p.words(f.says, 'Vane Rockets', 3.2);
  };
  return [{ id: `flag:${i}`, x: f.x, z: f.z, r: 3.6, says: words.labels.flag, go }];
}
