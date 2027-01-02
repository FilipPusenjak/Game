// What stands where in every picture of the look test.
import * as THREE from 'three';
import { LIGHTS, U } from './air';
import { beam, dust, flame, plasma, trail, type Puff } from './fx';
import { dice } from './noise';
import { cable, crate, mast, reactor, rope, rover } from './things';
import { Ship } from './ship';
import { Person, type Bone, type Pose } from './suit';
import type { Set } from './test';

const look = (s: Set, from: [number, number, number], to: [number, number, number], fov = 40) => {
  s.camera.position.set(from[0], from[1] + s.y(from[0], from[2]), from[2]);
  s.camera.fov = fov;
  s.camera.lookAt(to[0], to[1] + s.y(to[0], to[2]), to[2]);
  s.camera.updateProjectionMatrix();
};
let cast: THREE.Group | undefined;
function people(s: Set, list: (Pose & { stripe?: string; dust?: number; lamps?: number })[]) {
  if (cast) s.scene.remove(cast);
  cast = new THREE.Group();
  for (const p of list) { const [a, c, b] = p.at!; const x = new Person(p.stripe, p.dust, p.lamps); x.stand({ ...p, at: [a, s.y(a, b) + c, b] }, c ? undefined : s.y); cast.add(x.group); }
  s.scene.add(cast);
}
let props: THREE.Group | undefined;
function stage(s: Set, ...list: THREE.Object3D[]) { if (props) s.scene.remove(props); props = new THREE.Group(); if (list.length) props.add(...list); s.scene.add(props); return props; }
/** Puts a thing on the ground, leaning with it. */
function on<T extends THREE.Object3D>(s: Set, o: T, x: number, z: number, turn = 0, up = 0, wide = 1.5): T {
  const y = s.y(x, z); const n = new THREE.Vector3(s.y(x - wide, z) - s.y(x + wide, z), 2 * wide, s.y(x, z - wide) - s.y(x, z + wide)).normalize();
  o.position.set(x, y + up, z); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn)); return o;
}
function walker(s: Set, p: Pose & { stripe?: string; dust?: number; lamps?: number }) { const [a, , b] = p.at!; const x = new Person(p.stripe, p.dust, p.lamps); x.stand({ ...p, at: [a, s.y(a, b), b] }, s.y); return x; }
const bare = (x: number, z: number, r = 1) => (a: number, b: number) => Math.hypot(a - x, b - z) > r;
const arms = (l: [number, number, number], el: number, r: [number, number, number], er: number): Pose['bones'] => ({ shoulderL: l, elbowL: [el, 0, 0], shoulderR: r, elbowR: [er, 0, 0] });
/** Weight on one leg, arms hanging, as people stand who look at something large. */
export const CALM: Pose = { low: 0.025, lean: [0.02, -0.035], left: [0.16, 0.07], right: [0.11, -0.02], bones: { ...arms([0.02, 0, -0.3], -0.22, [0.08, 0, 0.26], -0.34), spine: [0.02, 0.05, 0.03], chest: [0.0, 0.05, 0.02], head: [-0.06, 0.18, 0] } };
export const LOOKUP: Pose = { low: 0.02, lean: [-0.03, 0.03], left: [0.13, -0.03], right: [0.17, 0.09], bones: { ...arms([0.05, 0, -0.27], -0.3, [-0.1, 0, 0.3], -0.2), spine: [-0.05, -0.04, 0], chest: [-0.08, -0.05, 0], head: [-0.36, -0.1, 0] } };
export const WALK: Pose = { low: 0.045, lean: [0.1, 0], left: [0.1, 0.33], right: [0.1, -0.3, 0.1], bones: { ...arms([0.42, 0, -0.26], -0.45, [-0.5, 0, 0.26], -0.55), spine: [0.04, 0.1, 0], chest: [0.02, 0.12, 0], head: [-0.05, -0.15, 0] } };
/** Looks for a good place: somebody stands at the edge, and the camera behind them looks out. */
export function scout(s: Set, x: number, z: number, turn: number, light: string, back = 7, up = 2.4, fov = 50) {
  s.air.set(LIGHTS[light]);
  const d = [Math.sin(turn), Math.cos(turn)];
  const c = [x - d[0] * back + d[1] * 1.6, z - d[1] * back - d[0] * 1.6];
  s.terrain.around(c[0], c[1]); s.stones.around(c[0], c[1], bare(x, z));
  people(s, [{ ...CALM, at: [x, 0, z], turn }]);
  s.camera.position.set(c[0], Math.max(s.y(c[0], c[1]), s.y(x, z) - 1) + up, c[1]);
  s.camera.fov = fov; s.camera.lookAt(c[0] + d[0] * 1000, s.camera.position.y - 130, c[1] + d[1] * 1000); s.camera.updateProjectionMatrix();
  s.air.follow(new THREE.Vector3(x, s.y(x, z), z), 30);
}
export const SHOTS: Record<string, (s: Set) => void | Promise<void>> = {
  plain(s) {
    s.air.set(LIGHTS.late);
    look(s, [0, 1.8, 20], [-60, 8, -200], 45);
    s.terrain.around(0, 10); s.stones.around(0, 10);
    s.air.follow(new THREE.Vector3(-5, s.y(-5, 0), 0), 60);
  },
  rim0(s) {
    s.air.set(LIGHTS.late);
    look(s, [0, 40, -1500], [-4200, -900, -9000], 50);
    s.terrain.around(0, -1500); s.stones.around(0, -1500);
    s.air.follow(new THREE.Vector3(0, s.y(0, -1600), -1600), 260);
  },
  person(s) {
    s.air.set(LIGHTS.late);
    s.terrain.around(0, 0); s.stones.around(0, 0, bare(0, 0, 2));
    people(s, [{ ...CALM, at: [-1.1, 0, 0], turn: 0.35 }, { ...WALK, at: [0, 0, 0], turn: -0.7 }, { ...LOOKUP, at: [1.1, 0, 0], turn: 2.7 }]);
    look(s, [-0.8, 1.35, 4.6], [0, 1.02, 0], 32);
    s.air.follow(new THREE.Vector3(0, s.y(0, 0), 0), 4);
  },
  face(s) {
    SHOTS.person(s);
    s.camera.position.set(-0.75, s.y(0, 0) + 1.62, 1.35); s.camera.fov = 34; s.camera.lookAt(0, s.y(0, 0) + 1.56, 0); s.camera.updateProjectionMatrix();
    s.air.follow(new THREE.Vector3(0, s.y(0, 0) + 1, 0), 2.5);
  },
  // 1. The second ship stands, the third comes down, and everybody works.
  arrival(s) {
    s.air.set(LIGHTS.late);
    const [px, pz] = [150, 60];
    s.relief.pads = [];
    const h = s.relief.level(px, pz, 22);
    const ship = new Ship('02', 'PERSEVERE');
    ship.group.position.set(px, h, pz);
    const turn = -0.42;
    ship.group.rotation.y = turn + Math.PI + 0.62;
    const d = [Math.sin(turn), Math.cos(turn)];
    const e = [d[1], -d[0]];
    // "f" metres in front of the lens and "l" to the right of it
    const eye = [px - d[0] * 88 - e[0] * -21, pz - d[1] * 88 - e[1] * -21];
    const at = (f: number, l: number): [number, number] => [eye[0] + d[0] * f - e[0] * l, eye[1] + d[1] * f - e[1] * l];
    s.terrain.around(eye[0], eye[1]);
    const clear: [number, number, number][] = [[px, pz, 17], [...at(20, 8.6), 6.5], [...at(12, 7), 5], [...at(8.5, -2.2), 1.6], [...at(40, -8), 7]];
    s.stones.around(eye[0], eye[1], (x, z) => clear.every(c => Math.hypot(x - c[0], z - c[1]) > c[2]));
    const list: THREE.Object3D[] = [ship.group];
    list.push(on(s, rover(), ...at(21, 9.4), turn - 0.8, 0, 1.6));
    [[41, -10.5, 1, 0], [43.5, -8.6, 2, 0.3], [40, -6.6, 3, 1.4], [43, -5.4, 4, 0.1], [57, 9, 5, 0.8], [60, 12, 6, 0.2]].forEach(([f, l, n, t]) => list.push(on(s, crate(n, 1.15), ...at(f, l), turn + t)));
    const top = crate(9, 0.95); on(s, top, ...at(43.4, -8.7), turn + 0.2, 1.66); list.push(top);
    for (const [f, l] of [[50, -17], [48, 17]]) list.push(on(s, mast(6.5).group, ...at(f, l), turn + Math.PI + (l > 0 ? 0.5 : -0.5)));
    list.push(cable([at(41, -10), at(36, -12), at(44, -14), at(50, -16.5), at(62, -17), at(74, -21)], s.y));
    const crew: [number, number, Pose, number, string][] = [[8.6, -2.3, LOOKUP, 0.12, '#b5431c'], [9.6, -3.9, CALM, -0.35, '#c98a1d'], [38.4, -7.8, WALK, 1.1, '#3f6f8f'], [39.6, -11.9, CALM, -0.5, '#b5431c'], [52, -3, WALK, 0.15, '#c98a1d'], [55, 7.3, CALM, 2.2, '#3f6f8f'], [66, -9, WALK, 2.9, '#b5431c'], [67.2, -8, WALK, 2.9, '#c98a1d'], [17.5, 5.1, CALM, 1.2, '#3f6f8f']];
    for (const [f, l, pose, t, stripe] of crew) { const [x, z] = at(f, l); list.push(walker(s, { ...pose, at: [x, 0, z], turn: turn + t, stripe, dust: 0.55, lamps: 2 }).group); }
    // The third one, two kilometres away, on its own fire
    const far = new Ship('03', 'ENDURANCE', { dust: 0.3 });
    const [fx, fz] = at(760, -262);
    far.group.position.set(fx, h + 262, fz);
    far.group.rotation.set(0.05, 2.2, -0.04);
    for (let i = 0; i < 3; i++) { const x = flame(150, 1.5); x.position.set(Math.sin(i * 2.094) * 1.45, 3.6, Math.cos(i * 2.094) * 1.45); far.group.add(x); }
    list.push(far.group);
    const r = dice(4);
    const puffs: Puff[] = [];
    for (let i = 0; i < 46; i++) { const a = r() * 6.28; const q = 14 + r() * 34; const [x, z] = [px + Math.sin(a) * q, pz + Math.cos(a) * q]; puffs.push({ x, y: s.y(x, z) + 0.9 + r() * 1.6, z, size: 4 + r() * 6, thick: 0.1 + r() * 0.1, flat: 0.35 }); }
    for (let i = 0; i < 20; i++) { const [x, z] = at(5 + r() * 30, (r() - 0.5) * 60); puffs.push({ x, y: s.y(x, z) + 0.3, z, size: 3 + r() * 5, thick: 0.06, flat: 0.16 }); }
    s.camera.position.set(eye[0], s.y(eye[0], eye[1]) + 1.75, eye[1]);
    list.push(dust(puffs, { eye: s.camera.position }));
    const aim = at(100, 9);
    s.camera.fov = 47; s.camera.lookAt(aim[0], h + 25.5, aim[1]); s.camera.updateProjectionMatrix();
    stage(s, ...list);
    s.air.follow(new THREE.Vector3(px + (eye[0] - px) * 0.45, h + 14, pz + (eye[1] - pz) * 0.45), 62);
  },
  // 2. Nobody has ever stood here before.
  rim(s) {
    s.air.set(LIGHTS.late);
    s.relief.pads = [];
    const turn = -1.86;
    const d = [Math.sin(turn), Math.cos(turn)];
    const e = [d[1], -d[0]];
    const [x, z] = [4240, -5900];
    const at = (f: number, l: number): [number, number] => [x + d[0] * f - e[0] * l, z + d[1] * f - e[1] * l];
    const eye = at(-27, 3);
    s.terrain.around(eye[0], eye[1]);
    s.stones.around(eye[0], eye[1], (a, b) => Math.hypot(a - x, b - z) > 1.2 && Math.hypot(a - at(-6, 7.5)[0], b - at(-6, 7.5)[1]) > 4.5);
    const list: THREE.Object3D[] = [walker(s, { ...CALM, at: [x, 0, z], turn: turn + 0.1, dust: 0.6, lamps: 1 }).group, on(s, rover(), ...at(-6.5, 7.4), turn - 0.5, 0, 1.6), walker(s, { ...LOOKUP, at: [at(-3.4, 4.6)[0], 0, at(-3.4, 4.6)[1]], turn: turn + 0.4, stripe: '#3f6f8f', lamps: 1 }).group];
    s.camera.position.set(eye[0], s.y(eye[0], eye[1]) + 3.4, eye[1]);
    s.camera.fov = 46; const a = at(1000, -60); s.camera.lookAt(a[0], s.camera.position.y + 42, a[1]); s.camera.updateProjectionMatrix();
    stage(s, ...list);
    s.air.follow(new THREE.Vector3(at(-8, 2)[0], s.y(x, z), at(-8, 2)[1]), 30);
  },
  // 3. A face that one cannot see, and everything that it sees.
  async portrait(s) {
    s.air.set(LIGHTS.late);
    s.relief.pads = [];
    const [x, z] = [40, -60];
    const h = s.y(x, z);
    const look2 = 2.35;
    s.terrain.around(x, z); s.stones.around(x, z, bare(x, z, 2.5));
    const ship = new Ship('02', 'PERSEVERE'); const [sx, sz] = [x - Math.sin(look2 + 0.3) * 96, z - Math.cos(look2 + 0.3) * 96];
    ship.group.position.set(sx, s.y(sx, sz), sz); ship.group.rotation.y = look2 - 0.3;
    const who = walker(s, { ...CALM, at: [x, 0, z], turn: look2, dust: 0.62, lamps: 3, bones: { ...CALM.bones, head: [-0.06, 0.16, 0.03] } });
    stage(s, ship.group, who.group);
    who.group.updateMatrixWorld(true);
    const head = who.bones.head.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.18, 0));
    const from = head.clone().add(new THREE.Vector3(Math.sin(look2 - 0.42), -0.06, Math.cos(look2 - 0.42)).multiplyScalar(1.52));
    // What is in front of this helmet: the plain, the valley, and the ones who wait.
    const f2 = [Math.sin(look2), Math.cos(look2)];
    const g2 = [f2[1], -f2[0]];
    const to = (f: number, l: number): [number, number] => [x + f2[0] * f + g2[0] * l, z + f2[1] * f + g2[1] * l];
    const other = new Ship('01', 'RESOLUTE'); const [ox, oz] = to(70, -16);
    other.group.position.set(ox, s.y(ox, oz), oz); other.group.rotation.y = look2 + 3.3; props!.add(other.group);
    for (const [f, l, p, t, c] of [[4.2, 1.3, CALM, 3.0, '#c98a1d'], [5.0, 2.3, LOOKUP, 3.4, '#3f6f8f'], [6.5, -2.2, WALK, 2.6, '#b5431c']] as [number, number, Pose, number, string][]) { const [a, b] = to(f, l); props!.add(walker(s, { ...p, at: [a, 0, b], turn: look2 + t, stripe: c, lamps: 2 }).group); }
    s.camera.position.copy(from);
    s.camera.fov = 27; s.camera.lookAt(head.x - Math.cos(look2) * 0.1, head.y - 0.1, head.z + Math.sin(look2) * 0.1); s.camera.near = 0.1; s.camera.updateProjectionMatrix();
    s.air.follow(new THREE.Vector3(x, h + 1, z), 9);
    // The mirror shows the real world around this helmet.
    who.group.visible = false;
    const cube = new THREE.WebGLCubeRenderTarget(1024, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    const eyes = new THREE.CubeCamera(0.12, 60000, cube);
    eyes.position.copy(head);
    s.scene.add(eyes);
    eyes.update(s.renderer, s.scene);
    const pm = new THREE.PMREMGenerator(s.renderer);
    who.visor.envMap = cube.texture.image ? pm.fromCubemap(cube.texture).texture : null;
    who.visor.envMapIntensity = 1.0;
    who.visor.needsUpdate = true;
    s.scene.remove(eyes);
    who.group.visible = true;
    s.air.follow(new THREE.Vector3(x, h + 1, z), 2.2);
    s.lens.focus = from.distanceTo(head) - 0.13; s.lens.open = 1.5;
  },
  // 4. Six kilometres a second, and one of them does not hold.
  fall(s) {
    s.air.set(LIGHTS.high);
    s.relief.pads = [];
    U.uHigh.value = 1;
    const ship = new Ship('01', 'RESOLUTE', { legs: false, dust: 0, lamps: true });
    ship.heat.value.y = 0.66;
    const place = (o: THREE.Object3D, x: number, y: number, z: number, go: number, dive: number, roll = 0) => {
      // The dark side looks where the ship flies.
      const v = new THREE.Vector3(Math.sin(go) * Math.cos(dive), -Math.sin(dive), Math.cos(go) * Math.cos(dive));
      const side = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), v).normalize();
      const up = new THREE.Vector3().crossVectors(v, side).applyAxisAngle(side, 0).normalize();
      const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(side.clone().negate(), up, v.clone().negate()));
      o.quaternion.copy(q).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.35, 0, 0))).premultiply(new THREE.Quaternion().setFromAxisAngle(v, roll));
      o.position.set(x, y, z);
      return v;
    };
    const [cx, cy, cz] = [2600, 2450, -6900];
    const go = -1.72;
    const v = place(ship.group, cx, cy, cz, go, 0.24, 0.12);
    ship.group.add(plasma(1));
    const list: THREE.Object3D[] = [ship.group];
    const right = new THREE.Vector3().crossVectors(v, new THREE.Vector3(0, 1, 0)).normalize();
    const eye = new THREE.Vector3(cx, cy, cz).addScaledVector(v, 86).addScaledVector(right, -74).add(new THREE.Vector3(0, 30, 0));
    s.camera.position.copy(eye);
    s.camera.fov = 46; const aim = new THREE.Vector3(cx, cy, cz).addScaledVector(v, -34).addScaledVector(right, 8).add(new THREE.Vector3(0, 17, 0)); s.camera.lookAt(aim); s.camera.rotateZ(0.07); s.camera.updateProjectionMatrix();
    s.camera.updateMatrixWorld(true);
    // The one that breaks apart, a kilometre farther on
    const r = dice(12);
    const b = new THREE.Vector3(0.42, -0.14, 0.5).unproject(s.camera).sub(eye).normalize().multiplyScalar(470).add(eye);
    const back = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), v.clone().negate());
    for (let i = 0; i < 34; i++) {
      const size = r() ** 2.4;
      const t = trail(90 + size * 520, 0.6 + size * 7.5, 0.6 + size * 1.2);
      const o = new THREE.Vector3((r() - 0.5) * 130, (r() - 0.5) * 120, 0).applyQuaternion(back).addScaledVector(v, (r() - 0.6) * 150);
      t.position.copy(b).add(o);
      t.quaternion.copy(back).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - 0.5) * 0.12, (r() - 0.5) * 0.12, 0)));
      list.push(t);
    }
    const nose = new Ship('04', 'AMITY', { legs: false, dust: 0, lamps: false, part: [31, 99] });
    nose.heat.value.y = 1.15;
    place(nose.group, b.x, b.y, b.z, go + 0.5, 0.9, 0.9);
    list.push(nose.group);
    const tail = new Ship('04', 'AMITY', { legs: false, dust: 0, lamps: false, part: [-99, 27] });
    tail.heat.value.y = 1.15;
    const tb = b.clone().addScaledVector(v, -46).add(new THREE.Vector3(0, -34, 0)); place(tail.group, tb.x, tb.y, tb.z, go - 0.9, -0.5, 2.1);
    list.push(tail.group);
    s.terrain.around(eye.x, eye.z, 5, 9);
    s.stones.group.clear();
    stage(s, ...list);
    s.air.follow(new THREE.Vector3(cx, cy, cz), 70);
    s.lens.glow = 0.1;
  },
  // 5. The first night. Without heat nobody sees the morning.
  night(s) {
    s.air.set(LIGHTS.dusk);
    s.relief.pads = [];
    const turn = 2.3;
    const d = [Math.sin(turn), Math.cos(turn)];
    const e = [d[1], -d[0]];
    const eye: [number, number] = [-240, 260];
    const at = (f: number, l: number): [number, number] => [eye[0] + d[0] * f - e[0] * l, eye[1] + d[1] * f - e[1] * l];
    s.terrain.around(eye[0], eye[1]);
    const list: THREE.Object3D[] = [];
    // The wreck: the lower half lies on its side, and the nose a little farther on.
    const low = new Ship('04', 'AMITY', { legs: false, part: [-99, 36.5], dust: 1.1, lamps: false });
    const [lx, lz] = at(66, -2);
    const along2 = turn + 1.18;
    const lay = (g: THREE.Group, x: number, z: number, t: number, roll: number, sink: number, tip: number) => { g.position.set(x, s.y(x, z) + sink, z); g.quaternion.setFromEuler(new THREE.Euler(0, t, 0)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2 + tip, 0, 0))).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), roll)); };
    lay(low.group, lx - Math.sin(along2 + Math.PI) * 0, lz, along2 + Math.PI, -1.35, 3.6, -0.06);
    list.push(low.group);
    const nose = new Ship('04', 'AMITY', { legs: false, part: [39, 99], dust: 1.1, lamps: false });
    const [nx, nz] = at(118, 30);
    lay(nose.group, nx - Math.sin(turn + 0.5) * 42, nz - Math.cos(turn + 0.5) * 42, turn + 0.5, 2.6, 2.4, 0.05);
    list.push(nose.group);
    s.stones.around(eye[0], eye[1], (x, z) => { const [a, b] = [x - eye[0], z - eye[1]]; const f = a * d[0] + b * d[1]; const l = -(a * e[0] + b * e[1]); return !(f > 2 && f < 16 && Math.abs(l) < 4.5) && !(f > 48 && f < 80 && Math.abs(l) < 36); });
    // The reactor on its sledge, and three who bring it
    const [rx, rz] = at(11.6, 0.9);
    const haul = turn + Math.PI + 0.62;
    const rd = [Math.sin(haul), Math.cos(haul)];
    const rs = [rd[1], -rd[0]];
    const re = reactor(); on(s, re, rx, rz, haul, 0, 1); list.push(re);
    const pull: Pose = { low: 0.12, lean: [0.66, 0.03], left: [0.11, 0.2], right: [0.1, -0.52, 0.05], bones: { spine: [0.1, 0.05, 0], chest: [0.06, 0.1, 0], head: [-0.5, 0.05, 0], shoulderL: [-0.95, 0, -0.1], elbowL: [-1.15, 0.5, 0], shoulderR: [-0.7, 0, 0.1], elbowR: [-1.35, -0.5, 0] } };
    const pull2: Pose = { ...pull, low: 0.16, lean: [0.74, -0.04], left: [0.1, -0.56, 0.06], right: [0.12, 0.16], bones: { ...pull.bones, head: [-0.42, -0.2, 0], shoulderL: [-0.75, 0, -0.1], elbowL: [-1.3, 0.5, 0] } };
    const push: Pose = { low: 0.16, lean: [0.6, 0], left: [0.12, 0.2], right: [0.12, -0.55, 0.11], bones: { spine: [0.05, 0, 0], head: [-0.35, 0.1, 0], shoulderL: [-1.75, 0, 0.05], elbowL: [-0.35, 0, 0], shoulderR: [-1.7, 0, -0.05], elbowR: [-0.3, 0, 0] } };
    const P = (f: number, l: number): [number, number, number] => [rx + rd[0] * f + rs[0] * l, 0, rz + rd[1] * f + rs[1] * l];
    const a1 = walker(s, { ...pull, at: P(4.3, 0.75), turn: haul - 0.05, stripe: '#b5431c', dust: 0.85, lamps: 16 });
    const a2 = walker(s, { ...pull2, at: P(3.7, -0.72), turn: haul + 0.06, stripe: '#c98a1d', dust: 0.85, lamps: 16 });
    const a3 = walker(s, { ...push, at: P(-1.75, 0.1), turn: haul, stripe: '#3f6f8f', dust: 0.85, lamps: 16 });
    const far1 = walker(s, { ...WALK, at: [at(34, -8)[0], 0, at(34, -8)[1]], turn: turn + 2.7, lamps: 14, dust: 0.8 });
    const far2 = walker(s, { ...CALM, at: [at(45, 9)[0], 0, at(45, 9)[1]], turn: turn - 0.8, lamps: 14, dust: 0.8 });
    const far3 = walker(s, { ...CALM, at: [at(46, 10.6)[0], 0, at(46, 10.6)[1]], turn: turn + 2.0, lamps: 14, dust: 0.8 });
    for (const w of [a1, a2, a3, far1, far2, far3]) { list.push(w.group); w.group.updateMatrixWorld(true); }
    re.updateMatrixWorld(true);
    const hand = (w: Person, k: 'L' | 'R') => w.bones[`wrist${k}` as Bone].localToWorld(new THREE.Vector3((k === 'L' ? 1 : -1) * 0.04, -0.1, 0.02));
    for (const [w, x] of [[a1, 0.3], [a2, -0.3]] as [Person, number][]) { const hook = re.localToWorld(new THREE.Vector3(x, 0.55, 1.78)); const back = w.bones.shoulderL.localToWorld(new THREE.Vector3(-0.1, 0.09, -0.02)); list.push(rope(hook, back, 0.02, 0.016), rope(back, hand(w, 'L'), 0, 0.016), rope(hand(w, 'L'), hand(w, 'R'), 0.02, 0.016)); }
    // Lamps
    const lights: { at: THREE.Vector3; color: [number, number, number]; power: number }[] = [];
    for (const [f, l, high, aim, strong] of [[17.5, -8.4, 4.8, [11.5, 2.5], 0.62], [47, -19, 6.5, [66, 3], 1.7]] as [number, number, number, [number, number], number][]) {
      const m = mast(high); const [x, z] = at(f, l); const [tx, tz] = at(...aim);
      on(s, m.group, x, z, Math.atan2(tx - x, tz - z)); list.push(m.group);
      const from = new THREE.Vector3(x, s.y(x, z) + high, z); const to = new THREE.Vector3(tx, s.y(tx, tz) + 0.6, tz);
      const sp = new THREE.SpotLight(new THREE.Color(1, 0.8, 0.56), 1900 * strong, 130, 0.62, 0.55, 1.9);
      sp.position.copy(from); sp.target.position.copy(to); sp.castShadow = true; sp.shadow.mapSize.set(2048, 2048); sp.shadow.camera.near = 0.4; sp.shadow.bias = -0.0004; sp.shadow.normalBias = 0.02;
      const b = beam(from.distanceTo(to) * 1.5, 0.42, [1, 0.72, 0.44], 0.34 * strong); b.position.copy(from); b.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), to.clone().sub(from).normalize());
      list.push(sp, sp.target, b); lights.push({ at: from, color: [1, 0.74, 0.46], power: 85 * strong });
    }
    // Embers inside the torn hull
    const glowAt = low.group.localToWorld(new THREE.Vector3(0, 27, 0));
    low.group.updateMatrixWorld(true); glowAt.copy(low.group.localToWorld(new THREE.Vector3(0, 32, 0)));
    const ember = new THREE.PointLight(new THREE.Color(1, 0.36, 0.1), 900, 60, 2); ember.position.copy(glowAt); list.push(ember); lights.push({ at: glowAt.clone().add(new THREE.Vector3(0, 2, 0)), color: [1, 0.38, 0.12], power: 55 });
    for (const w of [a1, a2, a3]) { const sp = new THREE.SpotLight(new THREE.Color(0.9, 0.95, 1), 60, 22, 0.42, 0.7, 2); sp.position.copy(w.bones.head.localToWorld(new THREE.Vector3(0, 0.26, 0.2))); sp.target.position.copy(w.bones.head.localToWorld(new THREE.Vector3(0, -0.4, 3))); list.push(sp, sp.target); }
    // Dust that the wind drives along the ground, and smoke from the wreck
    const r = dice(31);
    const puffs: Puff[] = [];
    for (let i = 0; i < 120; i++) { const [f, l] = [6 + r() ** 0.7 * 80, (r() - 0.5) * 90]; const [x, z] = at(f, l); const size = 3 + r() * 9; puffs.push({ x, y: s.y(x, z) + size * 0.12, z, size, thick: 0.1 + r() * 0.16, flat: 0.28 }); }
    for (let i = 0; i < 40; i++) { const t = r(); const g = glowAt.clone().add(new THREE.Vector3((r() - 0.5) * 7 + t * 34, 3 + t * 38, (r() - 0.5) * 7 + t * 12)); puffs.push({ x: g.x, y: g.y, z: g.z, size: 4 + t * 16, thick: 0.34 * (1 - t * 0.75), flat: 1 }); }
    s.camera.position.set(eye[0], s.y(...eye) + 1.25, eye[1]);
    list.push(dust(puffs, { eye: s.camera.position, lamps: lights, color: [0.36, 0.24, 0.17] }));
    s.camera.fov = 42; const [ax, az] = at(40, 0.6); s.camera.lookAt(ax, s.y(ax, az) + 5.2, az); s.camera.updateProjectionMatrix();
    stage(s, ...list);
    s.air.follow(new THREE.Vector3(at(30, 0)[0], s.y(...at(30, 0)), at(30, 0)[1]), 60);
    s.lens.glow = 0.09;
  },
};
