// The evening of the last landing: dusk, a sea of blowing dust, and below it the lamps of the people.
import * as THREE from 'three';
import { heightOver } from '../rules/flight';
import { PAD } from '../rules/land';
import { clamp, mix, smooth } from '../rules/noise';
import type { World } from '../world';
import { TownLights } from './night';
import { Props } from './props';
import { LampRing, type Guest } from './ring';
import type { Stage } from './stage';
import { Threads, Veil } from './veil';

/** The gap in the ring looks to the town. */
export const GAP = Math.atan2(-PAD.z, -PAD.x);
/** Where the wind goes to, and how fast. */
const WIND = { x: -6.4, z: 7.2 };

/** Ring, dust and light belong together. They stay after the ship is down, until "remove". */
export class Evening {
  ring: LampRing;
  town: TownLights;
  /** how much dust there is, 0 to 1. When the wind stops it goes to 0 in some seconds. */
  thick = 1;
  /** false lets the dust settle */
  blows = true;
  /** a gust on top of the wind, in metres a second squared, and how near it is */
  gust: { x: number; z: number; much: number } = { x: 0, z: 0, much: 0 };
  private veil: Veil;
  private sand: Threads;
  private hole = 0;
  private glow = 0;
  private fire = new THREE.PointLight('#ffb276', 0, 110, 1);
  private stop: () => void;
  /** So that it is taken away too when somebody goes back to the first page in the middle of the flight. */
  private own: Props;
  constructor(private w: World, people: Guest[]) {
    this.ring = new LampRing(w, people, { x: PAD.x, z: PAD.z, gap: GAP });
    this.town = new TownLights(w);
    this.veil = new Veil(w.land, PAD, { r: this.ring.r, gap: GAP, open: 0.26 });
    this.sand = new Threads(w.land, PAD, 240, '#ffd9b4');
    w.scene.add(this.veil.mesh, this.sand.mesh, this.fire);
    w.dims = this.dims;
    this.stop = w.also((dt, time) => this.move(dt, time));
    this.own = new Props(w);
    this.own.back(() => this.away());
  }
  private move(dt: number, time: number) {
    const w = this.w;
    const f = w.f;
    const flies = f.how === 'flying' && w.ship.visible;
    const high = heightOver(f, w.land);
    this.thick = clamp(this.thick + dt * (this.blows ? 0.5 : -0.16));
    // The engine digs a hole into the dust. It closes slowly.
    const to = flies ? f.burn * smooth(66, 14, high) * 40 : 0;
    this.hole += (to - this.hole) * Math.min(1, dt * (to > this.hole ? 1.6 : 0.35));
    this.glow += ((flies ? f.burn : 0) - this.glow) * Math.min(1, dt * 12);
    this.fire.position.set(f.x, f.y - 1.5, f.z);
    this.fire.intensity = this.glow * 75 * smooth(70, 20, high) * (0.93 + 0.07 * Math.sin(time * 41));
    const g = this.gust;
    const wind = { x: (WIND.x + g.x * 5) * this.thick, z: (WIND.z + g.z * 5) * this.thick };
    this.ring.wind = { x: wind.x, z: wind.z };
    const s = w.stage;
    // Above the dust the sky is clear.
    w.weather = mix(0.4, 0.05, smooth(80, 190, s.camera.position.y)) * this.thick;
    const eye = s.camera.position;
    const up = eye.y - w.land.at(PAD.x, PAD.z);
    // From high above there is only a shimmer, which the dust hides and shows again. Lower down it gets clearer.
    this.ring.seen = mix(1, mix(0.25, 1, smooth(190, 60, up)), this.thick);
    this.ring.mist = smooth(40, 120, up) * this.thick;
    this.veil.fine(s.finery);
    this.veil.move(dt, time, {
      much: this.thick, wind, ship: new THREE.Vector3(f.x, f.y, f.z), burn: this.glow, hole: this.hole, deep: smooth(60, 150, up), lamps: 0.25 + 0.75 * this.ring.seen, lamplit: this.ring.lit, town: 1,
      sky: (s.scene.fog as THREE.FogExp2).color, sun: s.sunDir, sunColor: SUN, light: 0.72,
    });
    this.sand.move(dt, time, { at: new THREE.Vector3(mix(PAD.x, eye.x, 0.35), 0, mix(PAD.z, eye.z, 0.35)), half: new THREE.Vector3(95, 7, 95), wind: new THREE.Vector3(wind.x, 0, wind.z).multiplyScalar(2.4), much: this.thick * (0.22 + 0.5 * g.much), }, 0.9);
  }
  /** The sun is nearly gone, so that lamps are what one sees by. */
  private dims = (s: Stage) => {
    s.sun.intensity *= mix(0.62, 0.5, this.thick);
    s.fill.intensity *= mix(0.55, 0.62, this.thick);
    (s.scene.fog as THREE.FogExp2).color.multiplyScalar(0.8);
  };
  remove() { this.own.remove(); }
  private away() {
    this.stop();
    this.w.weather = 0;
    if (this.w.dims === this.dims) this.w.dims = null;
    this.ring.remove();
    this.town.remove();
    this.veil.remove();
    this.sand.remove();
    this.fire.removeFromParent();
  }
}
const SUN = new THREE.Color('#8fb8ff');
