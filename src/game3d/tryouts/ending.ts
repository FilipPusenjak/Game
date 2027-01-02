// The evening on which nobody flies, the three words, and the last five minutes, each part by itself: "#try=ship3".
import type { Scene } from '../flow';
import type { Play } from '../play';
import { done, setUp } from '../story/home';
import { goodNight } from '../story/moments/goodNight';
import { shipThree } from '../story/moments/shipThree';
import { below, naming, whereTo } from '../story/moments/whereTo';
import { radioRoom } from '../story/moments/doNotCome';
import { allIn, lastPage, walkHome } from '../story/moments/allIn';
import { brownOne, ending, goodMorning, landed, landing, nobodyComes, wakes } from '../story/moments/ending';
import { livesHere } from '../story/moments/livesHere';
import { apart } from '../story/moments/apart';
import { gameOn } from './chapter';

/** A day in the town, and then only this part of it. "#try=ship3" */
const only = (day: number, hour: number, what: (p: Play) => Scene, seed = 5) => function* (p: Play): Scene {
  p.keeps = false;
  p.game = gameOn(day, {}, seed);
  yield* p.dark(9);
  setUp(p);
  p.world.hour(hour);
  p.light();
  yield* what(p);
};
export const tryouts = {
  ship3: only(10, 9, shipThree),
  goodnight: only(10, 19, goodNight),
  cockpit: only(10, 20, whereTo),
  below: only(10, 20, below),
  sign: only(10, 20, naming),
  apart: only(10, 9, apart),
  radio: only(12, 15.4, radioRoom),
  morning: only(16, 8.4, function* (p) { yield* goodMorning(p); }),
  hatch: only(16, 17, function* (p) { yield* nobodyComes(p, yield* landed(p)); }),
  wake: only(16, 17, function* (p) { const here = yield* landed(p); p.world.hatchOpens = true; yield* wakes(p, here); }),
  bowl: only(16, 17, function* (p) { const here = yield* landed(p); here.evening!.remove(); p.world.hatchOpens = true; yield* brownOne(p, { ...here, evening: null }); }),
  walkhome: only(16, 18, walkHome),
  count: only(16, 18, allIn),
  lastpage: only(16, 18, lastPage),
  lastship: only(16, 17, function* (p) { yield* landing(p); }),
  live: only(16, 9, function* (p) { done(p); yield* livesHere(p); }),
  ending: only(16, 8.4, ending),
};
