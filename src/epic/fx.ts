// Fire, dust and beams of light.
import * as THREE from 'three';
import { AIR, U } from './air';
import { dice, fbm, smooth } from './noise';

const NOISE = /* glsl */`
  float h31(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float n31(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
  float f31(vec3 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += n31(p) * a; p = p * 2.07 + 3.7; a *= 0.5; } return s; }`;
const ADD = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const;

let fog3: THREE.Data3DTexture | undefined;
/** Smoke in a cube that repeats: red is coarse, green is fine. */
function smoke3(): THREE.Data3DTexture {
  if (fog3) return fog3;
  const n = 48;
  const r = dice(17);
  const grid = (k: number) => { const g = Float32Array.from({ length: k * k * k }, () => r()); const at = (x: number, y: number, z: number) => g[((z % k) * k + (y % k)) * k + (x % k)]; return (x: number, y: number, z: number) => { const [i, j, l] = [Math.floor(x), Math.floor(y), Math.floor(z)]; const s = (t: number) => t * t * (3 - 2 * t); const [u, v, w] = [s(x - i), s(y - j), s(z - l)]; const m = (a: number, b: number, t: number) => a + (b - a) * t; return m(m(m(at(i, j, l), at(i + 1, j, l), u), m(at(i, j + 1, l), at(i + 1, j + 1, l), u), v), m(m(at(i, j, l + 1), at(i + 1, j, l + 1), u), m(at(i, j + 1, l + 1), at(i + 1, j + 1, l + 1), u), v), w); }; };
  const [a, b, c, e] = [grid(6), grid(12), grid(24), grid(24)];
  const d = new Uint8Array(n * n * n * 2);
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = ((z * n + y) * n + x) * 2; const [u, v, w] = [x / n, y / n, z / n]; d[i] = (a(u * 6, v * 6, w * 6) * 0.53 + b(u * 12, v * 12, w * 12) * 0.28 + c(u * 24, v * 24, w * 24) * 0.19) * 255; d[i + 1] = e(u * 24, v * 24, w * 24) * 255; }
  const t = new THREE.Data3DTexture(d, n, n, n);
  t.format = THREE.RGFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
  return (fog3 = t);
}
/** The fire around a ship that falls through thin air at six kilometres a second. It lives in the space of the ship, whose dark side meets the air. */
export function plasma(strong = 1): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const g = new THREE.BoxGeometry(44, 211, 315).translate(0, -31.5, 137.5);
  const m = new THREE.ShaderMaterial({
    ...ADD, side: THREE.BackSide, depthTest: false, uniforms: { uTime: U.uTime, uSteps: U.uSteps, uStrong: { value: strong }, uSmoke: { value: smoke3() } },
    vertexShader: 'varying vec3 vP; varying vec3 vEye; void main(){ vP = position; vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      precision highp sampler3D;
      varying vec3 vP; varying vec3 vEye; uniform float uTime; uniform float uStrong; uniform float uSteps; uniform sampler3D uSmoke;
      float broad(float y) { float k = clamp((y - 33.0) / 24.0, 0.0, 1.0); return 6.1 * sqrt(max(0.0, 1.0 - k * k)) * smoothstep(5.0, 6.4, y); }
      void main(){
        vec3 d = normalize(vP - vEye); vec3 lo = vec3(-22.0, -137.0, -20.0), hi = vec3(22.0, 74.0, 295.0);
        vec3 a = (lo - vEye) / d, b = (hi - vEye) / d; vec3 n = min(a, b), f = max(a, b); float t0 = max(0.0, max(n.x, max(n.y, n.z))), t1 = min(f.x, min(f.y, f.z));
        vec3 flow = normalize(vec3(0.0, -0.34, 0.94)); vec3 e2 = normalize(cross(flow, vec3(1.0, 0.0, 0.0))); if (e2.y < 0.0) e2 = -e2;
        float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy + mod(uTime * 60.0, 64.0) * 5.588, vec2(0.06711056, 0.00583715)))); float l = max(0.0, t1 - t0) / uSteps; vec3 sum = vec3(0.0); float clear = 1.0;
        int count = int(uSteps);
        for (int i = 0; i < count; i++) {
          vec3 p = vEye + d * (t0 + (float(i) + jit) * l); float r = length(p.xz); float R = broad(p.y);
          if (r < R - 0.35 && p.y > 6.0 && p.y < 56.5) break;
          // Where the air is pressed together in front of the belly
          float w = -dot(normalize(vec3(p.x, 0.0, p.z) + 0.0001), vec3(0.0, 0.0, 1.0));
          float ends = smoothstep(3.0, 7.5, p.y) * smoothstep(60.0, 54.0, p.y); float off = r - R;
          float front = exp(-max(0.0, off - 0.25) * 0.85) * smoothstep(-0.35, 0.75, w) * ends * step(0.0, off + 0.5);
          // and the long tail behind it
          float t = dot(p - vec3(0.0, 31.0, 0.0), flow); float q = dot(p - vec3(0.0, 31.0, 0.0), e2) ; float y2 = 31.0 + q / max(0.2, e2.y) * 0.94;
          float wide = broad(clamp(y2, 6.5, 55.0)) * (1.0 + t * 0.0035); float over = max(0.0, abs(y2 - 31.0) - 24.5 - t * 0.02); float sd = length(vec2(max(0.0, abs(p.x) - wide * 0.8), over * 0.8));
          float streak = texture(uSmoke, vec3(p.x * 0.62, q * 0.62, t * 0.021 - uTime * 2.0) / 6.0).r; float fine = texture(uSmoke, vec3(p.x * 2.6, q * 2.6, t * 0.04 - uTime * 1.5) / 24.0).g;
          float edge = exp(-abs(abs(p.x) - wide * (0.88 + 0.2 * streak)) * (0.95 - min(0.6, t * 0.006))) * step(over, 0.01) + exp(-abs(over - 0.4) * 0.6) * 0.6 * step(abs(p.x), wide);
          float tail = step(0.0, t) * (edge * 0.8 + 0.3 * exp(-sd * 0.5)) * exp(-max(t, 0.0) / 58.0) * smoothstep(0.3, 0.72, streak * 0.8 + fine * 0.28) * smoothstep(0.0, 9.0, t + 4.0);
          vec3 hot = mix(vec3(1.0, 0.42, 0.13), vec3(1.0, 0.8, 0.55), front * front) * front * 0.3;
          vec3 cool = mix(vec3(1.0, 0.34, 0.11), vec3(0.55, 0.17, 0.2), smoothstep(10.0, 110.0, t)) * tail * 0.15;
          sum += (hot + cool) * l * clear; clear *= exp(-(front * 0.05 + tail * 0.012) * l);
        }
        gl_FragColor = vec4(sum * uStrong * 1.25, (1.0 - clear) * 0.35 * min(1.0, uStrong));
      }`,
  });
  const x = new THREE.Mesh(g, m);
  x.frustumCulled = false;
  x.renderOrder = 5;
  return x;
}

/** A lump of hull that glows where the air hits it. It flies towards -z of its parent. */
export const lump = (hot = 1) => new THREE.ShaderMaterial({
  uniforms: { ...U, uHot: { value: hot } },
  vertexShader: 'varying vec3 vW; varying vec3 vGo; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vGo = normalize(mat3(modelMatrix) * position); gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `varying vec3 vW; varying vec3 vGo; uniform float uHot; ${AIR} void main(){ vec3 n = normalize(cross(dFdx(vW), dFdy(vW))); float r = fract(sin(dot(floor(n * 9.0), vec3(12.9, 78.2, 37.7))) * 43758.5); gl_FragColor = vec4(through(vec3(0.05, 0.042, 0.04) * (uSkyCol + uSunCol * 7.0 * max(0.0, dot(n, uSunDir)) * step(0.5, uHot)) + vec3(1.0, 0.25, 0.05) * (0.15 + 3.2 * r * r) * uHot, vW, cameraPosition), 1.0); }`,
});
/** A burning piece with its tail. Points along +z. */
export function trail(long: number, wide: number, hot = 1): THREE.Mesh {
  // Round in front like a drop, and wider and wider behind
  const g = new THREE.LatheGeometry(Array.from({ length: 41 }, (_, i) => { const t = (i / 40) ** 1.8; return new THREE.Vector2(wide * (0.6 + 1.5 * t) * Math.sqrt(Math.min(1, t / 0.045)) + 0.001, t * long); }), 28).rotateX(Math.PI / 2);
  const m = new THREE.ShaderMaterial({
    ...ADD, side: THREE.DoubleSide, uniforms: { ...U, uHot: { value: hot }, uLong: { value: long } },
    vertexShader: 'varying vec3 vP; varying vec3 vN; varying vec3 vV; varying vec3 vAt; void main(){ vP = position; vN = normalize(normalMatrix * normal); vec4 v = modelViewMatrix * vec4(position, 1.0); vV = -v.xyz; vAt = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * v; }',
    fragmentShader: /* glsl */`
      varying vec3 vP; varying vec3 vN; varying vec3 vV; varying vec3 vAt; uniform float uHot; uniform float uLong; ${AIR} ${NOISE}
      void main(){
        float t = vP.z / uLong; float f = pow(abs(dot(normalize(vN), normalize(vV))), 2.2); float s = f31(vec3(vP.xy * 1.4, vP.z * 0.05 + uHot * 30.0));
        float k = f * pow(1.0 - t, 2.2) * smoothstep(0.2, 0.7, s + 0.45 * (1.0 - t)) * smoothstep(0.0, 0.05, t);
        vec3 c = mix(vec3(1.0, 0.72, 0.42) * 5.0, mix(vec3(1.0, 0.32, 0.09) * 1.5, vec3(0.5, 0.2, 0.2) * 0.3, smoothstep(0.1, 0.8, t)), smoothstep(0.0, 0.14, t)) * k * uHot;
        gl_FragColor = vec4(c * hazeTo(cameraPosition, vAt, 1.0), k * 0.25);
      }`,
  });
  const x = new THREE.Mesh(g, m);
  x.renderOrder = 4;
  return x;
}

/** The flame of an engine in thin air: bright at the bell, and then broad and pale. Points down. */
export function flame(long = 60, wide = 1.1): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const pts = Array.from({ length: 40 }, (_, i) => { const t = i / 39; return new THREE.Vector2(wide * (1 + 2.6 * Math.pow(t, 0.7)) * (1 - 0.25 * t), -t * long); });
  const m = new THREE.ShaderMaterial({
    ...ADD, side: THREE.DoubleSide, uniforms: { ...U, uLong: { value: long }, uForce: { value: 1 } },
    vertexShader: 'varying float vT; varying vec3 vN; varying vec3 vV; varying vec3 vAt; uniform float uLong; void main(){ vT = -position.y / uLong; vN = normalize(normalMatrix * normal); vec4 v = modelViewMatrix * vec4(position, 1.0); vV = -v.xyz; vAt = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * v; }',
    fragmentShader: /* glsl */`
      varying float vT; varying vec3 vN; varying vec3 vV; varying vec3 vAt; uniform float uForce; ${AIR} ${NOISE}
      void main(){
        float f = pow(abs(dot(normalize(vN), normalize(vV))), 1.7) * uForce; float ring = 1.0 + 0.55 * sin(vT * 60.0) * exp(-vT * 7.0);
        float k = f * exp(-vT * 3.6) * (1.0 - vT) * ring * (0.75 + 0.5 * n31(vAt * 0.8 + uTime));
        gl_FragColor = vec4(mix(vec3(1.0, 0.86, 0.72) * 7.0, vec3(0.85, 0.5, 0.62) * 1.6, smoothstep(0.0, 0.3, vT)) * k * hazeTo(cameraPosition, vAt, 1.0), k * 0.3);
      }`,
  });
  const x = new THREE.Mesh(new THREE.LatheGeometry(pts, 36), m);
  x.renderOrder = 4;
  return x;
}

let puffTexture: THREE.DataTexture | undefined;
/** Four clouds in one picture: the slope of their skin, and how thick they are. */
export function clouds(): THREE.DataTexture {
  if (puffTexture) return puffTexture;
  const n = 256;
  const d = new Uint8Array(n * n * 4);
  const h = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const c = (x >> 7) + (y >> 7) * 2;
    const [u, v] = [((x & 127) - 63.5) / 64, ((y & 127) - 63.5) / 64];
    const r = Math.hypot(u, v) + fbm(u * 2.2 + c * 9, v * 2.2, 5, 0.55) * 0.42;
    h[y * n + x] = smooth(0.86, 0.1, r) * (0.72 + 0.5 * fbm(u * 5 + c * 4, v * 5 + 7, 4, 0.6)) * smooth(1, 0.8, Math.hypot(u, v));
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x;
    const at = (a: number, b: number) => h[Math.min(n - 1, Math.max(0, b)) * n + Math.min(n - 1, Math.max(0, a))];
    d[i * 4] = 128 - Math.max(-127, Math.min(127, (at(x + 2, y) - at(x - 2, y)) * 420));
    d[i * 4 + 1] = 128 - Math.max(-127, Math.min(127, (at(x, y + 2) - at(x, y - 2)) * 420));
    d[i * 4 + 2] = 255;
    d[i * 4 + 3] = Math.max(0, Math.min(1, h[i])) * 255;
  }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return (puffTexture = t);
}
export interface Puff { x: number; y: number; z: number; size: number; thick: number; flat?: number }
/** Dust that hangs in the air. Every light that is named shines on it. */
export function dust(list: Puff[], o: { color?: [number, number, number]; lamps?: { at: THREE.Vector3; color: [number, number, number]; power: number }[]; seed?: number; eye: THREE.Vector3 }): THREE.Mesh {
  const r = dice(o.seed ?? 3);
  // From far to near, or they would cover each other wrongly.
  const sorted = [...list].sort((a, b) => Math.hypot(b.x - o.eye.x, b.z - o.eye.z) - Math.hypot(a.x - o.eye.x, a.z - o.eye.z));
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(sorted.flatMap(p => [p.x, p.y, p.z, p.size])), 4));
  g.setAttribute('more', new THREE.InstancedBufferAttribute(new Float32Array(sorted.flatMap(p => [p.thick, Math.floor(r() * 4), (r() - 0.5) * 1.6, p.flat ?? 0.7])), 4));
  g.instanceCount = sorted.length;
  const lamps = [...(o.lamps ?? [])];
  while (lamps.length < 3) lamps.push({ at: new THREE.Vector3(), color: [0, 0, 0], power: 0 });
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { ...U, uMap: { value: clouds() }, uColor: { value: new THREE.Vector3(...(o.color ?? [0.5, 0.31, 0.19])) }, uLampAt: { value: lamps.map(l => l.at) }, uLampCol: { value: lamps.map(l => new THREE.Vector3(...l.color).multiplyScalar(l.power)) }, uPower: { value: 1 } },
    vertexShader: /* glsl */`
      attribute vec4 at; attribute vec4 more; varying vec2 vUv; varying vec3 vAt; varying vec2 vMore; varying vec3 vR; varying vec3 vU;
      void main(){
        vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); vec3 u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); vec2 q = position.xy; float s = sin(more.z), c = cos(more.z); vec2 t = vec2(q.x * c - q.y * s, q.x * s + q.y * c);
        vUv = (q * 0.495 + 0.5 + vec2(mod(more.y, 2.0), floor(more.y / 2.0))) * 0.5; vR = r * c + u * s; vU = u * c - r * s; vMore = vec2(more.x, at.w);
        vAt = at.xyz + (r * t.x + u * t.y * more.w) * at.w; gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vUv; varying vec3 vAt; varying vec2 vMore; varying vec3 vR; varying vec3 vU; uniform sampler2D uMap; uniform vec3 uColor; uniform vec3 uLampAt[3]; uniform vec3 uLampCol[3]; uniform float uPower; ${AIR}
      void main(){
        vec4 t = texture2D(uMap, vUv); float a = t.a * vMore.x; if (a < 0.003) discard;
        vec3 e = normalize(cameraPosition - vAt); vec3 n = normalize(vR * (t.r - 0.5) * 2.0 + vU * (t.g - 0.5) * 2.0 + e * 0.8);
        float c = dot(-e, uSunDir); vec3 light = uSunCol * uPower * (0.35 * clamp(dot(n, uSunDir) * 0.6 + 0.4, 0.0, 1.0) + hg(c, 0.6) * 1.4 * (1.0 - t.a * 0.6)) + uSkyCol * (0.55 + 0.45 * n.y);
        for (int i = 0; i < 3; i++) { vec3 d = uLampAt[i] - vAt; float l = dot(d, d); light += uLampCol[i] * (clamp(dot(n, normalize(d)) * 0.5 + 0.5, 0.0, 1.0)) / (l + vMore.y * vMore.y * 0.5 + 1.0); }
        // Close to the lens it fades, or one would fly through paper.
        a *= smoothstep(0.2, 1.0, length(cameraPosition - vAt) / (vMore.y * 1.3));
        gl_FragColor = vec4(through(uColor * light, vAt, cameraPosition), a);
      }`,
  });
  const x = new THREE.Mesh(g, m);
  x.frustumCulled = false;
  x.renderOrder = 3;
  return x;
}

/** The light of a lamp in dusty air. Starts at the lamp and looks along -y. */
export function beam(long: number, angle: number, color: [number, number, number], strong: number): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const g = new THREE.ConeGeometry(Math.tan(angle) * long, long, 48, 1, true).translate(0, -long / 2, 0);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uLong: { value: long }, uCol: { value: new THREE.Vector3(...color).multiplyScalar(strong) }, uTan: { value: Math.tan(angle) }, uTime: U.uTime },
    vertexShader: 'varying vec3 vP; varying vec3 vN; varying vec3 vV; varying vec3 vAt; void main(){ vP = position; vN = normalize(normalMatrix * normal); vec4 v = modelViewMatrix * vec4(position, 1.0); vV = -v.xyz; vAt = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * v; }',
    fragmentShader: /* glsl */`
      varying vec3 vP; varying vec3 vN; varying vec3 vV; varying vec3 vAt; uniform float uLong; uniform vec3 uCol; uniform float uTime; ${NOISE}
      void main(){ float t = -vP.y / uLong; float f = pow(abs(dot(normalize(vN), normalize(vV))), 2.4); float k = f * (1.0 - t) * (1.0 - t) / (0.04 + t * 2.2) * smoothstep(0.0, 0.02, t) * (0.45 + 0.95 * f31(vAt * vec3(0.5, 0.9, 0.5) + vec3(uTime, 0.0, 0.0))); gl_FragColor = vec4(uCol * k, 1.0); }`,
  });
  const x = new THREE.Mesh(g, m);
  x.renderOrder = 4;
  return x;
}
