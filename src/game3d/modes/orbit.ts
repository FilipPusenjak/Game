// A camera that turns round a place, as if one held the model in one's hands.
import { clamp } from '../rules/noise';
import type { Hands } from '../keys';
import { V, type World } from '../world';
import type { Shot } from './mode';

export class Orbit {
  /** how far one may walk away from the middle of the town */
  reach = 95;
  constructor(public yaw: number, public pitch: number, public far: number, public mid: { x: number; z: number }, public up = 1) {}
  drag(dx: number, dy: number) {
    this.yaw -= dx * 0.0052;
    this.pitch = clamp(this.pitch + dy * 0.0042, 0.12, 1.4);
  }
  wheel(dy: number) { this.far = clamp(this.far * (1 + clamp(dy, -120, 120) * 0.0012), 24, 200); }
  /** W A S D move the middle, Q and E turn. */
  move(dt: number, h: Hands) {
    const k = (this.far / 92) * 42 * dt;
    const [s, c] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    this.mid.x = clamp(this.mid.x + (c * h.right - s * h.ahead) * k, -this.reach, this.reach);
    this.mid.z = clamp(this.mid.z + (-s * h.right - c * h.ahead) * k, -this.reach, this.reach);
    if (h.is('KeyQ')) this.yaw -= dt * 1.3;
    if (h.is('KeyE')) this.yaw += dt * 1.3;
  }
  shoot(shot: Shot, w: World) {
    const c = w.ground(this.mid.x, this.mid.z, this.up);
    const flat = Math.cos(this.pitch) * this.far;
    shot.eye = c.clone().add(V(Math.sin(this.yaw) * flat, Math.sin(this.pitch) * this.far, Math.cos(this.yaw) * flat));
    shot.aim = c;
    shot.light = V(this.mid.x, 0, this.mid.z);
  }
}
