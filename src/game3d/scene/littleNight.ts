// Everything one sees of the little night: the shadow, the stones that wake up in it, and the birds of light.
import type { Land } from '../rules/land';
import { AWAKE, curveOf, inNight, moveDark, newDark, shines, stonesOn, TAKES, type Curve, type Dark, type Stone } from '../rules/shadow';
import type { World } from '../world';
import { Shade } from './shade';
import { Birds, Wakeful } from './wakeful';

export class LittleNight {
  curve: Curve;
  stones: Stone[];
  /** all that one could find */
  all: number;
  found = 0;
  taken: boolean[];
  dark: Dark = newDark();
  shade = new Shade();
  birds: Birds;
  /** how dark it is where the rover is */
  here = 0;
  /** what happens when a stone is taken */
  onTake: (stone: Stone, row: number) => void = () => {};
  /** false while somebody else moves the shadow */
  runs = true;
  private wakeful: Wakeful;
  private row = { n: 0, since: 9 };
  private stop: () => void;
  private gone = false;

  constructor(private w: World, seed: number) {
    const land: Land = w.land;
    this.curve = curveOf(seed, land);
    this.stones = stonesOn(land, this.curve, seed);
    this.all = this.stones.reduce((n, q) => n + q.worth, 0);
    this.taken = this.stones.map(() => false);
    this.wakeful = new Wakeful(w, this.stones);
    this.birds = new Birds(w);
    this.shade.turn = this.curve.at(40).turn;
    w.dims = this.dims;
    this.stop = w.also((dt, time) => this.move(dt, time));
    w.tidy.add(this.remove);
  }
  private dims = (s: World['stage']) => this.shade.light(s, this.w.time);

  private move(dt: number, time: number) {
    const { w, curve, shade } = this;
    if (this.runs) this.dark = moveDark(this.dark, curve, w.r, dt);
    const d = this.dark;
    const at = curve.at(d.s);
    // The moon hangs where the night is going to, so that one can see the next bend in the sky.
    const ahead = curve.at(Math.min(curve.long, Math.max(40, d.s + 62))).turn + 0.1;
    shade.turn += Math.atan2(Math.sin(ahead - shade.turn), Math.cos(ahead - shade.turn)) * Math.min(1, dt * 0.9);
    Object.assign(shade.at, { x: at.x, z: at.z });
    shade.at.y += (w.land.at(at.x, at.z) - shade.at.y) * Math.min(1, dt * 2);
    this.here = inNight(curve, d, w.r.x, w.r.z);
    this.row.since += dt;
    this.stones.forEach((q, i) => {
      if (this.taken[i] || Math.abs(q.x - w.r.x) > TAKES || Math.abs(q.z - w.r.z) > TAKES || Math.hypot(q.x - w.r.x, q.z - w.r.z) > TAKES) return;
      if (shines(q, d, inNight(curve, d, q.x, q.z)) < AWAKE) return;
      this.take(i);
    });
    this.wakeful.move(dt, time, i => (this.taken[i] ? 1 : shines(this.stones[i], d, inNight(curve, d, this.stones[i].x, this.stones[i].z))));
    const r = w.r;
    this.birds.move(dt, time, { x: r.x, y: r.y, z: r.z, vx: Math.sin(r.turn) * r.speed, vz: Math.cos(r.turn) * r.speed }, this.here);
  }
  private take(i: number) {
    const q = this.stones[i];
    const { w } = this;
    this.taken[i] = true;
    this.found += q.worth;
    this.wakeful.take(i);
    // Stones that are taken quickly one after the other climb up a little tune.
    this.row = { n: this.row.since < 2.6 ? this.row.n + 1 : 0, since: 0 };
    const y = w.land.at(q.x, q.z) + 1;
    for (let k = 0; k < q.worth; k++) this.birds.add(q.x, y + k * 0.5, q.z, q.worth > 1);
    this.onTake(q, this.row.n);
  }
  remove = () => {
    if (this.gone) return;
    this.gone = true;
    this.stop();
    this.wakeful.remove();
    this.birds.remove();
    this.shade.off();
    if (this.w.dims === this.dims) this.w.dims = null;
    this.w.tidy.delete(this.remove);
  };
}
