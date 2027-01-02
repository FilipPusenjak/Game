// The two rings that one sees in the dark: one of electric lamps, and one of people who hold up lanterns.
import * as THREE from 'three';
import { clamp, luck, noise, smooth } from '../rules/noise';
import type { World } from '../world';
import { Lights } from './lights';
import { COLOURS, glue, paint, put } from './models';

/** A soft light that lies on the ground. "line" makes a ring of it instead of a spot. */
function shine(r: number, line: number | null, color: string) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    uniforms: { color: { value: new THREE.Color(color) }, show: { value: 1 }, run: { value: 0 } },
    vertexShader: 'varying vec2 vQ; void main(){ vQ = position.xz; vec4 p = vec4(position, 1.0);\n#ifdef USE_INSTANCING\n p = instanceMatrix * p;\n#endif\n gl_Position = projectionMatrix * modelViewMatrix * p; }',
    fragmentShader: line === null
      ? `varying vec2 vQ; uniform vec3 color; uniform float show; void main(){ float d = length(vQ) / ${r.toFixed(1)}; float a = max(0.0, 1.0 - d); gl_FragColor = vec4(color * a * a * show, 1.0); }`
      : `varying vec2 vQ; uniform vec3 color; uniform float show; uniform float run; void main(){ float d = abs(length(vQ) - ${line.toFixed(1)}); float a = (exp(-d * d / 7.0) + 0.3 * exp(-d * d / 45.0)) * (1.0 - smoothstep(7.0, 13.5, d)); float u = fract(atan(vQ.y, vQ.x) / 6.28318 + 1.0); float t = fract(u * 3.0 - run); gl_FragColor = vec4(color * a * (0.5 + 1.3 * pow(t, 4.0) * (1.0 - smoothstep(0.82, 1.0, t))) * smoothstep(u, u + 0.04, show * 1.04), 1.0); }`,
  });
}

/** The landing ring by night: a cable with lamps, and a light that runs round it. */
export class ElectricRing {
  group = new THREE.Group();
  private lights: Lights;
  private glow: THREE.ShaderMaterial;
  private n = 36;
  private bulbs: THREE.InstancedMesh;
  private stop: () => void;
  private c = new THREE.Color();
  /** how many of its lamps burn, 0 to 1. They go on one after the other. */
  on = 1;
  constructor(private w: World, private at: { x: number; z: number; r: number }) {
    const y = w.land.at(at.x, at.z);
    this.group.position.set(at.x, y, at.z);
    const m = new THREE.Matrix4();
    const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.3, 0.7, 10), paint(COLOURS.dark), this.n);
    this.bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.34, 14, 10), new THREE.MeshBasicMaterial({ color: '#fff' }), this.n);
    for (let i = 0; i < this.n; i++) {
      const [x, z] = this.place(i);
      posts.setMatrixAt(i, m.makeTranslation(x, 0.35, z));
      this.bulbs.setMatrixAt(i, m.makeTranslation(x, 0.9, z));
      this.bulbs.setColorAt(i, this.c.set('#ffb55e'));
    }
    const cable = new THREE.Mesh(new THREE.TorusGeometry(at.r, 0.09, 6, 90).rotateX(Math.PI / 2), paint(COLOURS.dark));
    cable.position.y = 0.14;
    this.glow = shine(0, at.r, '#ff8a36');
    // It lies on the ground, also where the ground is not flat.
    const flat = new THREE.RingGeometry(at.r - 14, at.r + 14, 72, 7).rotateX(-Math.PI / 2);
    const p = flat.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setY(i, w.land.at(at.x + p.getX(i), at.z + p.getZ(i)) - y + 0.2);
    const light = new THREE.Mesh(flat, this.glow);
    light.renderOrder = 2;
    this.lights = new Lights(this.n, 4);
    this.group.add(posts, this.bulbs, cable, light);
    w.scene.add(this.group, this.lights.mesh);
    this.stop = w.also((_dt, time) => this.move(time));
  }
  private place(i: number): [number, number] { const a = (i / this.n) * Math.PI * 2; return [Math.cos(a) * this.at.r, Math.sin(a) * this.at.r]; }
  private move(time: number) {
    const run = (time * 0.22) % 1;
    this.glow.uniforms.run.value = run;
    this.glow.uniforms.show.value = this.on;
    for (let i = 0; i < this.n; i++) {
      const t = (((i / this.n) * 3 - run) % 1 + 1) % 1;
      const on = clamp((this.on * 1.04 - i / this.n) * 25);
      const k = (0.5 + 1.9 * t ** 4 * smooth(1, 0.82, t)) * on;
      const [x, z] = this.place(i);
      this.bulbs.setColorAt(i, this.c.set('#ffb55e').multiplyScalar(0.12 + k * 2.2));
      this.lights.set(i, this.group.position.x + x, this.group.position.y + 1, this.group.position.z + z, '#ffa04a', k * 1.5, 5);
    }
    this.bulbs.instanceColor!.needsUpdate = true;
    this.lights.show(this.w.stage);
  }
  remove() {
    this.stop();
    this.group.removeFromParent();
    this.lights.remove();
  }
}

/** Whoever can stand in the ring: everybody in the town can. */
export interface Stander { id?: string; model: THREE.Object3D; x: number; z: number; turn: number; free: boolean; readonly walking: boolean; put(x: number, z: number, turn: number): void; go(x: number, z: number, then?: (() => void) | null): void; do(pose: string, seconds?: number): void }
export interface Guest { who: Stander; /** a big lamp, for a household with golden windows */ big?: boolean; /** the colour of the scarf */ scarf?: string }

/** A broom that stands in the sand, where nobody stands. */
export function makeBroom(): THREE.Group {
  const g = new THREE.Group();
  put(g, new THREE.CylinderGeometry(0.06, 0.07, 2.5, 10), paint('#b9814f', { rough: 0.8 }), { y: 1.05 });
  put(g, new THREE.CylinderGeometry(0.1, 0.16, 0.3, 14), paint(COLOURS.violet, { rough: 0.5 }), { y: 2.3 });
  put(g, new THREE.TorusGeometry(0.15, 0.035, 8, 20), paint(COLOURS.gold, { metal: 0.5, rough: 0.3 }), { y: 2.42, rx: Math.PI / 2 });
  const straw = paint('#e0aa55', { rough: 0.95 });
  const roll = luck(3);
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * 6.283;
    put(g, new THREE.ConeGeometry(0.05, 0.95, 5), straw, { x: Math.cos(a) * (0.13 + roll() * 0.07), z: Math.sin(a) * 0.1, y: 2.86 + roll() * 0.08, rx: Math.sin(a) * 0.14 + Math.PI, rz: -Math.cos(a) * 0.32 });
  }
  put(g, new THREE.ConeGeometry(0.7, 0.3, 18), paint('#b4552f', { rough: 1 }), { y: 0.04, shadow: false });
  glue(g);
  g.rotation.set(0.06, 0.4, -0.1);
  return g;
}

interface Place { a: number; who: Guest; x: number; z: number; /** how far it has stepped back */ back: number; lag: number; turn: number; swing: number; walks: boolean }
const SCARVES = ['#e4572e', '#1f8a9c', '#ffb52e', '#4f9a3f', '#a3265f', '#fbf0e2', '#46506e'];

/** People in a circle, each with a lantern on a staff. They look up, step back when a ship comes too near, and lean into the wind it makes. */
export class LampRing {
  places: Place[];
  /** 0 to 1: how hard the engine blows at them */
  blast = 0;
  /** 0 to 1: how many lamps burn. They are lit one after the other, from one side of the gap to the other. */
  lit = 1;
  /** 0 to 1: how much of the lamps gets through the dust to whoever looks from far away */
  seen = 1;
  /** 0 to 1: how much clouds of dust hide some of them, now these and now those */
  mist = 0;
  /** the wind of the evening, in metres a second */
  wind = { x: 0, z: 0 };
  /** where its middle is. It wanders when the people walk to a ship that stands somewhere else. */
  middle: { x: number; z: number };
  r: number;
  broom: THREE.Group | null = null;
  lights: Lights;
  private staffs: THREE.InstancedMesh;
  private cages: THREE.InstancedMesh;
  private flames: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private pools: THREE.InstancedMesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private scarves: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  private warm = new THREE.PointLight('#ffb066', 0, 75, 1.35);
  private time = { value: 0 };
  private stop: () => void;

  constructor(private w: World, guests: Guest[], o: { x: number; z: number; r?: number; /** the direction of the gap, and half of its width, as angles */ gap: number; open?: number; broom?: boolean }) {
    const n = guests.length;
    this.r = o.r ?? clamp(21 + n * 0.14, 22, 26);
    const open = o.open ?? 0.26;
    this.middle = { x: o.x, z: o.z };
    this.places = guests.map((who, i) => {
      const a = o.gap + open + ((i + 0.5) / n) * (Math.PI * 2 - open * 2);
      return { a, who, x: 0, z: 0, back: 0, lag: (i * 0.618) % 1, turn: 0, swing: 0, walks: false };
    });
    const staff = new THREE.CylinderGeometry(0.045, 0.06, 1, 8).translate(0, 0.5, 0);
    this.staffs = new THREE.InstancedMesh(staff, paint('#6b4636', { rough: 0.9 }), n);
    this.cages = new THREE.InstancedMesh(cage(), paint(COLOURS.dark, { rough: 0.5, metal: 0.3 }), n);
    this.flames = new THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>(new THREE.SphereGeometry(0.2, 14, 12).scale(1, 1.3, 1).translate(0, -0.36, 0), new THREE.MeshBasicMaterial({ color: '#fff' }), n);
    this.pools = new THREE.InstancedMesh<THREE.BufferGeometry, THREE.ShaderMaterial>(new THREE.CircleGeometry(4, 24).rotateX(-Math.PI / 2), shine(4, null, '#ff9c48'), n);
    this.pools.renderOrder = 2;
    this.scarves = new THREE.InstancedMesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>(new THREE.PlaneGeometry(1, 0.24, 10, 1).translate(0.5, 0, 0), this.cloth(), n);
    const c = new THREE.Color();
    this.places.forEach((p, i) => {
      this.scarves.setColorAt(i, c.set(p.who.scarf ?? SCARVES[i % SCARVES.length]));
      this.flames.setColorAt(i, c.set('#ffc77a'));
    });
    this.staffs.castShadow = true;
    for (const m of [this.staffs, this.cages, this.flames, this.pools, this.scarves]) m.frustumCulled = false;
    this.lights = new Lights(n, 5.5);
    // They shine through the dust, and how much is said above.
    this.lights.mesh.renderOrder = 6;
    w.scene.add(this.staffs, this.cages, this.flames, this.pools, this.scarves, this.lights.mesh, this.warm);
    if (o.broom !== false) {
      this.broom = makeBroom();
      const [x, z] = [o.x + Math.cos(o.gap) * this.r, o.z + Math.sin(o.gap) * this.r];
      this.broom.position.set(x, w.land.at(x, z), z);
      w.scene.add(this.broom);
    }
    for (const p of this.places) { p.who.who.free = false; p.who.who.do('look'); this.stand(p); }
    this.stop = w.also((dt, time) => this.move(dt, time));
  }
  private cloth() {
    const m = new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.85, side: THREE.DoubleSide });
    m.onBeforeCompile = s => {
      s.uniforms.uTime = this.time;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace('#include <begin_vertex>', 'vec3 transformed = position; float fl = float(gl_InstanceID); float wave = sin(position.x * 6.5 - uTime * 17.0 + fl * 2.4); transformed.z += wave * 0.16 * position.x; transformed.y += sin(position.x * 4.0 - uTime * 11.0 + fl) * 0.1 * position.x;');
    };
    return m;
  }
  /** Everybody runs to another place, and the ring closes round it. */
  gather(x: number, z: number, r = 19) {
    this.middle = { x, z };
    this.r = r;
    for (const p of this.places) {
      p.back = 0;
      p.walks = true;
      p.who.who.go(x + Math.cos(p.a) * r, z + Math.sin(p.a) * r, () => { p.walks = false; p.who.who.do('look'); });
    }
  }
  /** Somebody is still on the way. */
  get busy() { return this.places.some(p => p.walks); }
  /** Where everybody stands, for whoever tells the story from here. */
  spot(i: number) { const p = this.places[i]; return { x: p.x, z: p.z, turn: p.turn }; }

  private stand(p: Place) {
    const r = this.r + p.back;
    p.x = this.middle.x + Math.cos(p.a) * r;
    p.z = this.middle.z + Math.sin(p.a) * r;
    p.turn = Math.atan2(-Math.cos(p.a), -Math.sin(p.a));
    p.who.who.put(p.x, p.z, p.turn);
  }

  private move(dt: number, time: number) {
    this.time.value = time;
    const w = this.w;
    const f = w.f;
    const high = f.y - w.land.at(f.x, f.z);
    const flies = f.how === 'flying' && w.ship.visible;
    const blast = flies ? f.burn * smooth(58, 8, high) : 0;
    this.blast += (blast - this.blast) * Math.min(1, dt * (blast > this.blast ? 5 : 1.6));
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const yaw = new THREE.Quaternion();
    const at = new THREE.Vector3();
    const size = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    const axis = new THREE.Vector3();
    const wind = Math.hypot(this.wind.x, this.wind.z);
    const n = this.places.length;
    this.places.forEach((p, i) => {
      const [ox, oz] = [Math.cos(p.a), Math.sin(p.a)];
      // A ship that comes down on somebody's head makes them step back.
      const [bx, bz] = [this.middle.x + ox * this.r, this.middle.z + oz * this.r];
      const near = high < 34 ? clamp(13 - Math.hypot(f.x - bx, f.z - bz), 0, 13) * smooth(34, 14, high) * (w.ship.visible ? 1 : 0) : 0;
      p.back += (near - p.back) * Math.min(1, dt * 2.6);
      if (p.walks) { p.x = p.who.who.x; p.z = p.who.who.z; p.turn = p.who.who.turn; } else this.stand(p);
      const g = w.land.at(p.x, p.z);
      // Out of the blast they lean towards it, and everything on them trembles.
      const k = this.blast * (0.75 + 0.25 * Math.sin(time * 3 + p.lag * 9));
      const lean = 0.2 * k + Math.sin(time * 31 + p.lag * 40) * 0.016 * k;
      const model = p.who.who.model;
      yaw.setFromAxisAngle(up, p.turn);
      q.setFromAxisAngle(axis.set(-oz, 0, ox), lean).multiply(yaw);
      model.quaternion.copy(q);

      const big = !!p.who.big;
      const high_ = big ? 4.1 : 3.1;
      // The staff stands at the right hand, which is at this side.
      const [rx, rz] = [Math.cos(p.turn), -Math.sin(p.turn)];
      const [sx, sz] = [p.x + rx * 0.62 - ox * 0.22, p.z + rz * 0.62 - oz * 0.22];
      q.setFromAxisAngle(axis.set(-oz, 0, ox), lean * 0.6 + 0.03);
      m.compose(at.set(sx, g - 0.1, sz), q, size.set(big ? 1.5 : 1, high_, big ? 1.5 : 1));
      this.staffs.setMatrixAt(i, m);
      const top = at.set(0, high_, 0).applyQuaternion(q);
      const [tx, ty, tz] = [sx + top.x - ox * 0.24, g - 0.1 + top.y, sz + top.z - oz * 0.24];
      // The lantern swings on its hook: a little by itself, with every gust, and away from the engine.
      const to = Math.sin(time * 2.1 + p.lag * 20) * (0.07 + wind * 0.012) + k * (0.75 + 0.18 * Math.sin(time * 13 + p.lag * 30));
      p.swing += (to - p.swing) * Math.min(1, dt * 7);
      q.setFromAxisAngle(axis.set(oz, 0, -ox), p.swing);
      const side = Math.cos(time * 1.7 + p.lag * 13) * 0.05 + (wind > 0 ? ((this.wind.x * rx + this.wind.z * rz) / 30) : 0);
      q.multiply(yaw.setFromAxisAngle(axis.set(ox, 0, oz), side));
      const s = big ? 1.75 : 1;
      m.compose(at.set(tx, ty, tz), q, size.set(s, s, s));
      this.cages.setMatrixAt(i, m);
      this.flames.setMatrixAt(i, m);
      const hang = at.set(0, -0.36 * s, 0).applyQuaternion(q);
      const on = smooth(i / n, (i + 1.6) / n, this.lit * (1 + 1.6 / n));
      const flicker = on * (0.9 + 0.1 * Math.sin(time * 9 + p.lag * 50) + 0.08 * Math.sin(time * 23 + p.lag * 90) - 0.25 * k * (0.5 + 0.5 * Math.sin(time * 37 + p.lag * 70)));
      const clear = smooth(0.4, 0.62, noise((p.x - time * 5) / 15, (p.z + time * 6) / 15, 8));
      this.lights.set(i, tx + hang.x, ty + hang.y, tz + hang.z, '#ffa850', flicker * this.seen * (1 - this.mist * (1 - clear)) * (big ? 2.5 : 1.6), big ? 9 : 5.5);
      this.flames.setColorAt(i, FLAME.set('#ffcf8a').multiplyScalar(0.25 + flicker * 3));
      const pool = Math.max(0.01, (big ? 1.7 : 1) * 1.05 * on);
      m.makeScale(pool, 1, pool).setPosition(sx - ox * 0.5, g + 0.06, sz - oz * 0.5);
      this.pools.setMatrixAt(i, m);

      // The scarf flies away from the engine, or else with the wind.
      const [fx, fz] = [this.wind.x * 0.12 + ox * k * 2.4 + 0.001, this.wind.z * 0.12 + oz * k * 2.4];
      const l = clamp(Math.hypot(fx, fz), 0, 1);
      yaw.setFromAxisAngle(up, Math.atan2(-fz, fx));
      q.setFromAxisAngle(axis.set(0, 0, 1), -1.25 * (1 - l)).premultiply(yaw);
      const tall = 1.72 * model.scale.y;
      m.compose(at.set(p.x + ox * 0.3, g + tall, p.z + oz * 0.3), q, size.set((big ? 1.5 : 1.15) * (0.7 + 0.3 * l), 1, 1));
      this.scarves.setMatrixAt(i, m);
    });
    for (const x of [this.staffs, this.cages, this.flames, this.pools, this.scarves]) x.instanceMatrix.needsUpdate = true;
    this.flames.instanceColor!.needsUpdate = true;
    this.pools.material.uniforms.show.value = 0.5;
    this.lights.show(w.stage);
    this.warm.position.set(this.middle.x, w.land.at(this.middle.x, this.middle.z) + 6, this.middle.z);
    this.warm.intensity = this.lit * 42;
  }
  remove() {
    this.stop();
    for (const p of this.places) { p.who.who.free = true; p.who.who.do(''); p.who.who.model.rotation.set(0, p.turn, 0); }
    for (const m of [this.staffs, this.cages, this.flames, this.pools, this.scarves]) { m.removeFromParent(); m.dispose(); }
    this.lights.remove();
    this.warm.removeFromParent();
    this.broom?.removeFromParent();
  }
}
const FLAME = new THREE.Color();

/** The frame of a lantern, hanging from 0. */
function cage(): THREE.BufferGeometry {
  const g = new THREE.Group();
  const m = paint(COLOURS.dark);
  put(g, new THREE.TorusGeometry(0.07, 0.02, 6, 12), m, { y: -0.03 });
  put(g, new THREE.ConeGeometry(0.27, 0.17, 12), m, { y: -0.13 });
  put(g, new THREE.CylinderGeometry(0.25, 0.25, 0.05, 12), m, { y: -0.62 });
  for (let i = 0; i < 5; i++) put(g, new THREE.CylinderGeometry(0.014, 0.014, 0.42, 5), m, { x: Math.cos(i * 1.257) * 0.22, z: Math.sin(i * 1.257) * 0.22, y: -0.4 });
  glue(g);
  return (g.children[0] as THREE.Mesh).geometry as THREE.BufferGeometry;
}
