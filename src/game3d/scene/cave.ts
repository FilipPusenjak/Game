// What the cave looks like: rock that is grown out of the same shapes that the feet feel, blue crystals, a warm lake that glows from below,
// and everything that the breath carries along. All light in here is painted by the rock itself, so nothing has to be added to the scene.
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { clamp, luck, mix, noise, smooth } from '../rules/noise';
import { alongLine, COLUMNS, DEEP, groundAt, HALL, LAKE, PASSAGE, SEAT, TABLE, type Cave, type Stone } from '../rules/cave';
import { V, type World } from '../world';
import type { Stage } from './stage';
import { AIR } from './air';
import { Lights } from './lights';
import { spots } from './sand';

/** What the story says about the light. Everything from 0 to 1, unless something else is said. */
export interface CaveNow {
  /** how far the light of the crystals has spread from the first one, in metres */
  wave: number;
  lake: number;
  /** warm light from the throat, and how high it has climbed in the chimney */
  ember: number; climbs: number;
  /** how strongly it breathes, and how much glitter flies */
  blows: number;
  /** warm light in the cracks of the floor: a little before it breathes out, and all of it while it does */
  hot: number;
  /** the lamp on the chest */
  lamp: number;
  /** daylight from the opening, and what colour it has */
  day: number; dayColor: THREE.Color;
  /** the second visit: no light of its own, grey and blue */
  cold: number;
  /** how much the water moves */
  ripple: number;
  /** the slow rain of light */
  rain: number;
}
const CELL = 0.7;
const BLOCK = 4;
/** So many rows of crystals climb up the walls of the hall. */
const RIBS = 11;

// ---------- the rock ----------

const COMMON = `
  uniform vec3 uMe; uniform vec4 uNow; uniform vec4 uMore; uniform vec3 uFirst; uniform vec3 uBase; uniform float time;
  /* uNow: wave, lake, ember, climbs   uMore: lamp, day, cold, blows */
  float reveals(vec3 p) { return 1.0 - smoothstep(uNow.x - 7.0, uNow.x, distance(p, uFirst)); }`;
const ROCK = {
  vertexShader: `
    attribute vec3 lit; varying vec3 vP; varying vec3 vN; varying vec3 vLit;
    void main(){ vec4 p = modelMatrix * vec4(position, 1.0); vP = p.xyz; vN = mat3(modelMatrix) * normal; vLit = lit; gl_Position = projectionMatrix * viewMatrix * p; }`,
  fragmentShader: `
    varying vec3 vP; varying vec3 vN; varying vec3 vLit; uniform sampler2D map; uniform vec3 uLamp; uniform vec3 uLampTo; uniform vec3 uDay; uniform vec3 uFog; uniform vec4 uLake; uniform float uHot; uniform vec4 uNext; uniform float uNextK;
    ${COMMON}
    void main(){
      vec3 n = normalize(vN); vec3 h = vP - uBase;
      vec3 w = pow(abs(n), vec3(4.0)); w /= w.x + w.y + w.z;
      vec4 big = texture2D(map, h.xz / 23.0) * w.y + texture2D(map, h.zy / 23.0) * w.x + texture2D(map, h.xy / 23.0) * w.z;
      vec4 fine = texture2D(map, h.xz / 5.3) * w.y + texture2D(map, h.zy / 5.3) * w.x + texture2D(map, h.xy / 5.3) * w.z;
      float level = smoothstep(0.72, 0.9, n.y);
      // Small dents, worked out from how the picture changes from one point to the next.
      float dent = (big.r * 1.2 + fine.r * 0.42 + fine.g * 0.1) * mix(1.0, 0.35, level);
      vec3 px = dFdx(vP); vec3 py = dFdy(vP); vec3 r1 = cross(py, n); vec3 r2 = cross(n, px); float det = dot(px, r1);
      float far = distance(vP, cameraPosition);
      vec3 b = normalize(abs(det) * n - sign(det) * (dFdx(dent) * r1 + dFdy(dent) * r2) * 0.62);
      // Layers in the walls, and sand on everything flat.
      float layer = 0.5 + 0.5 * sin(h.y * 2.1 + big.r * 9.0 + sin(h.x * 0.13) * 2.0);
      vec3 wall = mix(vec3(0.19, 0.085, 0.07), vec3(0.42, 0.2, 0.14), 0.25 + 0.5 * big.b + 0.35 * smoothstep(0.25, 0.9, layer) - 0.2 * fine.r);
      // In the chimney the rock has the red and pale layers that one knows from the canyon.
      float up = h.y + (big.r - 0.5) * 2.4 + sin(atan(h.z, h.x) * 2.0) * 0.5;
      float pale = smoothstep(0.55, 0.75, 0.5 + 0.3 * sin(up * 1.35) + 0.3 * sin(up * 0.47 + 1.0) + 0.16 * sin(up * 3.1));
      wall = mix(wall, mix(vec3(0.36, 0.1, 0.07), vec3(0.72, 0.45, 0.32), pale) * (0.75 + 0.4 * big.b), smoothstep(17.0, 12.5, length(h.xz)));
      vec3 sand = mix(vec3(0.5, 0.255, 0.165), vec3(0.62, 0.345, 0.225), fine.g * 0.6 + big.r * 0.4);
      vec3 paint = mix(wall, sand, level);
      // Round the lake the stone is paler, and takes the colour of whatever shines on it.
      paint = mix(paint, vec3(0.5, 0.46, 0.5) * (0.35 + 0.5 * big.b + 0.35 * fine.r) * mix(1.0, 1.25, level), smoothstep(-46.0, -26.0, h.x) * 0.72);
      // The flat stone at the shore is washed white by the salt.
      paint = mix(paint, vec3(0.86, 0.84, 0.8) * (0.72 + 0.3 * big.b + 0.16 * fine.r) * (0.9 + 0.1 * sin(h.y * 26.0 + big.r * 12.0)), vLit.z);
      // Close to the water everything is wet.
      vec2 e = (vP.xz - uLake.xy) / uLake.zw; float shore = length(e);
      float wet = (1.0 - smoothstep(0.9, 1.06, shore + (fine.r - 0.5) * 0.12)) * (1.0 - smoothstep(0.1, 0.9, h.y));
      paint *= 1.0 - 0.45 * wet;
      float ao = vLit.x;
      float on = reveals(vP);
      float breath = uMore.w;
      // Crystals: their light was measured for every corner when the cave was made.
      vec3 blue = mix(vec3(0.03, 0.13, 0.85), vec3(0.16, 0.5, 1.0), smoothstep(0.15, 1.5, vLit.y));
      vec3 light = blue * vLit.y * on * (2.1 + 0.6 * breath) * (0.72 + 0.28 * dot(b, vec3(0.0, 0.5, 0.0)) + 0.35 * (dot(b, n) - 0.9));
      // The lake shines from below, and the light of the water dances on the walls.
      vec2 c = e / max(shore, 1.0) * uLake.zw * 0.62;
      vec3 l = vec3(uLake.x + c.x - vP.x, uBase.y - 1.2 - vP.y, uLake.y + c.y - vP.z); float d2 = dot(l, l); l /= sqrt(d2);
      float nl = clamp(dot(b, l) * 0.72 + 0.28, 0.0, 1.0);
      float dance = texture2D(map, h.xz * 0.045 + h.y * 0.031 + vec2(time * 0.011, -time * 0.008)).b + texture2D(map, h.xz * 0.061 - h.y * 0.05 - vec2(time * 0.009, time * 0.012)).b;
      dance = smoothstep(0.16, 0.0, abs(dance - 1.0)) * smoothstep(1.5, 7.0, h.y) * (1.0 - level);
      light += vec3(0.1, 0.86, 0.76) * nl * (150.0 / (d2 + 95.0)) * uNow.y * (0.85 + 0.25 * breath + dance * 1.1) * (1.0 - 0.6 * smoothstep(0.9, 0.5, shore));
      // Warm light out of the throat. It climbs up the chimney.
      float axis = length(h.xz); vec3 t = vec3(-h.x, -1.5 - h.y, -h.z); float td = dot(t, t);
      float there = smoothstep(18.0, 11.0, axis);
      float rises = there * smoothstep(8.0, 26.0, uNow.w) * smoothstep(uNow.w + 5.0, uNow.w - 9.0, h.y) * (0.3 + 0.7 * exp(-max(0.0, h.y) * 0.1)) * (0.45 + 1.0 * breath);
      light += vec3(1.0, 0.42, 0.13) * uNow.z * (clamp(dot(b, normalize(t)) * 0.7 + 0.3, 0.0, 1.0) * 60.0 / (td + 50.0) + rises * (0.05 + 1.5 * max(0.0, 0.22 - b.y)) * (0.3 + 0.7 * vLit.x));
      // Daylight: from the crack down the chimney, and from a hole over the place where one climbs in.
      float top = there * smoothstep(21.0, 42.0, h.y);
      float onTop = there * smoothstep(0.45, 0.95, b.y) * (0.2 + 0.8 * smoothstep(8.0, 34.0, h.y));
      float hole = exp(-dot(h.xz - vec2(-138.0, -40.0), h.xz - vec2(-138.0, -40.0)) / 46.0) * smoothstep(-0.55, 0.9, b.y);
      vec2 o2 = h.xz - vec2(-93.0, -40.0);
      float hole2 = (exp(-dot(o2, o2) / 20.0) * 1.7 * smoothstep(0.2, 0.9, b.y) + exp(-dot(o2, o2) / 130.0) * (0.3 + 0.7 * smoothstep(-0.4, 0.9, b.y)) * 0.55) * smoothstep(40.0, 10.0, abs(h.y - 14.0));
      light += uDay * uMore.y * hole2 * vec3(0.9, 1.0, 1.25);
      light += uDay * uMore.y * (top * top * (0.12 + 1.9 * max(0.0, dot(b, normalize(vec3(-0.62, 0.55, 0.5))))) * 1.2 + onTop * 1.0 + hole * 2.4 + 0.05 * smoothstep(-96.0, -134.0, h.x));
      // The second visit: a little grey light from above, without a place where it comes from.
      light += mix(vec3(0.05, 0.075, 0.11), vec3(0.3, 0.42, 0.56), 0.5 + 0.5 * b.y) * uMore.z * (0.5 + 0.5 * smoothstep(30.0, 8.0, axis));
      // The lamp on the chest
      vec3 o = vP - uLamp; float od = length(o); o /= od;
      float cone = smoothstep(0.8, 0.965, dot(o, uLampTo));
      light += vec3(1.0, 0.8, 0.52) * uMore.x * max(0.0, dot(b, -o) * 0.85 + 0.15) * (cone * 2.7 / (1.0 + od * od * 0.011) + 0.5 / (1.0 + od * od * 0.16));
      // In the first rooms the shade is blue, and the warm air shows in the cracks of the floor.
      float way = max(smoothstep(-34.0, -60.0, h.x), there * 0.9);
      light += vec3(0.045, 0.1, 0.34) * (1.0 + 0.5 * smoothstep(5.0, 16.0, h.y) * smoothstep(34.0, 22.0, h.y)) * there * (0.55 + 0.45 * vLit.x) * (0.7 + 0.5 * dot(b, n)) * uMore.y;
      light += vec3(0.022, 0.034, 0.085) * way * (0.6 + 0.5 * b.y) * (1.0 - uMore.z) * smoothstep(-70.0, -84.0, h.x) + vec3(0.004, 0.006, 0.012);
      float hot = uHot * (1.0 - uMore.z);
      light += vec3(1.0, 0.4, 0.12) * hot * way * (0.1 + 0.42 * (1.0 - level) * (0.6 - 0.4 * b.y) * mix(exp(-max(0.0, h.y - 5.0) * 0.07), 0.8, there)) * mix(1.0, mix(0.45, 0.9, there), smoothstep(-78.0, -66.0, h.x));
      vec3 col = paint * light * mix(0.22, 1.0, ao) * mix(1.0, 0.8 + 0.2 * fine.a, level);
      col += vec3(1.0, 0.36, 0.09) * hot * way * level * (smoothstep(0.2, 0.0, big.a) * 1.1 + smoothstep(0.26, 0.0, fine.a) * smoothstep(0.52, 0.8, big.r) * 0.7) * exp(-far * 0.02);
      // The next step glows along its edge, so that one always knows where to go.
      vec2 nq = vec2(length(h.xz - uNext.xy) - uNext.w, h.y - uNext.z);
      float over = smoothstep(0.9, 0.2, abs(nq.y)) * smoothstep(0.7, -0.4, nq.x) * level;
      float rim = smoothstep(1.1, 0.0, abs(nq.x + 0.3)) * smoothstep(1.3, 0.1, abs(nq.y + 0.3));
      col += vec3(1.0, 0.44, 0.12) * uNextK * (over * (0.06 + smoothstep(0.22, 0.0, big.a) * 1.0 + smoothstep(0.26, 0.0, fine.a) * 0.35) + rim * (0.16 + 0.3 * fine.g));
      // A wet edge that shines
      vec3 back = normalize(cameraPosition - vP);
      col += vec3(0.1, 0.9, 0.8) * wet * uNow.y * 0.16 * pow(1.0 - max(0.0, dot(back, n)), 3.0);
      col += blue * on * vLit.y * pow(1.0 - max(0.0, dot(back, b)), 4.0) * 0.16;
      // Whoever jumps sees the own shadow under the feet, and knows where one will land.
      float under = uMe.y - vP.y;
      float mine = 1.0 - smoothstep(0.22, 0.75 + clamp(under, 0.0, 9.0) * 0.05, distance(vP.xz, uMe.xz));
      col *= 1.0 - mine * step(-0.3, under) * level * mix(0.72, 0.4, clamp(under / 9.0, 0.0, 1.0));
      vec3 air = uFog * (0.35 * on + 0.65 * uNow.y * smoothstep(60.0, 0.0, distance(vP.xz, uLake.xy)) + uMore.z * 2.2);
      col = mix(col, air, 1.0 - exp(-far * mix(0.006, 0.011, uMore.z)));
      gl_FragColor = vec4(col, 1.0);
    }`,
};

// ---------- crystals ----------

const CRYSTAL = {
  vertexShader: `
    attribute vec4 own; attribute float rung; attribute vec3 bar; varying vec3 vBar; varying vec3 vP; varying vec3 vN; varying vec4 vOwn; varying float vUp; varying vec3 vAt; varying float vRung;
    void main(){
      vec4 p = modelMatrix * instanceMatrix * vec4(position, 1.0); vP = p.xyz; vUp = position.y; vBar = bar; vOwn = own; vRung = rung;
      vAt = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
      mat3 m = mat3(instanceMatrix); vN = normalize(m * (normal / vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2]))));
      gl_Position = projectionMatrix * viewMatrix * p;
    }`,
  fragmentShader: `
    varying vec3 vBar; varying vec3 vP; varying vec3 vN; varying vec4 vOwn; varying float vUp; varying vec3 vAt; varying float vRung; uniform sampler2D map; uniform vec3 uFog; uniform vec3 uLamp; uniform vec4 uLake;
    ${COMMON}
    void main(){
      vec3 n = normalize(vN); vec3 back = normalize(cameraPosition - vP); float far = distance(vP, cameraPosition);
      float edge = pow(1.0 - abs(dot(n, back)), 2.2);
      float on = reveals(vAt);
      // Each one flares up for a moment when the light gets to it.
      float flare = on * (1.0 - smoothstep(6.0, 15.0, uNow.x - distance(vAt, uFirst))) * step(uNow.x, 130.0);
      float streak = texture2D(map, vec2(vUp * 0.16 + vOwn.x, dot(n.xz, vec2(0.7, 0.3)) * 0.4 + vOwn.x * 3.0)).b;
      // Every side is a little lighter or darker than the next one, and between them runs a fine bright edge, as on cut glass.
      float facet = 0.5 + 0.5 * sin(dot(n, vec3(7.1, 3.3, 5.7)) + vOwn.x * 9.0);
      float low = 0.5 + 0.5 * dot(n, normalize(vec3(uLake.x, uBase.y - 4.0, uLake.y) - vP));
      vec3 w3 = fwidth(vBar); vec3 q3 = smoothstep(vec3(0.0), w3 * 1.3 + 0.02, vBar); float line = 1.0 - min(min(q3.x, q3.y), q3.z);
      vec3 deep = mix(vec3(0.006, 0.03, 0.26), vec3(0.005, 0.09, 0.3), vOwn.y);
      vec3 mid = mix(vec3(0.03, 0.2, 1.0), vec3(0.04, 0.46, 1.0), vOwn.y);
      vec3 tip = vec3(0.45, 0.86, 1.0);
      float beat = 0.86 + 0.14 * sin(time * 0.7 + vOwn.x * 40.0) + 0.3 * uMore.w;
      // Deep inside there is a core that shines, and one sees it best where one looks straight into a side.
      float core = pow(abs(dot(n, back)), 3.0) * smoothstep(-0.1, 0.35, vUp) * (1.0 - smoothstep(0.75, 1.0, vUp));
      vec3 c = mix(deep, mid, smoothstep(0.0, 0.8, vUp + streak * 0.5 - 0.25)) * mix(0.28, 1.1, facet);
      c += vec3(0.1, 0.5, 1.0) * core * (0.25 + 0.6 * streak) + tip * (smoothstep(0.5, 1.05, vUp) * 0.55 * (0.3 + streak) * mix(0.5, 1.2, facet) + edge * 0.22 + line * (0.16 + 0.34 * smoothstep(0.2, 1.0, vUp)));
      c += vec3(0.05, 0.6, 0.55) * low * low * uNow.y * 0.22;
      c *= on * beat * vOwn.z + flare * 0.9 + vRung * 1.5;
      // Without their light they are only dark glass, or grey ice.
      float shine = pow(max(0.0, dot(reflect(-back, n), normalize(uLamp - vP))), 18.0) * uMore.x * 14.0 / (1.0 + dot(uLamp - vP, uLamp - vP) * 0.02);
      c += vec3(0.03, 0.06, 0.14) * (edge + line * 0.7) * uMore.x / (1.0 + dot(uLamp - vP, uLamp - vP) * 0.012) * 2.0 + vec3(0.9, 0.85, 0.7) * shine * 0.3;
      c += vec3(0.13, 0.18, 0.24) * uMore.z * (0.35 + 0.65 * (0.5 + 0.5 * n.y)) * (0.6 + 0.6 * vUp) + vec3(0.25, 0.33, 0.42) * edge * uMore.z * 0.5;
      // Warm from below when they stand in the chimney
      float axis = length(vP.xz - uBase.xz);
      c += vec3(1.0, 0.45, 0.16) * uNow.z * smoothstep(18.0, 9.0, axis) * smoothstep(uNow.w + 5.0, uNow.w - 6.0, vP.y - uBase.y) * (0.25 + 0.75 * max(0.0, -n.y)) * 0.5;
      vec3 air = uFog * (0.35 * on + 0.65 * uNow.y + uMore.z * 2.2);
      gl_FragColor = vec4(mix(c, air, 1.0 - exp(-far * mix(0.005, 0.012, uMore.z))), 1.0);
    }`,
};
/** A round piece of sky, white in the middle and rose at its edge. */
function evening(): THREE.BufferGeometry {
  const g = new THREE.RingGeometry(0.01, 7, 40, 6);
  const p = g.attributes.position;
  const c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const k = smooth(0.5, 5, Math.hypot(p.getX(i), p.getY(i))); c.set([1.1, mix(1.12, 0.66, k), mix(1, 0.48, k)], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
/** Six sides and a slanting point, one metre high and one metre from the middle to each edge. */
function crystalShape(): THREE.BufferGeometry {
  const pos: number[] = [];
  const at = (i: number, r: number, y: number) => { const a = (i / 6) * Math.PI * 2; return [Math.cos(a) * r, y, Math.sin(a) * r]; };
  const tip = [0.16, 1, 0.1];
  const neck = (i: number) => at(i, 0.86, 0.8 - 0.07 * Math.cos((i / 6) * Math.PI * 2 + 1));
  // "bar" tells how near a point is to each edge of its triangle. The slanting line inside a side is not an edge.
  const bar: number[] = [];
  for (let i = 0; i < 6; i++) {
    const [a, b, c, d] = [at(i, 1, -0.06), at(i + 1, 1, -0.06), neck(i), neck(i + 1)];
    pos.push(...a, ...c, ...b, ...b, ...c, ...d, ...c, ...tip, ...d);
    bar.push(1, 0, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 0, 0, 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('bar', new THREE.Float32BufferAttribute(bar, 3));
  g.computeVertexNormals();
  return g;
}

// ---------- water ----------

const WATER = {
  name: 'lake',
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
  vertexShader: `
    uniform mat4 textureMatrix; varying vec4 vUv4; varying vec3 vP;
    void main(){ vUv4 = textureMatrix * vec4(position, 1.0); vec4 p = modelMatrix * vec4(position, 1.0); vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
  fragmentShader: `
    varying vec4 vUv4; varying vec3 vP; uniform sampler2D tDiffuse; uniform sampler2D map; uniform vec4 uLake; uniform float uRipple; uniform vec4 uRings[5]; uniform vec3 uFog; uniform vec3 color;
    ${COMMON}
    void main(){
      vec2 q = vP.xz - uLake.xy; vec2 e = q / uLake.zw; float shore = length(e);
      vec3 back = cameraPosition - vP; float far = length(back); back /= far;
      vec4 a = texture2D(map, q / 11.0 + vec2(time * 0.012, time * 0.007)); vec4 b = texture2D(map, q / 4.7 - vec2(time * 0.014, -time * 0.011));
      vec2 lean = (vec2(a.r, b.r) - 0.5) * 0.5 + (vec2(b.b, a.b) - 0.5) * 0.35;
      lean *= uRipple;
      float crest = 0.0;
      for (int i = 0; i < 5; i++) {
        vec2 o = vP.xz - uRings[i].xy; float d = length(o); float age = uRings[i].z;
        float wave = (d - age * 2.6); float s = exp(-wave * wave * 3.0) * uRings[i].w * exp(-age * 0.75) * step(0.001, age);
        lean += o / max(d, 0.01) * s * sin(wave * 9.0) * 0.5; crest += s;
      }
      vec3 n = normalize(vec3(lean.x * 0.35, 1.0, lean.y * 0.35));
      float fres = 0.2 + 0.8 * pow(1.0 - max(0.0, dot(n, back)), 2.4);
      vec4 at = vUv4; at.xy += lean * 0.045 * at.w * (1.0 - exp(-far * 0.2));
      vec3 mirror = texture2DProj(tDiffuse, at).rgb;
      // Light from below: brightest over the deep middle, and it breathes too.
      float cloud = smoothstep(0.2, 0.8, texture2D(map, q / 47.0 + vec2(time * 0.004, -time * 0.003)).r);
      float deep = 1.0 - smoothstep(0.0, 0.98, shore + (cloud - 0.5) * 0.22);
      vec3 glow = mix(vec3(0.004, 0.1, 0.17), vec3(0.015, 0.5, 0.52), smoothstep(0.0, 0.5, deep)) + vec3(0.28, 0.72, 0.55) * deep * deep * (0.55 + 0.45 * cloud);
      // Thin bright lines, as sunlight draws them on the bottom of a pool
      float line = abs(a.b + b.b - 1.0);
      glow += vec3(0.2, 0.8, 0.68) * smoothstep(0.07, 0.0, line) * (0.08 + 0.2 * deep) * uRipple;
      float lake = uNow.y * (1.0 + 0.35 * uMore.w);
      vec3 c = mirror * mix(fres * 1.9, 0.86, uMore.z) + glow * lake * (1.0 - fres * 0.8) * mix(0.62, 1.0, smoothstep(4.0, 30.0, far));
      c += vec3(0.5, 1.0, 0.95) * crest * 0.18 * (lake + uMore.z * 0.2);
      c += vec3(0.012, 0.018, 0.024) * uMore.z;
      // The edge is thin: one sees the sand through it, and a fine bright seam.
      float seam = smoothstep(0.8, 0.86, shore) * (1.0 - smoothstep(0.86, 0.93, shore));
      c += vec3(0.2, 0.8, 0.7) * seam * 0.1 * lake;
      vec3 air = uFog * (0.35 + 0.65 * uNow.y + uMore.z * 2.2);
      c = mix(c, air, (1.0 - exp(-far * 0.004)) * max(uNow.y, uMore.z));
      gl_FragColor = vec4(c, 1.0);
    }`,
};

// ---------- small things in the air ----------

const BITS = {
  vertexShader: `
    attribute vec4 seed; uniform vec3 uBox; uniform vec3 uMid; uniform float uGone; uniform float uMuch; uniform float uDots; uniform float uKind; varying float vA; varying float vHot;
    ${COMMON}
    void main(){
      vec3 p;
      float t = time * (0.25 + 0.2 * seed.w) + seed.x * 40.0;
      if (uKind < 0.5) {
        // Glitter that the breath carries up, all round the one who plays
        p = mod(seed.xyz * uBox + vec3(sin(t) * 0.8, uGone * (0.6 + 0.8 * seed.w), cos(t * 0.8) * 0.8) - uMid, uBox) + uMid - uBox * 0.5;
      } else {
        // A slow rain of light, only in the hall
        float a = seed.x * 6.2832; float r = sqrt(seed.z) * 0.9;
        float h = mod(seed.y * uBox.y - uGone * (0.6 + 0.8 * seed.w), uBox.y);
        p = uMid + vec3(cos(a) * r * uBox.x * sqrt(max(0.0, 1.0 - h * h / (uBox.y * uBox.y * 1.25))) + sin(t) * 0.5, h, sin(a) * r * uBox.z * sqrt(max(0.0, 1.0 - h * h / (uBox.y * uBox.y * 1.25))) + cos(t * 0.9) * 0.5);
      }
      vec4 m = viewMatrix * vec4(p, 1.0); float far = -m.z;
      float blink = 0.55 + 0.45 * sin(time * (1.5 + seed.w * 2.5) + seed.y * 60.0);
      vHot = seed.w;
      vA = uMuch * blink * smoothstep(0.8, 3.5, far) * (uKind < 0.5 ? smoothstep(uBox.x * 0.5, uBox.x * 0.25, distance(p, uMid)) : smoothstep(0.0, 1.5, p.y - uMid.y) * smoothstep(uBox.y, uBox.y * 0.8, p.y - uMid.y) * reveals(p));
      gl_Position = vA > 0.01 ? projectionMatrix * m : vec4(2.0, 2.0, 2.0, 1.0);
      gl_PointSize = max(1.6, (0.045 + 0.06 * seed.w * seed.w) * uDots / far);
    }`,
  fragmentShader: 'varying float vA; varying float vHot; uniform vec3 uTint; uniform vec3 uTint2; void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; float r = dot(q, q); if (r > 1.0) discard; gl_FragColor = vec4(mix(uTint, uTint2, vHot) * (1.0 - r) * (1.0 - r) * vA * 1.9, 1.0); }',
};
const BEAM = {
  vertexShader: 'varying vec2 vUv; varying vec3 vP; varying vec3 vN; void main(){ vUv = uv; vec4 p = modelMatrix * vec4(position, 1.0); vP = p.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * p; }',
  fragmentShader: `
    varying vec2 vUv; varying vec3 vP; varying vec3 vN; uniform sampler2D map; uniform float time; uniform vec3 uTint; uniform float uMuch;
    void main(){
      float side = abs(dot(normalize(vN), normalize(cameraPosition - vP)));
      float a = atan(vN.z, vN.x);
      float s = texture2D(map, vec2(a * 0.35, time * 0.006)).r * 0.6 + texture2D(map, vec2(a * 0.9 + 0.3, 0.4 - time * 0.009)).b * 0.5;
      gl_FragColor = vec4(uTint * uMuch * pow(side, 2.3) * smoothstep(0.0, 0.5, vUv.y) * smoothstep(1.5, 9.0, distance(vP, cameraPosition)) * (0.35 + s), 1.0);
    }`,
};

// ---------- everything together ----------

interface Glow { u: number; v: number; y: number; power: number }
type U = Record<string, THREE.IUniform>;

/** A hole that is only painted: the eye's ray is followed down to the wall of a deep shaft. */
const THROAT = {
  vertexShader: 'varying vec3 vW; void main(){ vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }',
  fragmentShader: `
    varying vec3 vW; uniform vec3 uMid; uniform sampler2D map; uniform vec4 uNow; uniform vec4 uMore; uniform float time;
    void main(){
      vec2 p = vW.xz - uMid.xz; float turn = atan(p.y, p.x);
      float R = 2.3 + 0.16 * sin(turn * 3.0 + 1.0) + 0.1 * sin(turn * 7.0);
      float r = length(p);
      if (r > R) discard;
      vec3 d = normalize(vW - cameraPosition);
      float a = dot(d.xz, d.xz); float b = dot(p, d.xz); float c = r * r - R * R;
      float t = (-b + sqrt(max(0.0, b * b - a * c))) / max(a, 0.0001);
      float deep = min(-d.y * t, 30.0);
      vec2 q = p + d.xz * t;
      vec3 rock = texture2D(map, vec2(atan(q.y, q.x) * 0.5, deep * 0.12)).rgb;
      float flick = 0.9 + 0.1 * sin(time * 7.0 + deep);
      vec3 col = vec3(0.05, 0.06, 0.09) * (0.3 + rock.r) * exp(-deep * 1.3) * (uMore.z + uMore.x);
      // The ember lights the shaft from below. The wall is darker the higher it is.
      float em = uNow.z * flick;
      col += vec3(1.0, 0.34, 0.08) * em * (0.12 + 0.5 * smoothstep(0.0, 3.0, deep) + 1.8 * smoothstep(2.0, 13.0, deep)) * (0.35 + 1.1 * rock.g);
      col += vec3(1.0, 0.75, 0.4) * em * em * smoothstep(7.0, 20.0, deep);
      gl_FragColor = vec4(col, smoothstep(0.0, 0.12, R - r));
    }`,
};

export class CaveView {
  group = new THREE.Group();
  now: CaveNow = { wave: 0, lake: 0, ember: 0, climbs: 0, blows: 0, hot: 0, lamp: 0, day: 0, dayColor: new THREE.Color('#ffd9a8'), cold: 0, ripple: 1, rain: 0 };
  /** the crystals, so that they can ring when somebody comes by */
  crystals: { u: number; v: number; y: number; long: number; rung: number }[] = [];
  stones: THREE.Group[] = [];
  private glows: Glow[] = [];
  private u: U;
  private rock: THREE.ShaderMaterial;
  private glass!: THREE.InstancedMesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private rung!: THREE.InstancedBufferAttribute;
  private lake!: Reflector;
  private bits: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>[] = [];
  private beams: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[] = [];
  private haze = new Lights(10, 1);
  private hole = new THREE.Mesh(evening(), new THREE.MeshBasicMaterial({ fog: false, vertexColors: true }));
  private risen = 0;
  private fallen = 0;
  private ring = 0;
  private rings = Array.from({ length: 5 }, () => new THREE.Vector4(0, 0, 0, 0));
  private hidden: THREE.Object3D[] = [];
  private stop: () => void;

  constructor(private w: World, private cave: Cave) {
    const c = (x = 0, y = 0, z = 0) => ({ value: V(x, y, z) });
    this.u = {
      map: { value: spots() }, time: { value: 0 }, uMe: c(), uNow: { value: new THREE.Vector4() }, uMore: { value: new THREE.Vector4() }, uBase: c(cave.x, cave.y, cave.z), uFirst: c(cave.x - 20, cave.y + 12, cave.z - 56),
      uLamp: c(), uLampTo: c(0, 0, 1), uHot: { value: 0 }, uNext: { value: new THREE.Vector4(0, 0, -99, 1) }, uNextK: { value: 0 }, uDay: { value: this.now.dayColor }, uFog: { value: new THREE.Color('#0a2a4c') },
      uLake: { value: new THREE.Vector4(cave.x + LAKE.u, cave.z + LAKE.v, LAKE.ru, LAKE.rv) }, uRipple: { value: 1 }, uRings: { value: this.rings },
    };
    this.rock = new THREE.ShaderMaterial({ ...ROCK, uniforms: this.u, fog: false });
    this.group.visible = false;
    w.scene.add(this.group);
    this.stop = w.also((dt, time) => this.move(dt, time));
  }

  // ---------- making it ----------

  /** Makes the cave bit by bit, so that the picture does not stand still meanwhile. */
  *build(): Generator<void, void, void> {
    this.findPlaces();
    yield* this.grow();
    this.plant();
    yield;
    this.small();
    yield;
  }

  /** Where crystals grow: in ribs that climb up the walls and meet under the roof, as in a cathedral. */
  private findPlaces() {
    const roll = luck(77);
    const { rock } = this.cave;
    const add = (at: THREE.Vector3, axis: THREE.Vector3, long: number, thick: number) => {
      const turn = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), axis.normalize());
      turn.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), roll() * 6));
      this.places.push(new THREE.Matrix4().compose(at, turn, V(thick, long, thick * (0.8 + roll() * 0.4))));
      this.crystals.push({ u: at.x + axis.x * long * 0.6, v: at.z + axis.z * long * 0.6, y: at.y + axis.y * long * 0.6, long, rung: 0 });
    };
    /** The wall in this direction. */
    const wall = (from: THREE.Vector3, dir: THREE.Vector3) => {
      const p = from.clone();
      for (let i = 0; i < 60; i++) { const d = rock(p.x, p.z, p.y); if (d < 0.1) break; p.addScaledVector(dir, Math.max(0.15, d * 0.8)); }
      const e = 0.4;
      const n = V(rock(p.x + e, p.z, p.y) - rock(p.x - e, p.z, p.y), rock(p.x, p.z, p.y + e) - rock(p.x, p.z, p.y - e), rock(p.x, p.z + e, p.y) - rock(p.x, p.z - e, p.y)).normalize();
      return { p, n };
    };
    /** A bush of them: a few long ones that point away from the wall, and small ones spread round their feet. */
    const bush = (p: THREE.Vector3, n: THREE.Vector3, up: number, size: number, many: number, small: number) => {
      const side = V(n.z, 0, -n.x).normalize();
      const along = V(0, 1, 0).addScaledVector(n, -n.y).normalize();
      for (let j = 0; j < many + small; j++) {
        const little = j >= many;
        const a = roll() * 6.283;
        const r = (little ? 0.6 + roll() * 0.9 : Math.sqrt(roll()) * 0.55) * size;
        const q = p.clone().addScaledVector(side, Math.cos(a) * r).addScaledVector(along, Math.sin(a) * r * 1.3);
        const lean = little ? 0.9 : 0.35;
        const axis = n.clone().addScaledVector(side, Math.cos(a) * lean * (0.5 + roll())).addScaledVector(along, Math.sin(a) * lean * (0.5 + roll())).add(V(0, up, 0));
        const long = size * (little ? 0.45 + roll() * 0.6 : j ? 1.1 + roll() * 1.1 : 2.5);
        add(q.addScaledVector(n, -0.35), axis, long, long * (0.1 + roll() * 0.06));
      }
    };
    const mid = V(HALL.u, 3, HALL.v);
    for (let i = 0; i < RIBS; i++) {
      // None where the balcony is, and none over the way to the chimney.
      const a = Math.PI + ((i + 0.75) / (RIBS + 0.5)) * Math.PI * 2;
      const south = Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2)));
      const STEPS = 16;
      for (let k = 0; k < STEPS; k++) {
        const up = (k * 5.5 + 3 + roll() * 2.5) * (Math.PI / 180);
        if (k < 4 && south < 0.42) continue;
        const bend = (roll() - 0.5) * 0.05;
        const { p, n } = wall(mid, V(Math.cos(a + bend) * Math.cos(up), Math.sin(up), Math.sin(a + bend) * Math.cos(up)));
        // Along the ramp they stay small, because people walk there.
        const walked = p.y < 13 && Math.sin(a) < -0.3 && !this.cave.fallen;
        const big = k % 3 === 1;
        const size = mix(1, 0.62, k / STEPS) * (walked ? 0.5 : big ? 1.75 : 0.8) * (0.85 + roll() * 0.4);
        bush(p, n, k < STEPS * 0.6 ? 0.45 : -0.35, size, big ? 5 : 2, big ? 5 : 2);
        if (big) this.glows.push({ u: p.x + n.x * 1.8, v: p.z + n.z * 1.8, y: p.y + n.y * 1.8, power: size * 0.8 });
      }
      // Tall ones that stand at the foot of the wall like the pipes of an organ
      if (south < 0.5 || Math.sin(a) < -0.25 || Math.cos(a) < -0.75) continue;
      const foot = wall(V(HALL.u, 2.2, HALL.v), V(Math.cos(a), 0, Math.sin(a)));
      const stand = (t: number, far: number, long: number, thick: number, lean: number) => {
        const at = foot.p.clone().add(V(-Math.sin(a) * t, 0, Math.cos(a) * t)).addScaledVector(foot.n, far);
        at.y = groundAt(at.x, at.z) - 0.5;
        add(at, V(foot.n.x * lean - Math.sin(a) * t * 0.06, 1, foot.n.z * lean + Math.cos(a) * t * 0.06), long, thick);
      };
      for (let j = 0; j < 9; j++) {
        const t = (j - 4) * 0.8 + (roll() - 0.5) * 0.5;
        stand(t, 0.1 + roll() * 0.7, (14.5 - Math.abs(j - 3.6) * 2.7) * (0.8 + roll() * 0.35), 0.5 + roll() * 0.38, 0.1 + roll() * 0.14);
      }
      for (let j = 0; j < 12; j++) stand((roll() - 0.5) * 9, 1 + roll() * 1.2, 0.9 + roll() * 2.4, 0.16 + roll() * 0.2, 0.35 + roll() * 0.5);
      this.glows.push({ u: foot.p.x + foot.n.x * 2.4, v: foot.p.z + foot.n.z * 2.4, y: 4, power: 1.7 }, { u: foot.p.x + foot.n.x * 2, v: foot.p.z + foot.n.z * 2, y: 9, power: 1 });
    }
    // A great star where the ribs meet
    for (let j = 0; j < 34; j++) {
      const a = roll() * 6.283;
      const r = Math.sqrt(roll()) * 5;
      const { p, n } = wall(V(HALL.u, 20, HALL.v), V(Math.cos(a) * r * 0.06, 1, Math.sin(a) * r * 0.06));
      add(p.addScaledVector(n, -0.4), V(Math.cos(a) * r * 0.17, -1, Math.sin(a) * r * 0.17), (2 + roll() * 5) * (1.25 - r * 0.12), 0.3 + roll() * 0.34);
    }
    this.glows.push({ u: HALL.u, v: HALL.v, y: 27, power: 3 });
    // A few that wait in the dark passage and glint in the lamp
    for (let j = 0; j < 13; j++) {
      const [a, b] = [alongLine(PASSAGE, 12 + j * 3.1), alongLine(PASSAGE, 13 + j * 3.1)];
      const side = j % 2 ? 1 : -1;
      const { p, n } = wall(V(a[0], this.cave.top(...a) + 1 + (j % 3) * 0.9, a[1]), V(-(b[1] - a[1]) * side, 0.1, (b[0] - a[0]) * side).normalize());
      bush(p, n, 0.4, 0.34 + roll() * 0.3, 3, 4);
    }
    // Bushes of small ones up the chimney, between the steps
    for (let j = 0; j < 26; j++) {
      const a = (j * 2.4) % 6.283;
      const y = 2.5 + (j / 26) * 31;
      if (COLUMNS.some(c => Math.abs(Math.atan2(Math.sin(a - c.a), Math.cos(a - c.a))) < 0.5 && y < c.high + 4)) continue;
      const { p, n } = wall(V(0, y, 0), V(Math.sin(a), 0, Math.cos(a)));
      bush(p, n, 0.45, 0.7 + roll() * 0.6, 3, 4);
      this.glows.push({ u: p.x + n.x * 1.6, v: p.z + n.z * 1.6, y: y + 0.6, power: 0.75 * smooth(4, 14, y) * smooth(36, 26, y) });
    }
  }
  private places: THREE.Matrix4[] = [];

  /** The light of all crystals at a place, for the rock and for people. */
  private shine(u: number, v: number, y: number, n: THREE.Vector3 | null): number {
    let sum = 0;
    for (const g of this.glows) {
      const [dx, dy, dz] = [g.u - u, g.y - y, g.v - v];
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > 700) continue;
      const k = n ? clamp(((dx * n.x + dy * n.y + dz * n.z) / Math.sqrt(d2 + 0.01)) * 0.75 + 0.25) : 0.6;
      sum += (g.power * k * 9) / (d2 + 9) * (1 - d2 / 700);
    }
    return sum;
  }

  /**
   * How much further back the wall stands than the feet think. It only ever goes back, so nobody walks into a stone that one sees.
   * In the hall it is vaulted between the ribs, in the chimney it has rings like a windpipe, and elsewhere it has layers.
   */
  private relief(u: number, v: number, y: number): number {
    const top = this.cave.top(u, v);
    const over = smooth(0.3, 2.2, y - (top > 50 ? groundAt(u, v) : top));
    if (over <= 0) return 0;
    const lumps = 0.5 + 0.25 * (Math.sin(u * 0.83 + Math.sin(y * 0.61) * 1.4) + Math.sin(v * 0.77 + y * 0.52 + Math.sin(u * 0.4) * 1.2));
    const ring = 1 - Math.abs(Math.sin(y * 1.05 + Math.sin(u * 0.3 + v * 0.24) * 0.9)) ** 1.6;
    const shaft = Math.hypot(u, v);
    if (shaft < 16) return over * (ring * 0.95 + lumps * 0.35) * (1 - smooth(34, 40, y));
    if (u < -33) return over * (ring * 0.5 + lumps * 0.6);
    const a = Math.atan2((v - HALL.v) * (HALL.ru / HALL.rv), u - HALL.u);
    const between = Math.abs(Math.sin((((a - Math.PI) / (Math.PI * 2)) * (RIBS + 0.5) - 0.75) * Math.PI));
    // None beside the mouth of the passage and over the arch, where the ribs leave a gap.
    const gap = Math.min(smooth(0.1, 0.35, Math.abs(Math.atan2(Math.sin(a - Math.PI), Math.cos(a - Math.PI)))), smooth(0.25, 0.5, Math.abs(a - Math.PI / 2)));
    return over * (gap * between ** 0.8 * 3.4 * (1 - smooth(24, 33, y)) + lumps * 0.8);
  }

  /** Grows the surface: wherever the rock begins, one corner for every cell, joined with its neighbours. */
  private *grow(): Generator<void, void, void> {
    const { cave } = this;
    const u0 = cave.fallen ? -80 : -149;
    const [v0, y0] = [-70, -4];
    const big = CELL * BLOCK;
    const [bu, bv, by] = [Math.ceil((38 - u0) / big), Math.ceil((15 - v0) / big), Math.ceil((DEEP + 3.5 - y0) / big)];
    const [nu, nv, ny] = [bu * BLOCK + 2, bv * BLOCK + 2, by * BLOCK + 2];
    const field = new Float32Array(nu * nv * ny).fill(NaN);
    const id = new Int32Array(nu * nv * ny).fill(-1);
    const at = (i: number, j: number, k: number) => (k * nv + j) * nu + i;
    const value = (i: number, j: number, k: number) => {
      const q = at(i, j, k);
      let d = field[q];
      if (d !== d) {
        const [u, v, y] = [u0 + i * CELL, v0 + j * CELL, y0 + k * CELL];
        d = cave.rock(u, v, y);
        if (d < 1 && d > -5) d += this.relief(u, v, y);
        field[q] = d;
      }
      return d;
    };
    const pos: number[] = [];
    const nor: number[] = [];
    const cells: number[] = [];
    let work = 0;
    for (let b = 0; b < bv; b++) for (let a = 0; a < bu; a++) {
      for (let c = 0; c < by; c++) {
        const d = cave.rock(u0 + (a + 0.5) * big, v0 + (b + 0.5) * big, y0 + (c + 0.5) * big);
        if (d > big * 0.87 + 1 || d < -big * 0.87 - 4.6) continue;
        for (let k = c * BLOCK; k < (c + 1) * BLOCK; k++) for (let j = b * BLOCK; j < (b + 1) * BLOCK; j++) for (let i = a * BLOCK; i < (a + 1) * BLOCK; i++) {
          const f = [value(i, j, k), value(i + 1, j, k), value(i, j + 1, k), value(i + 1, j + 1, k), value(i, j, k + 1), value(i + 1, j, k + 1), value(i, j + 1, k + 1), value(i + 1, j + 1, k + 1)];
          let inside = 0;
          for (const x of f) if (x < 0) inside++;
          if (!inside || inside === 8) continue;
          // The corner lies in the middle of all places where an edge of the cell goes through the surface.
          let [x, y, z, n] = [0, 0, 0, 0];
          for (const [p, q, axis] of EDGES) {
            if ((f[p] < 0) === (f[q] < 0)) continue;
            const t = f[p] / (f[p] - f[q]);
            x += (p & 1) + (axis === 0 ? t : 0);
            z += ((p >> 1) & 1) + (axis === 1 ? t : 0);
            y += ((p >> 2) & 1) + (axis === 2 ? t : 0);
            n++;
          }
          id[at(i, j, k)] = pos.length / 3;
          cells.push(i, j, k);
          pos.push(u0 + (i + x / n) * CELL, y0 + (k + y / n) * CELL, v0 + (j + z / n) * CELL);
          const g = V(f[1] + f[3] + f[5] + f[7] - f[0] - f[2] - f[4] - f[6], f[4] + f[5] + f[6] + f[7] - f[0] - f[1] - f[2] - f[3], f[2] + f[3] + f[6] + f[7] - f[0] - f[1] - f[4] - f[5]).normalize();
          nor.push(g.x, g.y, g.z);
          work++;
        }
      }
      if (work > 900) { work = 0; yield; }
    }
    const lit = new Float32Array(pos.length);
    const n = V(0, 0, 0);
    for (let q = 0; q < pos.length; q += 3) {
      const [x, y, z] = [pos[q], pos[q + 1], pos[q + 2]];
      n.set(nor[q], nor[q + 1], nor[q + 2]);
      const open = (far: number) => clamp(cave.rock(x + n.x * far, z + n.z * far, y + n.y * far) / far);
      lit[q] = 0.12 + 0.44 * open(1.1) + 0.44 * open(3.6);
      if (x > -40) lit[q + 1] = this.shine(x, z, y, n) * (0.45 + 0.55 * lit[q]);
      if (q % 2700 === 0) yield;
    }
    // One piece for every part of the cave, so that only what one sees is drawn.
    const parts: number[][] = [[], [], [], [], []];
    const partOf = (q: number) => { const [x, z] = [pos[q * 3], pos[q * 3 + 2]]; return x < -106 ? 0 : x < -79 ? 1 : x < -33 ? 2 : z > -14 && Math.abs(x) < 18 ? 4 : 3; };
    for (let q = 0; q < cells.length; q += 3) {
      const [i, j, k] = [cells[q], cells[q + 1], cells[q + 2]];
      const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
        if (a < 0 || b < 0 || c < 0 || d < 0) return;
        parts[partOf(a)].push(...(flip ? [a, c, b, b, c, d] : [a, b, c, b, d, c]));
      };
      const here = value(i, j, k) < 0;
      const me = id[at(i, j, k)];
      if (j && k && here !== value(i + 1, j, k) < 0) quad(me, id[at(i, j - 1, k)], id[at(i, j, k - 1)], id[at(i, j - 1, k - 1)], here);
      if (i && k && here !== value(i, j + 1, k) < 0) quad(me, id[at(i - 1, j, k)], id[at(i, j, k - 1)], id[at(i - 1, j, k - 1)], !here);
      if (i && j && here !== value(i, j, k + 1) < 0) quad(me, id[at(i - 1, j, k)], id[at(i, j - 1, k)], id[at(i - 1, j - 1, k)], here);
    }
    const shared = { position: new THREE.Float32BufferAttribute(pos, 3), normal: new THREE.Float32BufferAttribute(nor, 3), lit: new THREE.BufferAttribute(lit, 3) };
    parts.forEach((index, i) => {
      if (!index.length) return;
      const g = new THREE.BufferGeometry();
      for (const [k, a] of Object.entries(shared)) g.setAttribute(k, a);
      g.setIndex(index);
      // All pieces share their corners, so each has to be told how large it is.
      const box = new THREE.Box3();
      for (const q of index) box.expandByPoint(V(pos[q * 3], pos[q * 3 + 1], pos[q * 3 + 2]));
      g.boundingBox = box;
      g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      const m = new THREE.Mesh(g, this.rock);
      m.name = ['steps', 'round', 'passage', 'hall', 'chimney'][i];
      this.place(m);
      this.group.add(m);
    });
  }
  private place(o: THREE.Object3D) { o.position.set(this.cave.x, this.cave.y, this.cave.z); }

  private plant() {
    const g = crystalShape();
    const roll = luck(5);
    const n = this.places.length;
    const own = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) own.set([roll(), roll() * roll(), 0.75 + roll() * 0.5, 0], i * 4);
    g.setAttribute('own', new THREE.InstancedBufferAttribute(own, 4));
    this.rung = new THREE.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    g.setAttribute('rung', this.rung);
    this.glass = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ ...CRYSTAL, uniforms: this.u, fog: false }), n);
    this.places.forEach((m, i) => this.glass.setMatrixAt(i, m));
    this.glass.frustumCulled = false;
    this.place(this.glass);
    this.group.add(this.glass);
  }

  private small() {
    const { cave, w } = this;
    // The lake
    const size = 2 * Math.round(w.stage.renderer.domElement.width / (w.stage.finery > 1 ? 3 : 4));
    const shape = new THREE.PlaneGeometry(LAKE.ru * 2.5, LAKE.rv * 2.5);
    this.lake = new Reflector(shape, { shader: WATER, textureWidth: size, textureHeight: Math.round(size / w.stage.camera.aspect), clipBias: 0.02, multisample: 0 });
    Object.assign((this.lake.material as THREE.ShaderMaterial).uniforms, this.u);
    this.lake.rotation.x = -Math.PI / 2;
    this.lake.position.set(cave.x + LAKE.u, cave.y + LAKE.y, cave.z + LAKE.v);
    this.group.add(this.lake);
    // From under the water one would look past the edge of the floor into the open sky.
    const mirror = this.lake.onBeforeRender;
    this.lake.onBeforeRender = (...all) => { const was = this.sky.visible; this.sky.visible = false; mirror.apply(this.lake, all); this.sky.visible = was; };
    // The flat stone, washed out below so that it stands like a table, and the lower one beside it
    const washed = (rx: number, rz: number, high: number, seed: number) => {
      const [around, rows] = [44, 12];
      const g = new THREE.CylinderGeometry(1, 1, 1, around, rows + 8, false);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const [x, y, z] = [p.getX(i), p.getY(i) + 0.5, p.getZ(i)];
        const a = Math.atan2(z, x);
        const r = Math.hypot(x, z);
        // The edge of a rounded box, with a few knocks in it
        const [c, s] = [Math.abs(Math.cos(a)) / rx, Math.abs(Math.sin(a)) / rz];
        const far = 1 / Math.sqrt(Math.sqrt(c ** 4 + s ** 4)) * (0.97 + 0.09 * (noise(Math.cos(a) * 2.2 + 9, Math.sin(a) * 2.2 + y * 1.3, seed) - 0.5));
        const waist = y > 0.99 ? r : mix(0.66 + 0.1 * (1 - y), 1, smooth(0.3, 0.72, y)) * (1 - 0.1 * smooth(0.86, 1, y)) * r;
        p.setXYZ(i, Math.cos(a) * far * waist, y * (high + 0.5) - 0.5 + (y > 0.95 ? (noise(x * 2 + 5, z * 2, seed) - 0.5) * 0.07 : 0), Math.sin(a) * far * waist);
      }
      g.computeVertexNormals();
      return this.stoneOf(g, seed);
    };
    for (const [s, rx, rz, seed] of [[TABLE, TABLE.half[0], TABLE.half[1], 3], [{ ...SEAT, turn: 0 }, SEAT.r, SEAT.r * 0.9, 8]] as const) {
      const m = washed(rx, rz, s.high, seed);
      m.position.set(cave.x + s.u, cave.y + groundAt(s.u, s.v), cave.z + s.v);
      m.rotation.y = s.turn;
      this.lightStone(m, s.u, s.v, groundAt(s.u, s.v));
      this.group.add(m);
    }
    for (const s of cave.stones) this.stones.push(this.wedged(s));
    if (cave.fallen) {
      // The throat: a round hole, and far down in it an ember.
      const t = new THREE.Mesh(new THREE.CircleGeometry(2.7, 48).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ ...THROAT, uniforms: { ...this.u, uMid: { value: V(cave.x, cave.y + groundAt(0, 0) + 0.1, cave.z) } }, transparent: true, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
      t.position.set(cave.x, cave.y + groundAt(0, 0) + 0.1, cave.z);
      t.renderOrder = 1;
      this.group.add(t);
    }
    // Glitter and rain
    const roll = luck(19);
    const cloud = (many: number, kind: number, box: THREE.Vector3, tint: string, tint2: string) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(many * 3), 3));
      g.setAttribute('seed', new THREE.BufferAttribute(new Float32Array(many * 4).map(() => roll()), 4));
      const p = new THREE.Points(g, new THREE.ShaderMaterial({
        ...BITS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
        uniforms: { ...this.u, uBox: { value: box }, uMid: { value: V(0, 0, 0) }, uGone: { value: 0 }, uMuch: { value: 0 }, uDots: { value: 900 }, uKind: { value: kind }, uTint: { value: new THREE.Color(tint) }, uTint2: { value: new THREE.Color(tint2) } },
      }));
      p.frustumCulled = false;
      p.renderOrder = 7;
      this.bits.push(p);
      this.group.add(p);
    };
    cloud(420, 0, V(26, 16, 26), '#ff9a4a', '#ffe9c0');
    cloud(900, 1, V(HALL.ru, HALL.high, HALL.rv), '#6fb8ff', '#e6fbff');
    // Three shafts of daylight
    for (const [u, v, top, low, r0, r1] of [[0, 0, DEEP + 2, 2, 2.6, 4.1], [-139, -40, 27, 3, 1.6, 4.6], [-93.5, -39, 34, 3, 1.1, 4.2]]) {
      const g = new THREE.CylinderGeometry(r0, r1, top - low, 36, 1, true);
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...BEAM, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, uniforms: { map: this.u.map, time: this.u.time, uTint: this.u.uDay, uMuch: { value: 0 } } }));
      m.position.set(cave.x + u, cave.y + (top + low) / 2, cave.z + v);
      m.renderOrder = 6;
      this.beams.push(m);
      this.group.add(m);
    }
    // The evening outside, as one sees it from the bottom of the chimney: round, bright and far away
    this.hole.rotation.x = Math.PI / 2;
    this.hole.position.set(cave.x, cave.y + DEEP + 1.4, cave.z);
    this.group.add(this.hole, this.haze.mesh);
  }
  /** A stone with the same paint as the walls. */
  private stoneOf(g: THREE.BufferGeometry, _seed: number) {
    const lit = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < lit.length; i += 3) lit[i] = 0.9;
    g.setAttribute('lit', new THREE.BufferAttribute(lit, 3));
    return new THREE.Mesh(g, this.rock);
  }
  private lightStone(m: THREE.Mesh, u: number, v: number, y: number) {
    const g = m.geometry;
    const [p, n, lit] = [g.attributes.position, g.attributes.normal, g.attributes.lit];
    const turn = new THREE.Euler(0, m.rotation.y, 0);
    for (let i = 0; i < p.count; i++) {
      const at = V(p.getX(i), p.getY(i), p.getZ(i)).applyEuler(turn);
      const nn = V(n.getX(i), n.getY(i), n.getZ(i)).applyEuler(turn);
      lit.setXYZ(i, mix(0.35, 1, smooth(-0.2, 0.7, at.y)), this.shine(u + at.x, v + at.z, y + at.y, nn), 1);
    }
  }
  /** One of the three stones in the throat. It turns round its foot. */
  private wedged(s: Stone) {
    const g = new THREE.IcosahedronGeometry(1, 9);
    const p = g.attributes.position;
    const roll = s.turn * 7;
    for (let i = 0; i < p.count; i++) {
      const q = V(p.getX(i), p.getY(i), p.getZ(i));
      const lump = 0.86 + 0.34 * noise(q.x * 1.7 + roll + 20, q.z * 1.7 + q.y * 1.3 + 20, 4);
      // Flat cheeks, as if it had broken off somewhere
      const cut = Math.min(1, 0.84 / Math.max(0.01, Math.abs(q.dot(V(Math.sin(roll), 0.5, Math.cos(roll)).normalize()))));
      q.multiplyScalar(lump * cut);
      p.setXYZ(i, q.x * s.r * 1.12, q.y * (s.high + 1.1) * 0.62 + (s.high + 1.1) * 0.42, q.z * s.r * 1.12);
    }
    g.computeVertexNormals();
    const m = this.stoneOf(g, 1);
    const pivot = new THREE.Group();
    pivot.add(m);
    pivot.position.set(s.x, this.cave.at(s.x, s.z) - 0.2, s.z);
    this.group.add(pivot);
    return pivot;
  }

  // ---------- every moment ----------

  /** Shows the cave and hides the whole world above it, or the other way round. */
  show(on: boolean) {
    const { scene, pilot, crowd, dust, people, stage } = this.w;
    this.group.visible = on;
    this.sky.visible = true;
    for (const o of this.hidden) o.visible = true;
    this.hidden = [];
    if (!on) return;
    const stay = new Set<THREE.Object3D>([this.group, pilot, pilot.loose, crowd.group, dust.points, stage.sun, stage.sun.target, stage.fill, ...[...people.values()].map(p => p.model)]);
    for (const o of scene.children) if (o.visible && !stay.has(o) && !(o as THREE.Light).isLight && !o.userData.cave && o !== this.sky) { o.visible = false; this.hidden.push(o); }
  }
  /** The sky stays, because one sees it through the crack. It is the first thing that the stage puts into the scene. */
  private get sky() { return this.w.scene.children[0]; }

  /** The stones rock, and one that is loose falls into the deep. */
  rocking() {
    this.cave.stones.forEach((s, i) => {
      const o = this.stones[i];
      o.visible = !s.gone;
      const a = s.falls ? 0.5 + 2.2 * s.falls ** 1.6 : s.lean;
      o.quaternion.setFromAxisAngle(V(-Math.cos(s.turn), 0, Math.sin(s.turn)), a);
      o.position.y = this.cave.at(s.x, s.z) - 0.2 - (s.falls > 0.35 ? 11 * (s.falls - 0.35) ** 2 : 0);
      const k = Math.min(1, s.falls * 1.2) * 1.5;
      o.position.x = s.x - Math.sin(s.turn) * k;
      o.position.z = s.z - Math.cos(s.turn) * k;
    });
  }
  /** From here the light goes through the cave. */
  lightFrom(u: number, v: number, y: number) { this.u.uFirst.value.set(this.cave.x + u, this.cave.y + y, this.cave.z + v); }

  /** The step that one has to jump to next glows, or none. */
  marks(step: { u: number; v: number; r: number; high: number } | null, much: number, dt: number) {
    const { uNext, uNextK } = this.u;
    const at = uNext.value as THREE.Vector4;
    const same = step !== null && at.z === step.high && at.x === step.u;
    uNextK.value += ((same ? much : 0) - uNextK.value) * (1 - Math.exp(-(same ? 2.4 : 9) * dt));
    if (step && !same && uNextK.value < 0.04) at.set(step.u, step.v, step.high, step.r);
  }
  /** A circle on the water. */
  splash(x: number, z: number, strong: number) {
    this.rings[this.ring = (this.ring + 1) % 5].set(x, z, 0.01, strong);
  }
  /** Something big has happened here: light runs outwards through all the crystals, and the whole hall rings. */
  ringOut(x: number, z: number) { this.out = { u: x - this.cave.x, v: z - this.cave.z, r: 0 }; }
  private out: { u: number; v: number; r: number } | null = null;
  /** The crystals near this place flare up and ring. Gives back how long each one is, for its note. */
  touch(x: number, y: number, z: number, near: number): number[] {
    const [u, v, h] = [x - this.cave.x, z - this.cave.z, y - this.cave.y];
    const all: number[] = [];
    for (const c of this.crystals) if (c.rung < 0.25 && Math.abs(c.u - u) < near && Math.abs(c.v - v) < near && Math.abs(c.y - h) < near + c.long * 0.5 && Math.hypot(c.u - u, c.v - v) < near) { c.rung = 1; all.push(c.long); }
    return all;
  }

  private move(dt: number, time: number) {
    if (!this.group.visible || !this.glass) return;
    const { w, now, u, cave } = this;
    const { me } = w;
    if (cave.fallen) this.rocking();
    u.time.value = time;
    u.uMe.value.set(me.x, me.y, me.z);
    u.uNow.value.set(now.wave, now.lake, now.ember, now.climbs);
    u.uMore.value.set(now.lamp, now.day, now.cold, now.blows);
    u.uRipple.value = now.ripple;
    u.uHot.value = now.hot;
    const [s, c] = [Math.sin(me.turn), Math.cos(me.turn)];
    u.uLamp.value.set(me.x + s * 0.5, me.y + 1.5, me.z + c * 0.5);
    u.uLampTo.value.set(s, -0.1, c).normalize();
    for (const r of this.rings) if (r.z > 0) r.z = r.z > 6 ? 0 : r.z + dt;
    const { out } = this;
    if (out) {
      const before = out.r;
      out.r += dt * 17;
      for (const c of this.crystals) { const far = Math.hypot(c.u - out.u, c.v - out.v, c.y); if (far >= before && far < out.r) c.rung = Math.max(c.rung, 1 - out.r * 0.01); }
      if (out.r > 60) this.out = null;
    }
    this.crystals.forEach((x, i) => { if (x.rung > 0) { x.rung = Math.max(0, x.rung - dt * 0.7); this.rung.setX(i, x.rung ** 2); this.rung.needsUpdate = true; } });
    this.risen += dt * (0.12 + 3.4 * now.blows);
    this.fallen += dt * (0.55 - 1.3 * now.blows);
    const eye = w.stage.camera.position;
    const dots = w.stage.renderer.domElement.height * 1.1;
    const [glitter, rain] = this.bits;
    const g = glitter.material.uniforms;
    g.uMid.value.set((me.x + eye.x) / 2, (me.y + eye.y) / 2 + 2, (me.z + eye.z) / 2);
    g.uGone.value = this.risen;
    g.uMuch.value = (0.1 + 0.9 * now.blows) * (1 - now.cold);
    const q = rain.material.uniforms;
    q.uMid.value.set(cave.x + HALL.u, cave.y - 0.4, cave.z + HALL.v);
    q.uGone.value = this.fallen;
    q.uMuch.value = now.rain;
    g.uDots.value = q.uDots.value = dots;
    rain.visible = now.rain > 0.01;
    this.beams[0].material.uniforms.uMuch.value = now.day * 0.22;
    this.beams[1].material.uniforms.uMuch.value = now.day * 0.3;
    const du = eye.x - cave.x;
    // The sky itself is not seen down here, so a crack in the rock is simply dark.
    this.sky.visible = false;
    (this.hole.material as THREE.MeshBasicMaterial).color.copy(now.dayColor).multiplyScalar(now.cold > 0.5 ? 0.12 : 1.9 * now.day);
    this.beams[2].material.uniforms.uMuch.value = now.day * 0.2;
    this.beams[1].visible = this.beams[2].visible = du < -76 && !cave.fallen;
    this.beams[0].visible = du > -30;
    this.lake.visible = du > -48 && (now.lake > 0.004 || now.cold > 0.01 || now.wave > 1);
    // Soft clouds of light over the water and in the throat
    const hz = this.haze;
    const [lx, lz] = [cave.x + LAKE.u, cave.z + LAKE.v];
    const wide = 0.16 * now.lake * (1 + 0.5 * now.blows);
    hz.set(0, lx - 4, cave.y + 0.6, lz, '#1fb6a8', wide, 22);
    hz.set(1, lx + 5, cave.y + 0.9, lz + 1, '#37d9c0', wide, 18);
    hz.set(2, lx, cave.y + 3.5, lz - 2, '#1a66b8', wide * 0.7, 34);
    hz.set(3, cave.x, cave.y + 0.4, cave.z, '#ff8a3c', now.ember * 0.34, 9);
    hz.set(4, cave.x, cave.y + Math.min(now.climbs, 40) * 0.5, cave.z, '#ff7a30', now.ember * 0.12 * smooth(4, 20, now.climbs), 26);
    // The evening sky, seen from far down through the crack: the one bright thing up there
    hz.set(5, cave.x, cave.y + DEEP + 3, cave.z, '#ffdca8', 0.6 * now.day * (1 - now.cold) * smooth(-34, -14, du), 30);
    hz.show(w.stage);
  }

  /** Light for people and machines in here, which are painted by the ordinary lights. */
  lightPeople(_stage?: Stage) {
    const { w, now, cave } = this;
    const { stage, me } = w;
    const [u, v, y] = [me.x - cave.x, me.z - cave.z, me.y - cave.y + 1];
    const there = 1 - smooth(now.wave - 7, now.wave, Math.hypot(me.x - this.u.uFirst.value.x, me.y - this.u.uFirst.value.y, me.z - this.u.uFirst.value.z));
    const blue = u > -45 ? Math.min(1.3, this.shine(u, v, y, null)) * there : 0;
    const [dx, dz] = [LAKE.u - u, LAKE.v - v];
    const d = Math.hypot(dx, dz);
    const teal = u > -40 ? now.lake * Math.min(1, 160 / (Math.max(0, d - 8) ** 2 + 120)) : 0;
    const axis = Math.hypot(u, v);
    const warm = now.ember * smooth(18, 9, axis) * smooth(now.climbs + 6, now.climbs - 4, y) * (0.3 + 0.7 * Math.exp(-Math.max(0, y) * 0.07)) * (0.55 + 0.7 * now.blows);
    const sky = now.day * Math.max(smooth(17, 10, axis) * (0.06 + 0.6 * smooth(6, 42, y)), Math.exp(-((u + 138) ** 2 + (v + 40) ** 2) / 90), 0.8 * Math.exp(-((u + 93.5) ** 2 + (v + 39) ** 2) / 70), 0.16 * smooth(-70, -100, u));
    const cold = now.cold * 0.55;
    const { fill, sun } = stage;
    const put = (c: THREE.Color, parts: [number, number, number, number][]) => { c.setRGB(0, 0, 0); for (const [much, r, g, b] of parts) { c.r += r * much; c.g += g * much; c.b += b * much; } };
    const lamp = now.lamp * 0.17;
    const hot = now.hot * Math.max(smooth(-34, -60, u), smooth(16, 11, axis)) * 0.5;
    const day = now.dayColor;
    put(fill.color, [[blue * 0.9, 0.1, 0.34, 1], [teal * 0.15, 0.2, 0.8, 0.8], [sky * 1.1, day.r, day.g, day.b], [cold, 0.5, 0.66, 0.85], [lamp, 1, 0.8, 0.5], [u < -40 || axis < 14 ? 0.09 : 0.03, 0.4, 0.5, 1]]);
    put(fill.groundColor, [[blue * 0.35, 0.1, 0.34, 1], [teal * 0.85, 0.14, 0.9, 0.78], [warm * 1.05, 1, 0.4, 0.14], [sky * 0.25, day.r, day.g, day.b], [cold * 0.35, 0.5, 0.66, 0.85], [lamp * 1.6, 1, 0.7, 0.4], [hot, 1, 0.45, 0.16]]);
    fill.intensity = 2.2;
    // The strongest light makes the bright side of everybody.
    const from = V(0, 0, 0);
    put(sun.color, [[teal * 1.6, 0.25, 1, 0.88], [sky * 2.6, day.r, day.g, day.b], [warm * 1.3, 1, 0.48, 0.18], [blue * 0.5, 0.25, 0.55, 1], [cold * 0.8, 0.7, 0.85, 1]]);
    from.addScaledVector(V(dx / (d + 0.1), 0.12, dz / (d + 0.1)), teal * 1.6).addScaledVector(V(0.15, 1, 0.1), sky * 2.6 + cold * 0.8 + blue * 0.3).addScaledVector(V(-u * 0.1, -0.7, -v * 0.1), warm * 1.3);
    if (from.lengthSq() < 0.001) from.set(0, 1, 0);
    sun.intensity = 1;
    // What shiny things reflect, and the haze before them: the cave and not the sky, except in the chimney under the crack.
    const open = smooth(20, 12, axis) * now.day;
    const air = (i: number, r: number, g: number, b: number, more = 0) => { [r, g, b].forEach((c, j) => { AIR[i * 4 + j] = AIR[i * 4 + j] * open + c * (1 - open); }); if (more < 0) AIR[i * 4 + 3] = 0; };
    const around: [number, number, number] = [blue * 0.03 + cold * 0.14 + lamp * 0.3 + sky * 0.2 + hot * 0.2, blue * 0.1 + teal * 0.14 + cold * 0.18 + lamp * 0.2 + sky * 0.16 + hot * 0.08, blue * 0.34 + teal * 0.14 + cold * 0.24 + lamp * 0.1 + sky * 0.12 + hot * 0.02];
    air(1, ...around, -1);
    air(5, ...around, 0);
    air(2, blue * 0.04, blue * 0.14 + sky * 0.3, blue * 0.5 + sky * 0.3);
    air(3, 0, 0, 0);
    air(7, teal * 0.04 + warm * 0.5 + lamp * 0.3, teal * 0.4 + warm * 0.2 + lamp * 0.2, teal * 0.36 + warm * 0.06 + lamp * 0.1, -1);
    AIR[16 + 3] *= open;
    AIR[32 + 3] = mix(Math.min(0.5, blue * 0.3 + teal * 0.25 + sky * 0.4 + lamp * 0.4 + cold * 0.2), AIR[32 + 3], open);
    sun.position.copy(sun.target.position).addScaledVector(from.normalize(), 300);
  }

  remove() {
    this.show(false);
    this.stop();
    this.haze.remove();
    this.group.removeFromParent();
    const seen = new Set<{ dispose(): void }>();
    this.group.traverse(o => {
      const m = o as THREE.Mesh;
      if (m.geometry) seen.add(m.geometry);
      if (m.material) seen.add(m.material as THREE.Material);
    });
    seen.forEach(x => x.dispose());
    this.lake?.dispose();
  }
}
/** The twelve edges of a cell: two corners, and the direction between them (0 east, 1 south, 2 up). */
const EDGES: [number, number, number][] = [[0, 1, 0], [2, 3, 0], [4, 5, 0], [6, 7, 0], [0, 2, 1], [1, 3, 1], [4, 6, 1], [5, 7, 1], [0, 4, 2], [1, 5, 2], [2, 6, 2], [3, 7, 2]];
