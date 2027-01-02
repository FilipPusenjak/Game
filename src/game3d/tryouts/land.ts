// The open country: a slow flight over everything, a picture of each place as somebody sees it who has just arrived, and a free drive.
import type { Scene } from '../flow';
import { Driving } from '../modes/driving';
import { Film } from '../modes/mode';
import type { Play } from '../play';
import { newRover } from '../rules/drive';
import { PLACES } from '../rules/land';
import { makeStatue } from '../scene/places';
import { makeCrystal } from '../scene/models';
import { V } from '../world';
import { afternoon } from './first';

/** Where the camera stands, what it looks at, where the rover has stopped and which way it points, and the hour. */
interface View { eye: [number, number, number]; aim: [number, number, number]; rover?: [number, number, number]; who?: [number, number, number]; hour?: number; wide?: number }
const VIEWS: Record<string, View> = {
  landIron: { eye: [-188, 7, -200], aim: [-252, 2, -254], rover: [-206, -214, -2.4], who: [-212, -208, 3.9], hour: 15 },
  landIce: { eye: [14, 5, -372], aim: [50, 15, -446], rover: [30, -396, 2.9], who: [38, -398, 3.1], hour: 14 },
  landMirror: { eye: [-116, 5, 276], aim: [-170, 0, 352], rover: [-124, 292, -0.6], who: [-131, 289, -0.6], hour: 15.5 },
  landAunt: { eye: [322, 3.4, 237], aim: [331, 2, 251], who: [326, 246, 0.9], hour: 15.5 },
  landBench: { eye: [131, 5, 119], aim: [-20, -8, 40], who: [118, 108, -2.3], hour: 17.1 },
  landCamp: { eye: [350, 7, -146], aim: [378, 2, -163], hour: 11 },
  landArch: { eye: [205, 6, 128], aim: [244, 8, 174], rover: [216, 143, 0.72], hour: 15 },
  landTables: { eye: [64, 9, 236], aim: [136, 14, 352], rover: [73, 262, 0.6], hour: 15.5 },
  landDunes: { eye: [-226, 8, -40], aim: [-330, 0, 30], rover: [-246, -18, -1], hour: 16.4 },
  landRiver: { eye: [-80, 9, -352], aim: [-200, -2, -340], rover: [-112, -338, -1.5], hour: 15 },
  landPresent: { eye: [-402, 4, 46], aim: [-420, 3, 60], who: [-414, 52, -0.9], hour: 16 },
  landAbove: { eye: [30, 560, 620], aim: [0, 0, 40], hour: 15 },
};

function* look(p: Play, v: View): Scene {
  const w = p.world;
  afternoon(p, v.hour ?? 15);
  w.places.starFell(true);
  const on = ([x, y, z]: [number, number, number]) => w.ground(x, z, y);
  if (v.rover) { w.r = newRover(...v.rover, w.land); w.rover.visible = true; }
  if (v.who) { const s = w.person('rosa'); s.put(...v.who); s.free = false; }
  if (v === VIEWS.landPresent) {
    const s = makeStatue();
    s.position.copy(w.ground(PLACES.present.x, PLACES.present.z, 5.1));
    s.rotation.set(2.9, 0.5, 0.18);
    w.scene.add(s);
  }
  if (v === VIEWS.landIron) {
    // Only so that something lies in the middle. The real star belongs to somebody else.
    const s = makeCrystal();
    s.position.copy(w.ground(PLACES.iron.x, PLACES.iron.z));
    w.scene.add(s);
  }
  yield* p.play(new Film(p, shot => { shot.eye = on(v.eye); shot.aim = v === VIEWS.landAbove ? V(...v.aim) : on(v.aim); shot.wide = v.wide ?? 50; shot.model = 0.4; shot.shadows = 95; }));
}

/** Points of the flight: where the eye is, how high over the ground, and what it looks at. */
const FLIGHT: [number, number, number, number, number, number][] = [
  [-60, 26, 70, 0, 4, 0], [-96, 22, -60, -200, 6, -200], [-196, 20, -190, -262, 4, -262], [-250, 26, -318, -60, 8, -380], [-40, 16, -350, 50, 18, -446], [60, 30, -330, 200, 10, -250], [210, 46, -180, 372, 0, -158],
  [330, 50, -60, 330, 20, 60], [180, 14, 110, 250, 8, 180], [262, 10, 194, 330, 4, 250], [300, 30, 300, 180, 16, 350], [60, 26, 230, 110, 14, 400], [-40, 22, 270, -170, 0, 360], [-240, 9, 330, -330, 10, 180], [-300, 24, 130, -360, 2, 20], [-240, 22, -30, -100, 4, 20], [-120, 30, 60, 0, 4, 0],
];

export const tryouts: Record<string, (p: Play) => Scene> = {
  ...Object.fromEntries(Object.entries(VIEWS).map(([name, v]) => [name, (p: Play) => look(p, v)])),
  *land(p) {
    afternoon(p, 15.5);
    const w = p.world;
    w.places.starFell(true);
    yield* p.play(new Film(p, (shot, t) => {
      const k = (t / 5.5) % FLIGHT.length;
      const i = Math.floor(k);
      const f = k - i;
      const at = (n: number) => FLIGHT[(i + n + FLIGHT.length) % FLIGHT.length];
      const soft = (a: number) => 0.5 * (2 * at(0)[a] + (at(1)[a] - at(-1)[a]) * f + (2 * at(-1)[a] - 5 * at(0)[a] + 4 * at(1)[a] - at(2)[a]) * f * f + (3 * at(0)[a] - at(-1)[a] - 3 * at(1)[a] + at(2)[a]) * f ** 3);
      shot.eye = w.ground(soft(0), soft(2), soft(1));
      shot.aim = w.ground(soft(3), soft(5), soft(4));
      shot.speed = 2;
      shot.wide = 52;
      shot.model = 0.3;
      shot.shadows = 120;
    }));
  },
  /** Drive about, with everything open. */
  *landDrive(p) {
    afternoon(p, 15);
    const w = p.world;
    w.places.starFell(true);
    w.r = newRover(76, -14, -2.6, w.land);
    yield* p.play(new Driving(p, { goal: 'Drive wherever you like', free: true }));
  },
};
