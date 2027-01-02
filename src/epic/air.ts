// Sky, haze and the great shadows of the land. Every material in the picture goes through "weather", so that near and far always fit together.
import * as THREE from 'three';
import type { Relief } from './relief';

/** One kind of light. Colours are light, not paint, so they may be brighter than one. */
export interface Light {
  /** how high the sun stands and where, in degrees */
  high: number; turn: number;
  sun: [number, number, number]; power: number;
  zenith: [number, number, number]; horizon: [number, number, number]; glow: [number, number, number];
  /** light from the sky and back from the ground */
  sky: [number, number, number]; ground: [number, number, number]; fill: number;
  /** how far one sees, in metres, and how high the haze reaches */
  clear: number; haze: number;
  light: number; stars: number;
}
export const LIGHTS: Record<string, Light> = {
  // A late afternoon. The sun is low enough for long shadows, and dust makes it golden.
  late: {
    high: 13, turn: 232, sun: [1, 0.82, 0.63], power: 15, zenith: [0.33, 0.275, 0.235], horizon: [0.76, 0.565, 0.395], glow: [1.0, 0.78, 0.55],
    sky: [0.46, 0.42, 0.44], ground: [0.42, 0.24, 0.15], fill: 0.95, clear: 27000, haze: 2300, light: 1.0, stars: 0,
  },
  // The evening of the landing: low sun from the side, so that every cliff throws a long shadow.
  evening: {
    high: 12, turn: 200, sun: [1, 0.83, 0.64], power: 14.5, zenith: [0.3, 0.25, 0.215], horizon: [0.74, 0.55, 0.385], glow: [1.0, 0.78, 0.55],
    sky: [0.46, 0.42, 0.44], ground: [0.42, 0.24, 0.15], fill: 0.95, clear: 27000, haze: 2300, light: 1.0, stars: 0,
  },
  noon: {
    high: 44, turn: 205, sun: [1, 0.9, 0.78], power: 5.6, zenith: [0.34, 0.25, 0.19], horizon: [0.92, 0.68, 0.48], glow: [0.7, 0.6, 0.5],
    sky: [0.62, 0.52, 0.46], ground: [0.42, 0.24, 0.15], fill: 1.0, clear: 19000, haze: 2600, light: 0.86, stars: 0,
  },
  // On Mars the sky turns blue around the sun when it goes down.
  dusk: {
    high: 2.2, turn: 214, sun: [0.72, 0.82, 1], power: 1.9, zenith: [0.035, 0.036, 0.05], horizon: [0.2, 0.165, 0.155], glow: [0.42, 0.66, 1.0],
    sky: [0.25, 0.3, 0.42], ground: [0.13, 0.085, 0.07], fill: 0.5, clear: 13000, haze: 2000, light: 1.35, stars: 0.35,
  },
  // The sun comes up on the other side, small and white, in a blue glow.
  dawn: {
    high: 5.6, turn: 30, sun: [0.9, 0.92, 1], power: 7, zenith: [0.06, 0.062, 0.085], horizon: [0.36, 0.29, 0.255], glow: [0.5, 0.72, 1.0],
    sky: [0.3, 0.33, 0.42], ground: [0.2, 0.125, 0.095], fill: 0.62, clear: 15000, haze: 2000, light: 1.15, stars: 0.1,
  },
  night: {
    high: 24, turn: 120, sun: [0.55, 0.7, 1], power: 1.1, zenith: [0.005, 0.007, 0.014], horizon: [0.024, 0.029, 0.043], glow: [0.01, 0.015, 0.025],
    sky: [0.16, 0.22, 0.38], ground: [0.05, 0.04, 0.05], fill: 0.85, clear: 9000, haze: 1800, light: 1.5, stars: 1,
  },
  // The same evening from so high that the sky is nearly black.
  above: {
    high: 12, turn: 200, sun: [1, 0.84, 0.68], power: 8.5, zenith: [0.005, 0.005, 0.008], horizon: [0.27, 0.185, 0.13], glow: [0.4, 0.29, 0.2],
    sky: [0.14, 0.125, 0.14], ground: [0.3, 0.17, 0.11], fill: 0.5, clear: 11000, haze: 2100, light: 0.8, stars: 0.7,
  },
  // Outside everything. Only the planet gives some light back.
  space: {
    high: 20, turn: 160, sun: [1, 0.94, 0.86], power: 11, zenith: [0.002, 0.002, 0.003], horizon: [0.1, 0.055, 0.03], glow: [0, 0, 0],
    sky: [0.2, 0.13, 0.09], ground: [0.5, 0.28, 0.16], fill: 0.7, clear: 1e9, haze: 2100, light: 1, stars: 1,
  },
  // High above everything, where the sky is black.
  high: {
    high: 15, turn: 118, sun: [1, 0.86, 0.7], power: 13, zenith: [0.012, 0.012, 0.018], horizon: [0.42, 0.3, 0.215], glow: [0.55, 0.42, 0.31],
    sky: [0.3, 0.27, 0.28], ground: [0.5, 0.3, 0.2], fill: 0.8, clear: 11500, haze: 2100, light: 0.82, stars: 0.5,
  },
};

export function sunOf(l: Light, to = new THREE.Vector3()) { const [e, a] = [(l.high * Math.PI) / 180, (l.turn * Math.PI) / 180]; return to.set(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)); }
const V3 = () => ({ value: new THREE.Vector3() });
export const U = {
  uSunDir: V3(), uSunCol: V3(), uZenith: V3(), uHorizon: V3(), uGlow: V3(), uHaze: { value: new THREE.Vector4(1 / 15000, 1 / 2300, 0, 0) }, uStars: { value: 0 },
  uLand: { value: null as THREE.Texture | null }, uTime: { value: 0 }, uSkyCol: V3(), uMirror: { value: 0 }, uHigh: { value: 0 }, uLate: { value: 0 }, uSteps: { value: 44 },
};

export const AIR = /* glsl */`
  uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uZenith; uniform vec3 uHorizon; uniform vec3 uGlow; uniform vec3 uSkyCol; uniform vec4 uHaze; uniform float uStars; uniform float uTime; uniform sampler2D uLand; uniform float uHigh; uniform float uLate;
  float hg(float c, float g) { float k = 1.0 + g * g - 2.0 * g * c; return (1.0 - g * g) / (k * sqrt(k)) * 0.0796; }
  vec3 skyAt(vec3 d) {
    float y = max(d.y, 0.0); float c = dot(d, uSunDir);
    vec3 col = mix(uZenith, uHorizon, exp(-y * 5.2) * 0.86 + 0.14 * exp(-y * 1.5));
    float low = exp(-y * 3.0);
    col += uGlow * (hg(c, 0.62) * (0.5 + 0.9 * low) + hg(c, 0.88) * 0.42 + hg(c, 0.985) * 0.02);
    // Away from the sun the dust gives less light back.
    return col * (0.8 + 0.2 * c * c + 0.12 * c);
  }
  /** x: how much light arrives from there, 0 to 1 */
  float hazeTo(vec3 from, vec3 to, float extra) {
    float l = length(to - from); float a = from.y * uHaze.y; float b = to.y * uHaze.y; float k = b - a;
    float mean = abs(k) < 0.001 ? exp(-a) : (exp(-a) - exp(-b)) / k;
    return exp(-l * uHaze.x * mean * extra);
  }
  vec3 through(vec3 c, vec3 at, vec3 eye) {
    vec3 d = at - eye; float l = length(d); d /= max(l, 0.001);
    vec3 t = vec3(hazeTo(eye, at, 0.9), hazeTo(eye, at, 1.0), hazeTo(eye, at, 1.16));
    vec3 s = normalize(vec3(d.x, max(d.y, 0.0) * 0.6 + 0.02, d.z));
    vec3 inside = skyAt(s) * 0.94;
    // Haze that lies in the shadow of a wall shines less.
    return c * t + inside * (1.0 - t);
  }
  /** red: does the sun reach this place of the great land? green: how much sky it sees. blue: loose sand */
  vec4 landAt(vec3 p) { vec4 l = texture2D(uLand, p.xz / 36000.0 + 0.5); l.r = mix(l.r, l.a, step(0.5, uLate)); return l; }
`;

type Shader = THREE.WebGLProgramParametersWithUniforms;
const swap = (s: string, a: string, b: string) => { if (!s.includes(a)) throw new Error(`The shader has no "${a.slice(0, 60)}"`); return s.replace(a, b); };
/** Puts a material into this air. "more" may change the shader before. */
export function weather<T extends THREE.Material>(m: T, more?: (s: Shader) => void, key = ''): T {
  m.onBeforeCompile = (s: Shader) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = swap(s.vertexShader, '#include <common>', '#include <common>\nvarying vec3 vAt;');
    s.vertexShader = swap(s.vertexShader, '#include <project_vertex>', `#include <project_vertex>
      vec4 atW = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        atW = instanceMatrix * atW;
      #endif
      vAt = (modelMatrix * atW).xyz;`);
    s.fragmentShader = swap(s.fragmentShader, '#include <common>', `#include <common>\nvarying vec3 vAt;\n${AIR}`);
    if (s.fragmentShader.includes('#include <lights_fragment_begin>')) {
      const chunk = THREE.ShaderChunk.lights_fragment_begin;
      s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', `vec4 land = landAt(vAt);\n${swap(chunk, 'getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= smoothstep(0.0, 1.0, max(land.r, max(uHigh, smoothstep(900.0, 1700.0, vAt.y))));')}`);
    }
    s.fragmentShader = swap(s.fragmentShader, '#include <fog_fragment>', 'gl_FragColor.rgb = through(gl_FragColor.rgb, vAt, cameraPosition);');
    more?.(s);
  };
  m.customProgramCacheKey = () => `air${key}`;
  return m;
}
export { swap };

const SKY_V = 'varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }';
const SKY_F = /* glsl */`
  varying vec3 vDir; uniform float uMirror; ${AIR}
  float h3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h3(vec3(i, 1.0)), h3(vec3(i + vec2(1, 0), 1.0)), f.x), mix(h3(vec3(i + vec2(0, 1), 1.0)), h3(vec3(i + vec2(1, 1), 1.0)), f.x), f.y); }
  float cloud(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += n2(p) * a; p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1; a *= 0.5; } return s; }
  void main(){
    vec3 d = normalize(vDir);
    vec3 c = skyAt(normalize(vec3(d.x, max(d.y, 0.0), d.z)));
    if (d.y > 0.0) {
      // Thin high clouds of ice, drawn out by the wind.
      vec2 q = d.xz / (d.y + 0.09); q = mat2(0.8, -0.6, 0.6, 0.8) * q;
      float k = smoothstep(0.46, 0.86, cloud(q * vec2(0.55, 2.3) + cloud(q * 1.3) * 0.9)) * smoothstep(0.02, 0.2, d.y);
      c += k * (0.25 * uHorizon + uGlow * hg(dot(d, uSunDir), 0.6) * 1.1) * 0.5 * (1.0 - uStars);
      if (uStars > 0.0) {
        vec3 g = d * 210.0; vec3 i = floor(g); float r = h3(i);
        float s = smoothstep(0.988, 1.0, r) * smoothstep(0.42, 0.06, length(fract(g) - 0.5)) * (0.3 + 3.0 * pow(h3(i + 7.0), 6.0));
        float way = pow(max(0.0, 1.0 - abs(dot(d, normalize(vec3(0.35, 0.42, -0.84)))) * 2.6), 2.0);
        c += uStars * smoothstep(0.0, 0.25, d.y) * (s * mix(vec3(1.0, 0.85, 0.7), vec3(0.75, 0.86, 1.0), h3(i + 3.0)) + way * vec3(0.012, 0.013, 0.02) * (0.4 + 1.3 * cloud(d.xy * 7.0 + d.z * 5.0)));
      }
    }
    float a = acos(clamp(dot(d, uSunDir), -1.0, 1.0));
    // What mirrors see: no sun, because its light is counted already, and the lit ground below.
    if (uMirror > 0.0) { c = min(c, vec3(4.0)); float dn = smoothstep(0.015, -0.03, d.y); vec3 land = vec3(0.36, 0.2, 0.115) * (uSunCol * uMirror * max(uSunDir.y, 0.0) * 0.318 + uSkyCol); c = mix(c, mix(skyAt(normalize(vec3(d.x, 0.0, d.z))) * 0.8, land, smoothstep(0.0, 0.16, -d.y)), dn); }
    else c += uSunCol * smoothstep(0.0062, 0.0046, a) * 60.0 * step(0.0, d.y) * (1.0 - step(0.9, uStars));
    gl_FragColor = vec4(c, 1.0);
  }`;

export class Air {
  sky: THREE.Mesh;
  sun = new THREE.DirectionalLight('#fff', 4);
  light!: Light;
  /** how wide the fine shadows reach around "at" */
  wide = 60;
  at = new THREE.Vector3();
  private land: THREE.DataTexture;
  private pmrem: THREE.PMREMGenerator;
  private mirror?: THREE.WebGLRenderTarget;
  constructor(private relief: Relief, private scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), new THREE.ShaderMaterial({ vertexShader: SKY_V, fragmentShader: SKY_F, uniforms: U, side: THREE.BackSide, depthWrite: false, fog: false }));
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -1;
    const s = this.sun;
    s.castShadow = true;
    s.shadow.mapSize.set(4096, 4096);
    s.shadow.camera.near = 10;
    s.shadow.camera.far = 1400;
    s.shadow.bias = -0.0004;
    s.shadow.normalBias = 0.05;
    s.shadow.radius = 2;
    scene.add(this.sky, s, s.target);
    this.land = new THREE.DataTexture(new Uint8Array(1024 * 1024 * 4), 1024, 1024, THREE.RGBAFormat);
    this.land.magFilter = this.land.minFilter = THREE.LinearFilter;
    this.land.wrapS = this.land.wrapT = THREE.MirroredRepeatWrapping;
    U.uLand.value = this.land;
  }
  private tones(l: Light) {
    this.light = l;
    U.uSunCol.value.fromArray(l.sun);
    U.uZenith.value.fromArray(l.zenith);
    U.uHorizon.value.fromArray(l.horizon);
    U.uGlow.value.fromArray(l.glow);
    U.uSkyCol.value.fromArray(l.sky).multiplyScalar(l.fill);
    U.uHaze.value.set(1 / l.clear, 1 / l.haze, 0, 0);
    U.uStars.value = l.stars;
    this.sun.color.setRGB(...l.sun);
    this.sun.intensity = l.power;
  }
  private was = '';
  /** One light turns into another, 0 to 1. The sun of the first one fades, and then the moons take over. "lit" says which places each of them reaches. */
  blend(a: Light, b: Light, t: number, lit?: [Uint8Array, Uint8Array]) {
    const late = t > 0.5;
    const m = (x: number, y: number) => x + (y - x) * t;
    const v = (x: [number, number, number], y: [number, number, number]) => x.map((q, i) => m(q, y[i])) as [number, number, number];
    const one = late ? b : a;
    this.tones({ high: one.high, turn: one.turn, sun: one.sun, power: one.power * Math.abs(1 - 2 * t), zenith: v(a.zenith, b.zenith), horizon: v(a.horizon, b.horizon), glow: v(a.glow, b.glow), sky: v(a.sky, b.sky), ground: v(a.ground, b.ground), fill: m(a.fill, b.fill), clear: m(a.clear, b.clear), haze: m(a.haze, b.haze), light: m(a.light, b.light), stars: m(a.stars, b.stars) });
    sunOf(one, U.uSunDir.value);
    U.uLate.value = t;
    if (lit) {
      this.relief.setLit(lit[0]);
      const d = this.land.image.data as Uint8Array;
      d.set(this.relief.paint());
      for (let i = 0; i < lit[1].length; i++) d[i * 4 + 3] = lit[1][i];
      this.land.needsUpdate = true;
    }
    const step = `${Math.round(a.high)} ${Math.round(b.high)} ${Math.round(t * 24)}`;
    if (step !== this.was) { this.was = step; this.reflect(); }
  }
  /** Two lights of the same sun: only the air between them changes. */
  fade(a: Light, b: Light, t: number) {
    const m = (x: number, y: number) => x + (y - x) * t;
    const o = {} as Record<string, unknown>;
    for (const k of Object.keys(a) as (keyof Light)[]) { const [x, y] = [a[k], b[k]]; o[k] = typeof x === 'number' ? m(x, y as number) : (x as number[]).map((q, i) => m(q, (y as number[])[i])); }
    this.tones(o as unknown as Light);
    sunOf(this.light, U.uSunDir.value);
    const step = `fade ${a.zenith} ${Math.round(t * 16)}`;
    if (step !== this.was) { this.was = step; this.reflect(); }
  }
  /** The light from all sides is taken from the sky itself. */
  private reflect() {
    const l = this.light;
    this.around ??= new THREE.Scene();
    if (!this.around.children.length) { const dome = this.sky.clone(); dome.scale.setScalar(50); this.around.add(dome); }
    U.uMirror.value = l.power;
    const old = this.mirror;
    this.mirror = this.pmrem.fromScene(this.around, 0, 1, 200);
    U.uMirror.value = 0;
    this.scene.environment = this.mirror.texture;
    this.scene.environmentIntensity = l.fill;
    old?.dispose();
  }
  private around?: THREE.Scene;
  set(l: Light, lit?: Uint8Array) {
    this.was = '';
    U.uLate.value = 0;
    const d = sunOf(l, U.uSunDir.value);
    this.tones(l);
    if (lit) this.relief.setLit(lit); else this.relief.sun(d);
    this.land.image.data!.set(this.relief.paint());
    this.land.needsUpdate = true;
    this.reflect();
  }
  /** Puts the fine shadows around a place. */
  follow(at: THREE.Vector3, wide = this.wide) {
    this.at.copy(at);
    this.wide = wide;
    const s = this.sun;
    // The shadow picture moves in whole points, or its edges would crawl.
    const d = U.uSunDir.value;
    const right = new THREE.Vector3(d.z, 0, -d.x).normalize();
    const up = new THREE.Vector3().crossVectors(d, right);
    const point = (wide * 2) / s.shadow.mapSize.x;
    const p = at.clone();
    for (const e of [right, up]) { const k = p.dot(e); p.addScaledVector(e, Math.round(k / point) * point - k); }
    s.target.position.copy(p);
    s.position.copy(p).addScaledVector(d, 700);
    const c = s.shadow.camera;
    c.left = c.bottom = -wide;
    c.right = c.top = wide;
    c.updateProjectionMatrix();
    s.shadow.normalBias = Math.max(0.007, wide / 1400);
    s.shadow.bias = -0.00012;
  }
}
