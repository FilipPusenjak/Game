// All who walk about, drawn together in a few drawings, and what they do when no story needs them: work, talk, look and play.
import * as THREE from 'three';
import { blocks, clear, inside, outside, SIDE, type Place } from '../rules/paths';
import { clamp, luck } from '../rules/noise';
import { middle, type Stands } from '../rules/town';
import { BONE } from './doll';
import { Somebody, type Ground, type Mover, type Round } from './people';
import { dark, Piles, type Bit } from './piles';

/** At most this many people at once. */
const MANY = 52;
const SIGNS = { orange: new THREE.Color('#ff6a00'), blue: new THREE.Color('#0a6cff'), lamp: new THREE.Color('#ffd28a'), bigLamp: new THREE.Color('#ffb648') };

// ---------- light round the lamps ----------

const LIGHT = {
  vertexShader: `
    attribute vec3 at; attribute vec3 tint; attribute vec4 how; varying vec2 vUv; varying vec4 vHow; varying vec3 vTint; varying float vFar;
    void main(){
      vUv = position.xy; vHow = how; vTint = tint;
      vec4 p = viewMatrix * vec4(at, 1.0);
      float far = -p.z;
      vFar = smoothstep(6.0, 28.0, far);
      if (how.x < 0.5) {
        // Far away a sign rises up its beam, so that it looks over the next hill.
        if (how.w > 0.0) p = viewMatrix * vec4(at + vec3(0.0, max(0.0, far - 40.0) * 0.1, 0.0), 1.0);
        // Never smaller on the screen than a few points, however far away it is.
        // A little nearer to the eye than the lamp itself, so that the lamp does not hide it.
        p.xyz *= 1.0 - min(0.7, far * 0.1) / far;
        p.xy += position.xy * max(how.y, how.w * far / projectionMatrix[1][1]);
      } else if (how.x < 1.5) {
        vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), cameraPosition - at));
        p = viewMatrix * vec4(at + side * position.x * max(how.y, far * 0.011) + vec3(0.0, (position.y * 0.5 + 0.5) * max(8.0, far * 0.2), 0.0), 1.0);
      } else { p = viewMatrix * vec4(at + vec3(position.x, 0.0, -position.y) * how.y, 1.0); p.xyz *= 0.985; }
      gl_Position = projectionMatrix * p;
    }`,
  fragmentShader: `
    varying vec2 vUv; varying vec4 vHow; varying vec3 vTint; varying float vFar; uniform float time; uniform float uDark;
    void main(){
      float pulse = 0.86 + 0.14 * sin(time * 3.4);
      if (vHow.x < 0.5) {
        float d = length(vUv);
        float soft = pow(max(0.0, 1.0 - d), 2.4);
        if (vHow.w > 0.0) {
          // A sign: a bright heart, a ring of strong colour and a white edge, so that it stands out by day as well.
          float w = fwidth(d);
          float heart = 1.0 - smoothstep(0.05, mix(0.11, 0.2, uDark) + w, d);
          float body = 1.0 - smoothstep(0.4 - w, 0.4, d);
          float edge = 1.0 - smoothstep(0.5 - w, 0.5, d);
          float ink = (1.0 - smoothstep(0.57 - w, 0.57, d)) * (1.0 - uDark);
          vec3 c = mix(vec3(0.035, 0.012, 0.03), vec3(1.0, 0.97, 0.9), edge);
          c = mix(c, vTint * mix(0.9, 1.9, uDark) * (0.8 + 0.2 * pulse), body) + vec3(1.0, 0.95, 0.85) * heart * mix(0.9, 1.6, uDark);
          float all = max(edge, ink);
          gl_FragColor = vec4(c * all + vTint * soft * mix(0.55, 1.0, uDark) * pulse * (1.0 - all), max(all, soft * mix(0.75, 0.2, uDark))) * vHow.z;
        } else gl_FragColor = vec4(vTint * soft * (0.12 + 0.95 * uDark) * vHow.z, 0.0);
      } else if (vHow.x < 1.5) {
        float up = vUv.y * 0.5 + 0.5;
        float a = exp(-vUv.x * vUv.x * mix(3.2, 5.0, uDark)) * pow(1.0 - up, 1.3) * smoothstep(0.0, 0.04, up) * pulse;
        float heart = exp(-vUv.x * vUv.x * 60.0) * pow(1.0 - up, 1.6);
        vec4 soft = vec4(vTint * a * mix(0.95, 1.2, uDark) + vec3(heart * mix(0.35, 0.6, uDark)), a * mix(0.95, 0.25, uDark));
        // By day, far away, a soft light is lost on red ground. There it is a painted ribbon with pale edges.
        float x = abs(vUv.x);
        float there = (1.0 - smoothstep(0.62, 0.8, x)) * smoothstep(0.0, 0.03, up) * (1.0 - smoothstep(0.55, 1.0, up));
        vec4 ribbon = vec4(mix(vec3(1.0, 0.97, 0.9), vTint * 0.95, 1.0 - smoothstep(0.34, 0.44, x)), 1.0) * there * 0.92;
        gl_FragColor = mix(soft, ribbon, vFar * (1.0 - uDark)) * vHow.z;
      } else { float d = length(vUv); gl_FragColor = vec4(vTint * pow(max(0.0, 1.0 - d), 2.0) * uDark * vHow.z, 0.0); }
      if (max(gl_FragColor.a, max(gl_FragColor.r, gl_FragColor.b)) < 0.002) discard;
    }`,
};
class Lights {
  mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private n = 0;
  private a: Record<'at' | 'tint' | 'how', THREE.InstancedBufferAttribute>;
  constructor(private max: number) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const own = (n: number) => new THREE.InstancedBufferAttribute(new Float32Array(max * n), n).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    this.a = { at: own(3), tint: own(3), how: own(4) };
    for (const [k, v] of Object.entries(this.a)) g.setAttribute(k, v);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      ...LIGHT, uniforms: { time: { value: 0 }, uDark: dark }, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 8;
  }
  begin() { this.n = 0; }
  /** kind: 0 a glow, 1 a beam upwards, 2 a pool of light on the ground. "least" is how small a glow may get on the screen. */
  add(kind: 0 | 1 | 2, p: THREE.Vector3, c: THREE.Color, size: number, strong: number, least = 0) {
    if (this.n >= this.max) return;
    const i = this.n++;
    this.a.at.setXYZ(i, p.x, p.y, p.z);
    this.a.tint.setXYZ(i, c.r, c.g, c.b);
    this.a.how.setXYZW(i, kind, size, strong, least);
  }
  done(time: number) {
    this.mesh.geometry.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    this.mesh.material.uniforms.time.value = time;
    for (const a of Object.values(this.a)) a.needsUpdate = true;
  }
}

// ---------- what they do all day ----------

interface Chat { at: Place; who: Somebody[]; speaker: Somebody | null; next: number; until: number }
type Deed = { what: 'rest' | 'walk' | 'work'; until: number } | { what: 'chat'; until: number; chat: Chat } | { what: 'tag'; until: number };

export interface Surroundings {
  land: Ground;
  town: Stands[];
  rounds: Round[];
  movers: Mover[];
  /** where people like to stand when there is no town yet */
  spots: Place[];
  /** 0 by day, 1 by night */
  lamps: number;
}

export class Crowd {
  group = new THREE.Group();
  /** Who speaks on the card. They move their lips, and the others look at them. */
  speaker: string | null = null;
  /** Called when somebody comes down from a leap. */
  onStep: (x: number, z: number, run: number) => void = () => {};
  /** figures that belong to something else, such as whoever drives the rover */
  private guests: THREE.Object3D[] = [];
  private piles = new Piles(MANY);
  private lights = new Lights(MANY * 3);
  private deeds = new Map<Somebody, Deed>();
  private chats: Chat[] = [];
  private tag: { it: Somebody; rest: number; think: number } | null = null;
  private roll = luck(41);
  private think = 0;
  private time = 0;
  private cord: Bit[] = [];

  constructor(public people: Map<string, Somebody>, private camera: THREE.Camera) {
    this.group.add(this.piles.group, this.lights.mesh);
    // Everybody takes shape just before a picture is painted, and not in every small step of time.
    const update = this.group.updateMatrixWorld.bind(this.group);
    this.group.updateMatrixWorld = force => { this.paint(); update(force); };
  }

  /** Draws a figure of makePerson, makeBiscuit or makePercival together with everybody else, which costs nothing. */
  adopt(...figures: THREE.Object3D[]) {
    for (const f of figures) {
      (f.userData.piles as THREE.Object3D).visible = false;
      this.guests.push(f);
    }
  }

  // ---------- the picture ----------

  private paint() {
    const { piles, lights } = this;
    const eye = this.camera.position;
    const at = new THREE.Vector3();
    // Whoever is outside of the picture is not drawn, but their shadow is. With a narrow view, far is near.
    const lens = this.camera as THREE.PerspectiveCamera;
    const zoom = Math.min(1.6, 0.42 / Math.tan((lens.fov * Math.PI) / 360));
    lens.updateMatrixWorld();
    const view = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().copy(lens.matrixWorld).invert().premultiply(lens.projectionMatrix));
    piles.begin();
    lights.begin();
    for (const p of this.people.values()) {
      if (!p.model.visible) continue;
      p.shape();
      p.model.updateWorldMatrix(true, false);
      const far = at.setFromMatrixPosition(p.model.matrixWorld).distanceTo(eye) / zoom;
      const d = p.doll;
      at.y += 1.2;
      piles.add(p.model.matrixWorld, d.bones, d.bits, d.face, { shades: d.shades, near: far < (p.kind === 'person' ? 14 : 26), fine: far < 30, seen: view.intersectsSphere(new THREE.Sphere(at, 2.6)), eyes: d.eyes });
      if (d.lamp) {
        const c = SIGNS[d.lamp.kind];
        at.set(0, d.lamp.y, 0).applyMatrix4(d.bones[BONE.item]).applyMatrix4(p.model.matrixWorld);
        if (d.lamp.kind === 'orange' || d.lamp.kind === 'blue') {
          lights.add(1, at, c, 0.42, 1);
          lights.add(0, at, c, 0.82, 1, 0.075);
        } else lights.add(0, at, c, d.lamp.kind === 'lamp' ? 0.95 : 2, d.lamp.kind === 'lamp' ? 0.6 : 0.9);
        at.set(at.x, p.model.position.y + 0.12, at.z);
        lights.add(2, at, c, d.lamp.kind === 'lamp' ? 2.6 : 4.6, d.lamp.kind === 'lamp' ? 0.34 : 0.5);
      }
      if (p.cable) this.cable(p, p.cable);
    }
    for (const g of this.guests) {
      let seen = true;
      let top: THREE.Object3D = g;
      for (let o: THREE.Object3D | null = g; o; o = o.parent) { seen &&= o.visible; top = o; }
      if (!seen || !(top instanceof THREE.Scene)) continue;
      const d = (g.userData as { doll: Somebody['doll'] }).doll;
      g.updateWorldMatrix(true, false);
      piles.add(g.matrixWorld, d.bones, d.bits, d.face, { shades: d.shades, eyes: d.eyes });
    }
    piles.done();
    lights.done(this.time);
  }

  /** A cable that lies on the ground between Percival and the wall. */
  private cable(p: Somebody, to: THREE.Vector3) {
    const N = 14;
    if (!this.cord.length) {
      const a = new THREE.Color('#3a2b38');
      this.cord = Array.from({ length: N }, () => ({ shape: 'soft', bone: 0, m: new THREE.Matrix4(), a, b: a, more: [0, 0.5, 0, 0], half: [0, 0.5, 0], round: [0.05, 0.05, 0.05] }));
    }
    const from = new THREE.Vector3(0, 0.25, 0.3).applyMatrix4(p.doll.bones[BONE.torso]).applyMatrix4(p.model.matrixWorld);
    const side = new THREE.Vector3(to.z - from.z, 0, from.x - to.x).multiplyScalar(0.22);
    const on = (t: number) => {
      const q = from.clone().lerp(to, t).addScaledVector(side, Math.sin(t * Math.PI * 2) * 0.5);
      q.y = Math.max(p.model.position.y + 0.06, THREE.MathUtils.lerp(from.y, to.y, t) - Math.sin(t * Math.PI) * 1.6);
      return q;
    };
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < N; i++) {
      const [a, b] = [on(i / N), on((i + 1) / N)];
      const d = b.clone().sub(a);
      this.cord[i].half = [0, d.length() / 2, 0];
      this.cord[i].m.compose(a.add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(up, d.normalize()), new THREE.Vector3(1, 1, 1));
    }
    const one = new THREE.Matrix4();
    this.piles.add(one, [one], this.cord, p.doll.face);
  }

  // ---------- every moment ----------

  move(dt: number, time: number, s: Surroundings) {
    this.time = time;
    dark.value = s.lamps;
    const all = [...this.people.values()].filter(p => p.model.visible);
    this.think -= dt;
    if (this.think <= 0) {
      this.think = 0.25;
      Somebody.town = s.town;
      this.live(all, s);
      this.glances(all, s);
    }
    this.playTag(dt, all, s);
    for (const p of all) {
      const before = Math.floor(p.steps);
      p.nightLamp = s.lamps > 0.55 && p.free && p.kind === 'person' && p.own < 0.6 && !p.look.child;
      p.move(dt, time, s.land, s.rounds, s.movers, all);
      if (p.run > 0.35 && p.kind === 'person' && Math.floor(p.steps) !== before) this.onStep(p.model.position.x, p.model.position.z, p.run);
    }
  }

  /** Chooses something to do for everybody who is free and has nothing to do. */
  private live(all: Somebody[], s: Surroundings) {
    const now = this.time;
    const night = s.lamps > 0.5;
    for (const c of this.chats) {
      c.who = c.who.filter(p => p.model.visible && p.free && (this.deeds.get(p) as { chat?: Chat } | undefined)?.chat === c);
      const here = c.who.filter(p => !p.walking);
      if (now > c.until && c.who.length) { for (const p of c.who) { this.deeds.delete(p); p.eyesOn = null; p.talks = 0; if (here.length > 1 && this.roll() < 0.4) p.do('wave', 1.2); } c.who = []; }
      this.converse(here, c);
    }
    this.chats = this.chats.filter(c => c.who.length > 0);
    // Whoever sits at a table together talks as well.
    const sits = all.filter(p => (p.pose === 'sit' || p.pose === 'eat') && !p.walking && p.kind === 'person');
    if (sits.length > 1 && !sits.some(p => p.talks > 0) && this.roll() < 0.2) {
      const p = sits[Math.floor(this.roll() * sits.length)];
      p.talks = 1.5 + this.roll() * 3;
      for (const o of sits) o.eyesOn = o === p ? sits[Math.floor(this.roll() * sits.length)] : Math.hypot(o.x - p.x, o.z - p.z) < 6 ? p : o.eyesOn;
      if (this.roll() < 0.3) sits[Math.floor(this.roll() * sits.length)].do('laugh', 1.6);
      for (const o of sits) if (o.eyesOn === o) o.eyesOn = null;
    }
    const kids = all.filter(p => p.free && p.look.child && !p.seat);
    for (const p of all) {
      if (!p.free || p.seat) { this.deeds.delete(p); continue; }
      if (p.walking) continue;
      const d = this.deeds.get(p);
      if (d && now < d.until) continue;
      if (p.pose && p.poseFor > 0 && !d) continue;
      if (p.look.child && kids.length > 1 && !night) { this.deeds.set(p, { what: 'tag', until: now + 1 }); continue; }
      this.choose(p, all, s, night);
    }
  }

  private choose(p: Somebody, all: Somebody[], s: Surroundings, night: boolean) {
    const now = this.time;
    const r = this.roll();
    const rest = (until: number, what: 'rest' | 'walk' | 'work' = 'rest') => this.deeds.set(p, { what, until });
    if (p.kind !== 'biscuit' && r < (night ? 0.65 : 0.36)) {
      // Goes to people who talk already, or to somebody who stands about.
      const near = this.chats.filter(c => c.who.length < 5 && c.until > now + 5 && Math.hypot(c.at.x - p.x, c.at.z - p.z) < 60).sort((a, b) => Math.hypot(a.at.x - p.x, a.at.z - p.z) - Math.hypot(b.at.x - p.x, b.at.z - p.z))[0];
      const c = near ?? { at: this.openPlace(p, s), who: [], speaker: null, next: 0, until: now + 16 + this.roll() * 22 };
      if (!near) this.chats.push(c);
      c.who.push(p);
      this.deeds.set(p, { what: 'chat', until: c.until + 1, chat: c });
      this.gather(c);
      if (!near) {
        const friend = all.filter(o => o !== p && o.free && !o.seat && !o.walking && o.kind !== 'biscuit' && !o.look.child && this.deeds.get(o)?.what !== 'chat').sort((a, b) => Math.hypot(a.x - c.at.x, a.z - c.at.z) - Math.hypot(b.x - c.at.x, b.z - c.at.z))[0];
        if (friend) { friend.do(''); c.who.push(friend); this.deeds.set(friend, { what: 'chat', until: c.until + 1, chat: c }); this.gather(c); }
      }
      return;
    }
    if (s.town.length && r < (night ? 0.75 : 0.82)) {
      const own = s.town.filter(b => b.id === p.look.works);
      const list = own.length && this.roll() < 0.7 ? own : s.town;
      const b = list[Math.floor(this.roll() * list.length)];
      const to = this.beside(b, s);
      rest(now + 40, 'walk');
      const box = this.roll() < 0.22 && p.kind === 'person' && !p.holds;
      if (box) p.holds = 'box';
      p.go(to.x, to.z, () => {
        if (box) p.holds = null;
        const t = 5 + this.roll() * 10;
        const { x, z } = middle(b);
        p.face(Math.abs(p.x - x) > Math.abs(p.z - z) ? x : p.x, Math.abs(p.x - x) > Math.abs(p.z - z) ? p.z : z);
        p.do('work', t);
        rest(now + 9e9, 'work');
        this.deeds.set(p, { what: 'work', until: this.time + t + 0.6 });
      });
      return;
    }
    const to = this.openPlace(p, s);
    rest(now + 40, 'walk');
    p.go(to.x, to.z, () => {
      const t = 3 + this.roll() * 5;
      p.do(this.roll() < 0.5 ? 'look' : '', t);
      this.deeds.set(p, { what: 'rest', until: this.time + t });
    });
  }

  /** Everybody who talks stands in a small ring. */
  private gather(c: Chat) {
    const n = Math.max(2, c.who.length);
    const r = 0.72 + n * 0.16;
    c.who.forEach((p, i) => {
      const a = (i / n) * Math.PI * 2 + c.at.x;
      const [x, z] = [c.at.x + Math.sin(a) * r, c.at.z + Math.cos(a) * r];
      if (Math.hypot(p.x - x, p.z - z) < 0.4 && !p.walking) return;
      p.go(x, z, () => { p.face(c.at.x, c.at.z); p.do(''); });
    });
  }
  /** One speaks, the others look at them, nod and laugh. */
  private converse(here: Somebody[], c: Chat) {
    if (here.length < 2) { if (c.speaker) c.speaker.talks = 0; c.speaker = null; return; }
    for (const p of here) {
      const want = Math.atan2(c.at.x - p.x, c.at.z - p.z);
      p.turn += Math.atan2(Math.sin(want - p.turn), Math.cos(want - p.turn)) * 0.5;
      p.eyesOn = c.speaker === p ? here[(here.indexOf(p) + 1) % here.length] : c.speaker;
      if (c.speaker !== p && !p.pose) p.do('listen', 3);
    }
    if (this.time < c.next && c.speaker && here.includes(c.speaker)) return;
    const others = here.filter(p => p !== c.speaker);
    if (c.speaker && this.roll() < 0.35) for (const p of others) p.do('laugh', 1.2 + this.roll());
    c.speaker = others[Math.floor(this.roll() * others.length)];
    const t = 2 + this.roll() * 4;
    c.speaker.do('talk', t);
    c.speaker.talks = t;
    c.next = this.time + t + 0.3;
  }

  private beside(b: Stands, s: Surroundings): Place {
    const { x, z } = middle(b);
    const all = blocks(s.town);
    for (let i = 0; i < 12; i++) {
      const a = Math.floor(this.roll() * 4);
      const along = (this.roll() - 0.5) * 9;
      const [dx, dz] = [[1, 0], [-1, 0], [0, 1], [0, -1]][a];
      const p = { x: x + dx * (SIDE + 0.35) + Math.abs(dz) * along, z: z + dz * (SIDE + 0.35) + Math.abs(dx) * along };
      if (!all.some(k => inside(p, k))) return p;
    }
    return outside({ x: x + SIDE - 0.1, z: z + SIDE - 0.1 }, all);
  }
  /** Somewhere in the open, not too far away. */
  private openPlace(p: Somebody, s: Surroundings): Place {
    if (!s.town.length) { const c = s.spots[Math.floor(this.roll() * s.spots.length)] ?? p; const a = this.roll() * 6.283; return { x: c.x + Math.cos(a) * 5 * this.roll(), z: c.z + Math.sin(a) * 5 * this.roll() }; }
    const all = blocks(s.town);
    let best: Place | null = null;
    for (let i = 0; i < 16; i++) {
      // Near the houses, because nobody likes to stand about in the desert.
      const b = middle(s.town[Math.floor(this.roll() * s.town.length)]);
      const a = this.roll() * 6.283;
      const q = { x: b.x + Math.cos(a) * (8 + this.roll() * 5), z: b.z + Math.sin(a) * (8 + this.roll() * 5) };
      if (all.some(k => inside(q, { x0: k.x0 - 1.3, x1: k.x1 + 1.3, z0: k.z0 - 1.3, z1: k.z1 + 1.3 })) || s.rounds.some(r => Math.hypot(q.x - r.x, q.z - r.z) < r.r + 1)) continue;
      if (!best || Math.hypot(q.x - p.x, q.z - p.z) < Math.hypot(best.x - p.x, best.z - p.z)) best = q;
      if (i > 8 && best) break;
    }
    return best ?? outside(p, all);
  }

  /** Children play tag, in long leaps. */
  private playTag(dt: number, all: Somebody[], s: Surroundings) {
    const kids = all.filter(p => this.deeds.get(p)?.what === 'tag' && p.free);
    if (kids.length < 2) { for (const k of kids) k.hurry = false; this.tag = null; return; }
    for (const k of kids) { k.hurry = true; (this.deeds.get(k) as Deed).until = this.time + 1; }
    if (!this.tag || !kids.includes(this.tag.it)) this.tag = { it: kids[Math.floor(this.roll() * kids.length)], rest: 1, think: 0 };
    const t = this.tag;
    t.rest -= dt;
    t.think -= dt;
    const prey = kids.filter(k => k !== t.it).sort((a, b) => Math.hypot(a.x - t.it.x, a.z - t.it.z) - Math.hypot(b.x - t.it.x, b.z - t.it.z))[0];
    const gap = Math.hypot(prey.x - t.it.x, prey.z - t.it.z);
    if (t.rest <= 0 && gap < 1.15) {
      // Caught. The other one laughs, and then it starts again.
      const was = t.it;
      t.it = prey;
      t.rest = 1.9;
      was.dash(was.x, was.z);
      prey.dash(prey.x, prey.z);
      was.do('cheer', 1.3);
      prey.do('laugh', 1.5);
      return;
    }
    if (t.think > 0) return;
    t.think = 0.22;
    const walls = blocks(s.town);
    const mid = kids.reduce((m, k) => ({ x: m.x + k.x / kids.length, z: m.z + k.z / kids.length }), { x: 0, z: 0 });
    for (const k of kids) {
      const hunts = k === t.it;
      if (hunts && t.rest > 0) continue;
      const other = hunts ? prey : t.it;
      let [dx, dz] = hunts ? [other.x - k.x, other.z - k.z] : [k.x - other.x, k.z - other.z];
      const d = Math.hypot(dx, dz) || 1;
      if (!hunts && d > 9) { k.eyesOn = other; if (!k.walking && this.roll() < 0.1) k.do('wave', 1); continue; }
      [dx, dz] = [dx / d, dz / d];
      if (!hunts) {
        // Away, in a bow, and never too far from the others.
        const bow = Math.sin(this.time * 0.9 + k.own * 30) * 0.9;
        const home = clamp((Math.hypot(k.x - mid.x, k.z - mid.z) - 6) / 8);
        [dx, dz] = [dx + dz * bow + ((mid.x - k.x) / 10) * home * 2, dz - dx * bow + ((mid.z - k.z) / 10) * home * 2];
      }
      const far = hunts ? Math.max(1, d) : 5;
      const l = Math.hypot(dx, dz) || 1;
      for (let i = 0; i < 9; i++) {
        const a = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.4;
        const q = { x: k.x + ((dx * Math.cos(a) - dz * Math.sin(a)) / l) * far, z: k.z + ((dz * Math.cos(a) + dx * Math.sin(a)) / l) * far };
        if (clear(k, q, walls) && !s.rounds.some(r => Math.hypot(q.x - r.x, q.z - r.z) < r.r)) { k.dash(q.x, q.z); break; }
      }
    }
  }

  /** Where everybody looks: at whoever speaks, at what drives past, at the player. */
  private glances(all: Somebody[], s: Surroundings) {
    const says = this.speaker ? this.people.get(this.speaker) : undefined;
    if (says?.model.visible) says.talks = Math.max(says.talks, 0.4);
    for (const p of all) {
      p.glance = null;
      if (says && says !== p && says.model.visible && Math.hypot(says.x - p.x, says.z - p.z) < 26) { p.glance = { x: says.model.position.x, z: says.model.position.z }; continue; }
      if (p.pose === 'work' || p.pose === 'eat' || p.pose === 'look') continue;
      for (const m of s.movers) {
        const d = Math.hypot(m.x - p.x, m.z - p.z);
        const v = Math.hypot(m.vx, m.vz);
        if (d < 5 || (d < 24 && v > 2.5)) { p.glance = { x: m.x, z: m.z }; break; }
      }
    }
  }
}
