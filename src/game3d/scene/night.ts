// What one sees when a ship comes by night: the ring of lamps, the windows of the town, the light below the ship, and sand in the wind.
import * as THREE from 'three';
import { RIVER } from '../rules/landings';
import { CELL, PAD } from '../rules/land';
import { heightOver } from '../rules/flight';
import { clamp, mix, smooth } from '../rules/noise';
import type { World } from '../world';
import { Lights } from './lights';
import { Beam } from './parcel';
import { ElectricRing } from './ring';
import type { Stage } from './stage';
import { Threads } from './veil';
import { Props } from './props';

const GLOWS: Record<string, [string, number, number]> = { home: ['#ffb060', 5, 1.1], greenhouse: ['#ff8ad0', 5.5, 0.8], radioMast: ['#ff5a3a', 3, 1] };

/** The lights of a town as one sees them from far away: a few warm spots, and warm ground around them. */
export class TownLights {
  private lights: Lights;
  private warm = new THREE.PointLight('#ff9a50', 0, 150, 1.1);
  private stop: () => void;
  on = 1;
  constructor(private w: World, glow = 26) {
    this.lights = new Lights(78, 3.5);
    this.lights.mesh.renderOrder = 2;
    this.warm.position.set(6, w.land.at(6, 20) + 24, 20);
    w.scene.add(this.lights.mesh, this.warm);
    this.stop = w.also((_dt, time) => {
      const k = this.on * w.stage.lamps;
      this.w.stands.slice(0, 78).forEach((s, i) => {
        const [x, z] = [s.i * CELL, s.j * CELL];
        const [color, high, bright] = GLOWS[s.id] ?? ['#ffc07a', 3.6, 0.55];
        const mast = s.id === 'radioMast';
        this.lights.set(i, x + (mast ? 2 : 0), w.land.at(x, z) + (mast ? 18.7 : high), z + (mast ? 1.6 : 0), color, k * bright * (mast ? (Math.sin(time * 2.6) > 0.2 ? 1.6 : 0.1) : 1), mast ? 6 : 9);
      });
      for (let i = this.w.stands.length; i < 78; i++) this.lights.set(i, 0, 0, 0, '#000', 0);
      this.warm.intensity = k * glow;
      this.lights.show(w.stage);
    });
  }
  remove() { this.stop(); this.lights.remove(); this.warm.removeFromParent(); }
}

/** Everything that belongs to a landing by night. It stays until "remove", also after the ship is down. */
export class Night {
  ring: ElectricRing;
  town: TownLights;
  /** how dark it is, 0 to 1 */
  deep = 1;
  private beam = new Beam();
  private sand: Threads;
  private ship = new Lights(4, 3);
  private stop: () => void;
  /** So that it is taken away too when somebody goes back to the first page in the middle of the flight. */
  private own: Props;
  private lies = { at: new THREE.Vector3(), down: false, there: false };
  private wind = 0;
  /** "river": wind comes out of the canyon */
  constructor(private w: World, private river = false) {
    this.ring = new ElectricRing(w, PAD);
    this.town = new TownLights(w);
    this.sand = new Threads(w.land, PAD, 300, '#ffe6cf');
    w.scene.add(this.beam.group, this.sand.mesh, this.ship.mesh);
    this.beam.group.visible = false;
    w.dims = this.dims;
    this.stop = w.also((dt, time) => {
      this.move(dt);
      const f = w.f;
      const on = w.ship.visible;
      // Red on one side and green on the other, as on every ship since there are ships, and a white one that blinks.
      const a = w.shipTurn;
      for (const [i, c] of (['#ff3a2a', '#3aff8a'] as const).entries()) {
        const s = i ? 1 : -1;
        this.ship.set(i, f.x + Math.cos(a) * s * 3.1, f.y + 11.6, f.z - Math.sin(a) * s * 3.1, c, on ? 1.1 : 0, 2.2);
      }
      this.ship.set(2, f.x + f.leanX * 19, f.y + 19.6, f.z + f.leanZ * 19, '#ffffff', on && (time * 0.8) % 1 < 0.1 ? 1.6 : 0, 3.2);
      const l = this.lies;
      this.ship.set(3, l.at.x, l.at.y + (l.down ? 3.4 : 4), l.at.z, l.down ? '#ffb040' : '#ffcf90', l.there ? (l.down ? ((time * 1.1) % 1 < 0.5 ? 2 : 0.25) : 0.7) : 0, l.down ? 6 : 7);
      this.ship.show(w.stage);
    });
    this.own = new Props(w);
    this.own.back(() => this.away());
  }
  /** Something that was thrown out, and whether it stands on the ground. */
  parcel(at: THREE.Vector3, down: boolean) { this.lies = { at: at.clone(), down, there: true }; }
  /** Darker than an ordinary night, so that lights are all there is. */
  private dims = (s: Stage) => {
    s.sun.intensity *= mix(1, 0.2, this.deep);
    s.fill.intensity *= mix(1, 0.34, this.deep);
    // Far hills are black against the sky.
    (s.scene.fog as THREE.FogExp2).color.multiplyScalar(mix(1, 0.45, this.deep));
  };
  private move(dt: number) {
    const w = this.w;
    const f = w.f;
    const flies = f.how === 'flying' && w.ship.visible;
    const high = heightOver(f, w.land);
    // Eyes get used to the dark when there is time for it.
    this.deep = clamp(this.deep + dt * (flies ? 1 : -0.14), 0.25, 1);
    const l = Math.hypot(f.vx, f.vz) || 1;
    // The light looks a little ahead, where one is going to be.
    const on = Math.min(high * 0.32, 34) * clamp(l / 14);
    const [x, z] = [f.x + (f.vx / l) * on, f.z + (f.vz / l) * on];
    this.beam.set(new THREE.Vector3(f.x, f.y + 2, f.z), new THREE.Vector3(x, w.land.at(x, z), z), flies ? 15 * mix(0.55, 1, smooth(10, 50, high)) : 0);
    // The wind from the canyon lies between the hills and the ring, and one sees it before one is in it.
    const mid = (RIVER.from + RIVER.to) / 2;
    const way = Math.hypot(f.x - PAD.x, f.z - PAD.z) || 1;
    const to = this.river && flies ? smooth(300, 180, way) * 0.55 : 0;
    this.wind += (to - this.wind) * Math.min(1, dt * 1.2);
    this.sand.move(dt, w.time, { at: new THREE.Vector3(PAD.x + ((f.x - PAD.x) / way) * mid, 0, PAD.z + ((f.z - PAD.z) / way) * mid), half: new THREE.Vector3(130, 9, 130), wind: new THREE.Vector3(RIVER.x, 0, RIVER.z).multiplyScalar(44), much: this.wind }, 0.4);
  }
  remove() { this.own.remove(); }
  private away() {
    this.stop();
    if (this.w.dims === this.dims) this.w.dims = null;
    this.ring.remove();
    this.town.remove();
    this.sand.remove();
    this.ship.remove();
    this.beam.group.removeFromParent();
  }
}
