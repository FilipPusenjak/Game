// A piece of night that runs over the land by day: the shadow of a moon. Every material knows about it through a few numbers,
// so it costs nothing while there is none. Seen from outside it is a dark column, seen from inside there are stars and a bright ring of noon.
import * as THREE from 'three';
import { smooth } from '../rules/noise';
import { AIR } from './air';
import { SHADE } from './shadeWords';
import type { Stage } from './stage';

export { SHADE };
const C = new THREE.Color();
const COLD = new THREE.Color('#0b1030');

export class Shade {
  /** 0 to 1: how deep the camera is inside it */
  inside = 0;
  /** the middle of the shadow, and how high the ground is there */
  at = { x: 0, y: 0, z: 0, r: 52 };
  /** 0: there is none */
  much = 1;
  /** where the sun and the moon stand: towards here, and this high */
  turn = 0;
  high = 0.35;
  /** Called last, when the stage has worked out its sun and its sky. */
  light(s: Stage, time: number) {
    const { at } = this;
    const [sin, cos] = [Math.sin(this.turn), Math.cos(this.turn)];
    const flat = Math.cos(this.high);
    // The sun stands low enough to be seen over the hood of the rover, with the light of noon all the same.
    s.sunDir.set(sin * flat, Math.sin(this.high), cos * flat);
    s.sun.position.copy(s.sun.target.position).addScaledVector(s.sunDir, 300);
    AIR.set([s.sunDir.x, s.sunDir.y, s.sunDir.z], 0);
    AIR.set([s.sunDir.x, s.sunDir.y, s.sunDir.z], 24);
    AIR.set([sin, cos], 36);
    const lean = [sin * LEAN, cos * LEAN];
    const eye = s.camera.position;
    const off = Math.hypot(eye.x - at.x - lean[0] * (eye.y - at.y), eye.z - at.z - lean[1] * (eye.y - at.y));
    this.inside = this.much * (1 - smooth(at.r - 9, at.r + 1, off));
    C.copy(COLD);
    SHADE.set([at.x, at.z, at.r, this.much, lean[0], lean[1], at.y, this.inside, C.r, C.g, C.b, time]);
    s.lamps = Math.max(s.lamps, this.inside);
    AIR[23] = Math.max(AIR[23], this.inside * 0.8);
  }
  off() { SHADE.fill(0); this.inside = 0; }
}
/** So many metres does the column lean towards the sun for each metre of height. */
const LEAN = 0.3;
