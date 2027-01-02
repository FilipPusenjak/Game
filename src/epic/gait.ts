// How a body in a heavy suit moves: standing, walking, running, carrying, kneeling, sitting. Worked out from how far the legs have gone.
import { clamp, mix, smooth } from './noise';
import { stride, type Foot } from './rules/foot';
import type { Pose } from './suit';

export type Does = 'free' | 'holds' | 'kneels' | 'sits' | 'hands' | 'carries' | 'lies' | 'limp' | 'grounds';
/** how high the hips are */
const HIPS = 0.98;
const V3 = (a: number, b: number, c: number): [number, number, number] => [a, b, c];
/** "t" is the time, for breathing. "does" changes what the arms are for. */
export function gait(f: Foot, t: number, does: Does = 'free', k = 1): Pose {
  const v = Math.hypot(f.vx, f.vz);
  const go = smooth(0.15, 1.1, v);
  const run = smooth(2.6, 4.8, v);
  const breath = Math.sin(t * 1.9) * 0.012;
  if (does === 'sits') return { at: V3(f.x, f.y, f.z), turn: f.turn, low: 0.73, lean: [-0.22, 0.04], left: [0.17, 0.62], right: [0.12, 0.44], bones: { spine: V3(0.12, 0, 0), chest: V3(0.1 + breath, 0, 0), head: V3(0.16 + Math.sin(t * 0.4) * 0.06, Math.sin(t * 0.23) * 0.2, 0), shoulderL: V3(-0.62, 0, -0.1), elbowL: V3(-0.9, 0.5, 0), shoulderR: V3(-0.5, 0, 0.12), elbowR: V3(-1.0, -0.5, 0) } };
  // On the back in the sand, or in somebody's arms. These two are not for "stand", because their feet do not look for the ground.
  if (does === 'lies') return { at: V3(f.x, f.y, f.z), turn: f.turn, low: HIPS - 0.2, lean: [-1.48, 0.1], bones: { spine: V3(0.06, 0, 0), chest: V3(0.05 + breath, 0, 0), head: V3(0.1, 0.35 + Math.sin(t * 0.7) * 0.1, 0), thighL: V3(-0.25, 0, 0.14), kneeL: V3(0.5, 0, 0), thighR: V3(0.02, 0, -0.1), kneeR: V3(0.08, 0, 0), shoulderL: V3(-0.5 + Math.sin(t * 2.3) * 0.12, 0, -0.5), elbowL: V3(-0.9, 0.3, 0), shoulderR: V3(0.1, 0, 0.7), elbowR: V3(-0.5, 0, 0) } };
  if (does === 'limp') return { at: V3(f.x + Math.sin(f.turn) * 0.44, f.y + 1.02, f.z + Math.cos(f.turn) * 0.44), turn: f.turn + Math.PI / 2, low: HIPS, lean: [-1.15, 0], bones: { spine: V3(0.3, 0, 0), chest: V3(0.22, 0, 0), head: V3(0.1, 0.5, 0), thighL: V3(-1.05, 0, 0), kneeL: V3(1.25, 0, 0), thighR: V3(-0.9, 0, 0), kneeR: V3(1.35, 0, 0), shoulderL: V3(-0.5, 0, -0.1), elbowL: V3(-1.3, 0.5, 0), shoulderR: V3(-0.3, 0, 0.2), elbowR: V3(-1.1, -0.5, 0) } };
  const long = stride(v);
  // Running on Mars is mostly flying: a foot is on the ground for a fifth of the time.
  const stance = mix(0.58, 0.22, run);
  const reach = Math.min(0.46, long * stance) * go;
  const leg = (off: number): [number, number, number] => {
    const p = (((f.steps / 2 + off) % 1) + 1) % 1;
    if (p < stance) { const q = p / stance; return [0.11, reach * (1 - 2 * q), q > 0.72 ? (q - 0.72) * 0.34 * go : 0]; }
    const q = (p - stance) / (1 - stance);
    return [0.11, reach * (2 * smooth(0, 1, q) - 1), (Math.sin(Math.PI * Math.min(1, q * 1.08)) * mix(0.11, 0.3, run) + (1 - q) * 0.09) * go];
  };
  let [left, right] = [leg(0), leg(0.5)];
  const swing = Math.cos(f.steps * Math.PI) * go;
  const bob = Math.abs(Math.sin(f.steps * Math.PI + 0.5)) * go;
  /** 0 when the foot carries everything, 1 in the middle of the flight */
  const fly = (0.5 - 0.5 * Math.cos(2 * Math.PI * (f.steps - 0.22))) * run;
  // The arms follow the other leg, a little late, from a shoulder that the suit keeps stiff. The elbows stay bent and close to the body.
  const lag = Math.cos(f.steps * Math.PI - 0.35) * go;
  const arm = mix(0.3, 0.44, run);
  const bend = mix(0.3, 1.0, run) * go + 0.22;
  const elbow = (s: number) => -bend - s * mix(0.1, 0.26, run);
  const wide = mix(0.24, 0.3, go);
  const calm = 1 - go;
  let low = 0.028 + 0.03 * go + bob * 0.02 * (1 - run) + (run - fly) * 0.06;
  let lean = mix(0.03, 0.2, run) + 0.05 * go;
  let bones: Pose['bones'] = {
    spine: V3(0.03, lag * 0.05, 0), chest: V3(0.02 + breath, lag * mix(0.08, 0.13, run), 0), head: V3(-0.06 - lean * 0.6, calm * Math.sin(t * 0.31) * 0.12, 0),
    shoulderL: V3(lag * arm + 0.06 * go, -0.08 * run, -wide), elbowL: V3(elbow(-lag), -0.28 * run, 0), shoulderR: V3(-lag * arm + 0.06 * go, 0.08 * run, wide), elbowR: V3(elbow(lag), 0.28 * run, 0),
  };
  if (!f.ground) { const h = clamp(f.vy / 3); left = [0.12, 0.2, 0.12 + h * 0.1]; right = [0.12, -0.16, 0.2]; low = 0.06; bones = { ...bones, shoulderL: V3(-0.5, 0, -0.55), elbowL: V3(-0.7, 0, 0), shoulderR: V3(-0.3, 0, 0.6), elbowR: V3(-0.6, 0, 0) }; }
  if (does === 'holds') { lean += 0.16; low += 0.03; bones = { ...bones, head: V3(-0.22, 0, 0), shoulderL: V3(-0.72 + swing * 0.08, 0, -0.06), elbowL: V3(-1.15, -0.3, 0), shoulderR: V3(0.2, 0, 0.26), elbowR: V3(-1.5, 0.3, 0) }; }
  if (does === 'kneels') { low = mix(low, 0.34, k); lean = mix(lean, 0.42, k); left = [0.15, 0.3, 0]; right = [0.13, -0.28, 0.1]; const w = Math.sin(t * 7) * 0.12; bones = { spine: V3(0.14, 0, 0), chest: V3(0.1, w * 0.4, 0), head: V3(-0.2, 0, 0), shoulderL: V3(-1.0 + w, 0, -0.26), elbowL: V3(-0.55 - w, -0.2, 0), shoulderR: V3(-1.1 - w, 0, 0.26), elbowR: V3(-0.5 + w, 0.2, 0) }; }
  if (does === 'carries') { lean = Math.max(-0.04, lean - 0.12); low += 0.02; bones = { ...bones, chest: V3(-0.06 + breath, swing * 0.05, 0), head: V3(0.02, calm * Math.sin(t * 0.31) * 0.12, 0), shoulderL: V3(-0.13, -0.18, -0.3), elbowL: V3(-1.08, -0.2, 0), shoulderR: V3(-0.13, 0.18, 0.3), elbowR: V3(-1.08, 0.2, 0) }; }
  // One knee and one hand on the ground, so that the charge runs off
  if (does === 'grounds') { low = mix(low, 0.47, k); lean = mix(lean, 0.72, k); left = [0.16, 0.34, 0]; right = [0.13, -0.3, 0.1]; bones = { spine: V3(0.3 * k, 0, 0), chest: V3(0.2 * k, 0, 0), head: V3(-0.35 * k, 0, 0), shoulderL: V3(-0.5 * k, 0, -0.2), elbowL: V3(-1.1 * k, -0.3, 0), shoulderR: V3(-1.05 * k, 0, 0.14), elbowR: V3(-0.12, 0, 0) }; }
  if (does === 'hands') { const w = Math.sin(t * 2.1) * 0.05; bones = { spine: V3(0.08, 0, 0), chest: V3(0.06 + breath, 0, 0), head: V3(0.12, 0, 0), shoulderL: V3(-1.05 + w, 0, -0.28), elbowL: V3(-0.5, -0.2, 0), shoulderR: V3(-1.0 - w, 0, 0.28), elbowR: V3(-0.6, 0.2, 0) }; }
  return { at: V3(f.x, f.y + (f.ground ? fly * 0.13 : 0), f.z), turn: f.turn, low, lean: [lean, Math.sin(f.steps * Math.PI) * 0.035 * go], left, right, bones };
}
