// The little night and the devil's broom, without the day around them: "#try=night", "#try=devil".
// "#try=devilBare": a town that has hardly grown, and "#try=devilBig": one that is already very big.
import type { Scene } from '../flow';
import type { Play } from '../play';
import { setUp } from '../story/home';
import { devil } from '../story/moments/devil';
import { littleNight } from '../story/moments/shadow';
import { stay } from '../story/main';
import { lines, today } from '../story/words';
import { gameOn } from './chapter';

const alone = (day: number, what: (p: Play) => Scene, town = day) => function* (p: Play): Scene {
  p.keeps = false;
  p.game = { ...gameOn(town), day };
  yield* p.dark(9);
  setUp(p);
  p.world.hour(9.6);
  p.light();
  yield* what(p);
  yield* p.say(lines(p, today(p).after));
  yield* stay(p);
};
export const tryouts = { night: alone(3, littleNight), devil: alone(7, devil), devilBare: alone(7, devil, 1), devilBig: alone(7, devil, 14) };
