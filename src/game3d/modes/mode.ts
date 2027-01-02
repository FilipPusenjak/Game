// One way of playing: flying a ship, building, driving, walking. Each has its own keys, its own camera and its own card.
import type * as THREE from 'three';
import type { Play } from '../play';
import type { Card, Mark } from '../view';

/** Where the camera would like to be. It glides there, faster with a higher speed. */
export interface Shot {
  eye: THREE.Vector3;
  aim: THREE.Vector3;
  speed: number;
  /** how wide the camera sees, in degrees */
  wide: number;
  /** how much the picture looks like a small model, 0 to 1 */
  model: number;
  /** there are shadows this far around "light", or around "aim" */
  shadows: number;
  light?: THREE.Vector3;
}
/** What one hears all the time, each from 0 to 1. */
export interface Noise { fire?: number; motor?: number; turns?: number; wind?: number }

export abstract class Mode<R = void> {
  /** seconds since it began */
  t = 0;
  /** what came out of it, once it is over */
  answer: R | null = null;
  /** somebody else does it */
  pilot = false;
  /** how fast time passes in the world: 1 is as usual, less is slow motion */
  pace = 1;
  constructor(protected p: Play) {}
  protected get w() { return this.p.world; }
  protected get hands() { return this.p.hands; }
  begin(): void {}
  /** Takes away whatever only this mode needs. */
  end(): void {}
  abstract move(dt: number): Noise;
  abstract shoot(shot: Shot, dt: number): void;
  card(): Card | null { return null; }
  /** One short line at the top of the screen. */
  goal(): string | null { return null; }
  /** Lamps that show where something is to be done. */
  lamps(): Mark[] { return []; }
  /** What the E key would do now. */
  hint(): string | null { return null; }
  press(_code: string): void {}
  click(_x: number, _y: number): void {}
  drag(_dx: number, _dy: number): void {}
  wheel(_dy: number): void {}
  togglePilot() { this.pilot = !this.pilot; }
}

/** Nothing to do but look: a camera for a part of the story. */
export class Film extends Mode {
  constructor(p: Play, private camera: (shot: Shot, t: number, dt: number) => void, private step: (t: number, dt: number) => Noise | void = () => {}) { super(p); }
  move(dt: number) { return this.step(this.t, dt) ?? {}; }
  shoot(shot: Shot, dt: number) { this.camera(shot, this.t, dt); }
}
