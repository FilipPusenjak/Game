// The wall of dust: a storm that comes over the plain like a mountain range. Its skin is made of round clouds that roll upwards.
import * as THREE from 'three';
import { AIR, U } from './air';
import { clamp, dice } from './noise';
import { WIND } from './rules/dark';

const N = 512;
let skin: THREE.DataTexture | undefined;
/** Clouds like cauliflower, from large to small. The picture repeats. Red and green: how the skin slants. Blue: how far it stands out. */
function billows(): THREE.DataTexture {
  if (skin) return skin;
  const h = new Float32Array(N * N);
  for (const [cells, much, seed] of [[5, 0.52, 3], [11, 0.26, 7], [23, 0.14, 11], [49, 0.08, 19]]) {
    const r = dice(seed * 97);
    const at = Array.from({ length: cells * cells }, () => [r(), r(), 1.02 + r() * 0.42]);
    const k = cells / N;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const [u, v] = [x * k, y * k];
      const [i, j] = [Math.floor(u), Math.floor(v)];
      let [best, sum, all] = [0, 0, 0];
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        const [p, q] = [i + a, j + b];
        const c = at[((q + cells) % cells) * cells + ((p + cells) % cells)];
        const [dx, dy] = [p + c[0] - u, q + c[1] - v];
        const d = 1 - (dx * dx + dy * dy) / (c[2] * c[2]);
        if (d > best) best = d;
        // Where two clouds meet there is a soft fold and no sharp edge.
        if (d > 0) { const w = Math.exp(d * 13); sum += w * Math.sqrt(d); all += w; }
      }
      h[y * N + x] += (all ? sum / all : 0) ** 1.6 * much;
    }
  }
  const d = new Uint8Array(N * N * 4);
  const g = (x: number, y: number) => h[((y + N) % N) * N + ((x + N) % N)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4;
    d[i] = clamp((g(x + 1, y) - g(x - 1, y)) * 7 * 0.5 + 0.5) * 255;
    d[i + 1] = clamp((g(x, y + 1) - g(x, y - 1)) * 7 * 0.5 + 0.5) * 255;
    d[i + 2] = clamp(h[y * N + x]) * 255;
    d[i + 3] = 255;
  }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return (skin = t);
}

const SHAPE = /* glsl */`
  uniform sampler2D uSkin; uniform vec3 uFront; uniform vec2 uWind; uniform vec4 uSize; uniform float uRoll;
  /** how far the storm stands out in front of its line, at so many metres to the side and so high (0 to 1) */
  float lead(float side, float k) {
    float a = abs(side); float wing = 0.24 * max(0.0, a - 700.0) * smoothstep(700.0, 2600.0, a);
    return wing + uSize.y * (0.16 * sin(min(k * 5.0, 3.14159)) - 0.34 * k * k) ;
  }
  /** how the skin slants around a place, and how far it stands out there */
  vec3 rise(vec2 p, float e, float soft) { float h = textureLod(uSkin, p, soft).b; return vec3(textureLod(uSkin, p + vec2(e, 0.0), soft).b - textureLod(uSkin, p - vec2(e, 0.0), soft).b, textureLod(uSkin, p + vec2(0.0, e), soft).b - textureLod(uSkin, p - vec2(0.0, e), soft).b, h); }
  /** how blurred the picture has to be at a place: whoever looks along the wall would see stripes otherwise */
  #define BLUR(p, least) max(least, log2(max(1.0, 512.0 * max(length(dFdx(p)), length(dFdy(p))))) + 0.4)
  float bulge(float side, float y) { vec2 w = (texture2D(uSkin, vec2(side / 7300.0, y / 5200.0)).xy - 0.5) * 0.5; return (textureLod(uSkin, vec2(side / 3900.0, y / 3100.0 - uRoll * 0.006) + w * 0.3, 4.0).b - 0.45) * 620.0 + (textureLod(uSkin, vec2(side / 1250.0 + 0.3, y / 1050.0 - uRoll * 0.02) + w, 3.5).b - 0.45) * 190.0; }
`;

export class Wall {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private u = { uSkin: { value: billows() }, uFront: { value: new THREE.Vector3() }, uWind: { value: new THREE.Vector2(WIND.x, WIND.z) }, uSize: { value: new THREE.Vector4(15000, 2100, 1, 0) }, uRoll: { value: 0 }, uFade: { value: 1 } };
  constructor(private ground: (x: number, z: number) => number) {
    const [a, b] = [260, 76];
    const p = new Float32Array((a + 1) * (b + 1) * 3);
    const index: number[] = [];
    for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) { const s = (i / a) * 2 - 1; const k = j / b; p.set([Math.sign(s) * (0.35 * Math.abs(s) + 0.65 * Math.abs(s) ** 2.6), k ** 1.25, 0], (j * (a + 1) + i) * 3); if (i < a && j < b) { const q = j * (a + 1) + i; index.push(q, q + 1, q + a + 1, q + 1, q + a + 2, q + a + 1); } }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setIndex(index);
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U, ...this.u },
      vertexShader: /* glsl */`
        varying vec3 vAt; varying vec3 vQ; ${SHAPE}
        void main(){
          float side = position.x * uSize.x; float k = position.y; float own = side + uFront.z;
          float top = uSize.y * (0.74 + 0.4 * texture2D(uSkin, vec2(own / 9000.0, 0.13)).b + 0.14 * texture2D(uSkin, vec2(own / 2300.0, 0.57)).b);
          float y = k * top; float out1 = bulge(own, y) * smoothstep(0.0, 0.4, k) * uSize.z * mix(1.0, 0.14, smoothstep(900.0, 3200.0, abs(side)));
          float l = uFront.x + lead(side, k) + out1;
          vec2 at = uWind * l + vec2(-uWind.y, uWind.x) * own;
          vQ = vec3(own, y, k); vAt = vec3(at.x, uFront.y + y + out1 * 0.3 * k, at.y); gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
        }`,
      fragmentShader: /* glsl */`
        varying vec3 vAt; varying vec3 vQ; uniform float uFade; ${AIR} ${SHAPE}
        void main(){
          float side = vQ.x, y = vQ.y, k = vQ.z; float far = length(cameraPosition - vAt);
          float near = smoothstep(2600.0, 300.0, far);
          // Large clouds first. They lean over, and smaller ones sit on them, and smaller ones on those.
          vec2 w = (texture2D(uSkin, vec2(side / 7300.0, y / 5200.0)).xy - 0.5) * 0.5;
          vec2 pa = vec2(side / 3900.0, y / 3100.0 - uRoll * 0.006) + w * 0.3; vec2 pb = vec2(side / 1250.0 + 0.3, y / 1050.0 - uRoll * 0.02) + w; vec2 pc = vec2(side / 330.0 + 0.1, y / 300.0 - uRoll * 0.06) + w; vec2 pd = vec2(side / 71.0, y / 67.0 - uRoll * 0.15);
          vec3 ha = rise(pa, 0.022, BLUR(pa, 4.0)), hb = rise(pb, 0.02, BLUR(pb, 3.5)), hc = rise(pc, 0.016, BLUR(pc, 3.0)); vec3 D = texture2D(uSkin, pd).rgb;
          // Whoever looks along the wall sees its clouds squeezed together. There only the large ones count.
          float facing = smoothstep(0.1, 0.55, abs(dot(normalize(vAt - cameraPosition), vec3(uWind.x, 0.0, uWind.y))));
          vec2 s = ha.xy * mix(2.2, 4.6, facing) + hb.xy * 3.0 * facing + hc.xy * 1.5 * facing * facing + (D.xy - 0.5) * 0.6 * near * facing;
          vec3 wind = vec3(uWind.x, 0.0, uWind.y); vec3 across = vec3(-uWind.y, 0.0, uWind.x);
          vec3 n = normalize(wind + vec3(0.0, mix(0.0, 0.9, smoothstep(0.1, 1.0, k)), 0.0) - across * s.x - vec3(0.0, 1.0, 0.0) * s.y);
          float deep = ha.z * 0.5 + hb.z * 0.32 + hc.z * 0.18; float open = smoothstep(0.34, 0.66, deep) * (0.45 + 0.55 * smoothstep(0.3, 0.62, hb.z)) * (0.7 + 0.3 * smoothstep(0.3, 0.6, hc.z));
          float c = dot(normalize(vAt - cameraPosition), uSunDir);
          // The light comes a little from the side and from above, or one would see no shape in it.
          vec3 from = normalize(uSunDir * vec3(1.0, 0.0, 1.0) * 0.62 + across * 0.62 + vec3(0.0, 0.52, 0.0));
          float sun = max(0.0, dot(n, from) * 1.05 - 0.08) * mix(0.16, 1.0, open);
          vec3 dust = mix(vec3(0.25, 0.1, 0.045), vec3(0.47, 0.235, 0.115), smoothstep(0.0, 0.8, k + (deep - 0.5) * 0.6));
          vec3 col = dust * (uSunCol * uSunPow * (sun * 0.62 + hg(c, 0.5) * 0.9 * smoothstep(0.75, 1.0, k)) * mix(0.42, 1.0, smoothstep(0.0, 0.7, k)) + uSkyCol * (0.12 + 0.5 * open) * (0.6 + 0.4 * n.y) + uHorizon * 0.1 * (1.0 - k));
          // Below it drags the ground along: there it is darkest.
          col *= mix(0.4, 1.0, smoothstep(0.0, 0.3, k));
          float a = smoothstep(1.0, 0.86, k + (0.62 - deep) * 0.22) * uFade;
          // It has no hard edge, and no end: far away it gets lost in the haze.
          vec3 g = cross(dFdx(vAt), dFdy(vAt)); a *= smoothstep(0.0, 0.05, abs(dot(normalize(g), normalize(vAt - cameraPosition)))) * smoothstep(14500.0, 8000.0, abs(side - uFront.z) + (ha.z - 0.5) * 3000.0);
          // Its feet are fingers of sand.
          a *= smoothstep(-0.01, 0.02, k + (hc.z - 0.5) * 0.03) ;
          if (a < 0.004) discard;
          gl_FragColor = vec4(through(col, vAt, cameraPosition), a);
        }`,
    });
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }
  /** "front" is how far it has come along the wind, counted from "from". "eye" decides where its wings are. */
  show(from: { x: number; z: number }, front: number, t: number, eye: THREE.Vector3, fade: number) {
    this.mesh.visible = fade > 0.01;
    if (!this.mesh.visible) return;
    const l = from.x * WIND.x + from.z * WIND.z + front;
    const side = -eye.x * WIND.z + eye.z * WIND.x;
    const [x, z] = [l * WIND.x - side * WIND.z, l * WIND.z + side * WIND.x];
    this.u.uFront.value.set(l, this.ground(x, z) - 40, side);
    this.u.uRoll.value = t;
    this.u.uFade.value = fade;
    // The closer it is, the smaller its clouds may stand out, or they would reach over whoever looks at them.
    this.u.uSize.value.z = clamp((eye.x * WIND.x + eye.z * WIND.z - l) / 700, 0.12, 1);
  }
  clear() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
