// Everything one sees on the day of the dust devil: brown fields, Nadia's lines, and the devil that goes over them.
import { allClean, moveDevil, newHunt, yardOf, type Event, type Hunt, type Line, type Yard } from '../rules/devil';
import { clamp, mix, smooth } from '../rules/noise';
import { CELL } from '../rules/land';
import type { Stands } from '../rules/town';
import { moan } from '../skySound';
import { V, type World } from '../world';
import { DustDevil, Washing } from './dustDevil';
import type { Pool } from './glow';
import { Lights } from './lights';

const BLUE = '#3f9dff';
const GLINTS = 16;
/** So dusty are the fields in the morning. */
const BROWN = 1;

/** The fields of a town, brown with dust. */
const brown = (w: World, town: Stands[]) => { for (const s of town) if (s.id === 'solarField') w.town.dusty(s.n, BROWN); };
/** The morning of that day: brown fields, and far behind the ship somebody dances already. */
export function dustyMorning(w: World, town: Stands[]) {
  brown(w, town);
  const at = (time: number) => ({ x: -182 + Math.sin(time * 0.17) * 12, z: 52 + Math.sin(time * 0.11) * 22 });
  const view = new DustDevil(w, at(w.time));
  view.much = 1;
  const stop = w.also((dt, time) => {
    Object.assign(view, at(time));
    view.lean.set(Math.sin(time * 0.4) * 12, 0, Math.cos(time * 0.31) * 12);
    view.move(dt, time);
  });
  const remove = () => { stop(); view.remove(); w.tidy.delete(remove); };
  w.tidy.add(remove);
}
/** In the evening the washing hangs there again, without what has flown away. It stays until the next morning. */
export function hangOut(w: World, lines: Line[], missing: number) {
  const washing = new Washing(w, lines);
  washing.miss(missing);
  const stop = w.also((dt, time) => { washing.move(dt, time, null, w.r); });
  const remove = () => { stop(); washing.remove(); w.tidy.delete(remove); };
  w.tidy.add(remove);
}

export class Broom {
  yard: Yard;
  hunt: Hunt;
  view: DustDevil;
  washing: Washing;
  /** false: it dances, and nobody tells it what to do */
  runs = false;
  onEvent: (e: Event) => void = () => {};
  private lights: Lights;
  private flash: number[];
  private pools: Pool[];
  private stop: () => void;
  private gone = false;
  private crumbs = 0;
  constructor(private w: World, town: Stands[], seed: number) {
    this.yard = yardOf(town, w.land, seed);
    this.hunt = newHunt(this.yard);
    const { fields, lines } = this.yard;
    for (const f of fields) if (f.spare) w.town.add({ id: 'solarField', n: f.n, i: f.x / CELL, j: f.z / CELL }, null);
    w.stands = [...town, ...fields.filter(f => f.spare).map(f => ({ id: 'solarField', n: f.n, i: f.x / CELL, j: f.z / CELL }))];
    fields.forEach(f => w.town.dusty(f.n, BROWN));
    this.view = new DustDevil(w, this.yard.home);
    this.washing = new Washing(w, lines);
    this.lights = new Lights(fields.length * GLINTS, 4);
    this.flash = fields.map(() => 9);
    this.pools = fields.map(f => w.glow.add({ x: f.x, z: f.z, r: 13, color: BLUE, power: 0, always: true }));
    w.scene.add(this.lights.mesh);
    this.stop = w.also((dt, time) => this.move(dt, time));
    w.tidy.add(this.remove);
  }
  private move(dt: number, time: number) {
    const { w, view, yard } = this;
    const was = this.hunt;
    if (this.runs) {
      const o = moveDevil(this.hunt, w.r, yard, w.land, dt);
      this.hunt = o.h;
      for (const e of o.events) {
        if (e.what === 'dresses') this.washing.take(e.i);
        if (e.what === 'falls') this.washing.fall(e);
        if (e.what === 'back') this.washing.pick(e);
        if (e.what === 'clean') this.flash[e.i] = 0;
        this.onEvent(e);
      }
    } else {
      const d = this.hunt.devil;
      d.x = yard.home.x + Math.sin(time * 0.6) * 8;
      d.z = yard.home.z + Math.cos(time * 0.47) * 8;
      d.vx = d.vz = 0;
    }
    const h = this.hunt;
    const d = h.devil;
    view.x = d.x;
    view.z = d.z;
    const busy = d.does === 'sweeps' || d.does === 'dresses' || d.does === 'lifts';
    const mood = d.does === 'bored' ? 0.1 : d.does === 'lifts' ? 2 : busy ? 1.8 : d.rests > 0 ? 0.5 : 1;
    view.mood += (mood - view.mood) * Math.min(1, dt * 2.4);
    view.tall += ((d.does === 'leaves' || !this.runs ? 90 : 62) - view.tall) * Math.min(1, dt * 0.9);
    view.much += ((d.does === 'leaves' ? 1 - smooth(5, 11, d.t) : 1) - view.much) * Math.min(1, dt * 1.6);
    // It leans towards what it is curious about: a field, or the rover.
    const at = d.does === 'sweeps' ? yard.fields[d.on] : d.does === 'dresses' ? yard.lines[d.on] : d.does === 'follows' ? w.r : d;
    const l = Math.hypot(at.x - d.x, at.z - d.z) || 1;
    const bow = d.does === 'leaves' ? 46 * smooth(0.2, 0.9, d.t) * (1 - smooth(1.3, 2, d.t)) : 13;
    const to = d.does === 'leaves' ? V(w.r.x - d.x, 0, w.r.z - d.z).normalize() : V((at.x - d.x) / l, 0, (at.z - d.z) / l);
    view.lean.lerp(to.multiplyScalar(bow), Math.min(1, dt * 2.5));
    view.move(dt, time);
    this.washing.move(dt, time, view, w.r);

    yard.fields.forEach((f, i) => {
      if (h.clean[i] !== was.clean[i]) {
        w.town.dusty(f.n, BROWN * (1 - h.clean[i]));
        // Its dust goes up in the column.
        for (let n = dt * 130; n > Math.random(); n--) {
          const [x, z] = [f.x + (Math.random() - 0.5) * 11, f.z + (Math.random() - 0.5) * 11];
          w.dust.puff({ at: V(x, w.land.at(x, z) + 2.5, z), speed: V((d.x - x) * 1.1 - (d.z - z) * 0.9, 4 + Math.random() * 6, (d.z - z) * 1.1 + (d.x - x) * 0.9), spread: 1, size: 1.6, grows: 3.5, life: 1.2, a: 0.34, color: '#a86f4a', drag: 0.8 });
        }
      }
      const t = (this.flash[i] += dt);
      // One panel after the other turns blue.
      for (let k = 0; k < GLINTS; k++) {
        const [a, b] = [k % 4, Math.floor(k / 4)];
        const s = t - (a + b * 0.8) * 0.09;
        const on = s < 0 ? 0 : Math.exp(-s * 2.6) * 1.5 + (h.clean[i] >= 1 ? 0.4 * smooth(0.5, 2, t) * (0.72 + 0.28 * Math.sin(time * 1.7 + k * 2.1 + i)) : 0);
        const [x, z] = [f.x + (a - 1.5) * 3, f.z + (b - 1.5) * 3];
        this.lights.set(i * GLINTS + k, x, w.land.at(f.x, f.z) + 2.7, z, s < 0.25 ? '#dff1ff' : BLUE, on, mix(7, 5.2, clamp(s * 1.5)));
      }
      // What is clean keeps a little of that blue light, so that one sees from far away what is done.
      this.pools[i].power = h.clean[i] >= 1 ? 0.7 + 2.2 * Math.exp(-t * 1.5) : 0;
    });
    this.lights.show(w.stage);

    // Warm sand steams a little on the tracks that it has still to smell.
    if (this.runs && d.does === 'follows') for (this.crumbs += dt * 16; this.crumbs > 1; this.crumbs--) {
      const q = h.trail[h.trail.length - 1 - Math.floor(Math.random() * Math.min(h.trail.length, 26))];
      if (q) w.dust.puff({ at: V(q.x, w.land.at(q.x, q.z) + 0.2, q.z), speed: V(0, 1.6, 0), spread: 1, size: 0.5, grows: 1.4, life: 1, a: 0.5, color: '#ffe0b4' });
    }
    const near = clamp(1 - (w.stage.camera.position.distanceTo(V(d.x, view.middle(0.2).y, d.z)) - 20) / 170);
    if (view.much > 0.05) moan(near * view.much, clamp(view.mood / 2));
    // Close to it everything trembles.
    const close = Math.hypot(d.x - w.r.x, d.z - w.r.z);
    if (this.runs && close < 24 && d.does !== 'leaves') w.shake = Math.max(w.shake, 0.1 * smooth(24, 9, close));
  }
  /** The brown field that is nearest to the rover. */
  get next() {
    const { r } = this.w;
    const d = this.hunt.devil;
    return this.yard.fields.filter((_, i) => this.hunt.clean[i] < 1 && !(d.does === 'sweeps' && d.on === i)).sort((a, b) => Math.hypot(a.x - r.x, a.z - r.z) - Math.hypot(b.x - r.x, b.z - r.z))[0] ?? null;
  }
  get done() { return allClean(this.hunt); }
  remove = () => {
    if (this.gone) return;
    this.gone = true;
    this.stop();
    this.view.remove();
    this.washing.remove();
    this.lights.remove();
    this.pools.forEach(q => this.w.glow.drop(q));
    this.w.tidy.delete(this.remove);
  };
}
