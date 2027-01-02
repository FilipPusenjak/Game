// What a film camera does to a picture: soft dark corners between things, glow around lights, film colours, a little grain.
import * as THREE from 'three';

const VERTEX = 'varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const FAR = /* glsl */`
  uniform sampler2D tDepth; uniform vec2 uRange;
  float far(ivec2 n) { float z = texelFetch(tDepth, clamp(n, ivec2(0), textureSize(tDepth, 0) - 1), 0).r; return min(30000.0, uRange.x * uRange.y / max(uRange.y - z * (uRange.y - uRange.x), 0.0001)); }
  float metres(vec2 uv) { return far(ivec2(floor(uv * vec2(textureSize(tDepth, 0)) + 0.25))); }
  float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }`;
const CORNERS = /* glsl */`
  varying vec2 vUv; ${FAR} uniform vec2 uSize; uniform vec2 uView; uniform float uReach;
  vec3 place(vec2 uv) { vec2 full = vec2(textureSize(tDepth, 0)); ivec2 n = ivec2(floor(uv * full + 0.25)); float d = far(n); return vec3(((vec2(n) + 0.5) / full * 2.0 - 1.0) * uView * d, -d); }
  float ring(vec3 p, vec3 n, float reach, float turn, vec2 e) {
    float wide = clamp(reach / (uView.y * -p.z) * 0.5, 2.5 * e.y, 0.16); float sum = 0.0;
    for (int i = 0; i < SAMPLES; i++) {
      float k = (float(i) + 0.5) / float(SAMPLES); float a = turn + float(i) * 2.39996;
      vec3 v = place(vUv + vec2(cos(a) * uView.y / uView.x, sin(a)) * wide * k) - p; float d2 = dot(v, v);
      sum += max(0.0, dot(v, n) / sqrt(d2 + 0.0001) - 0.07 - 0.0004 * -p.z) * max(0.0, 1.0 - d2 / (reach * reach)) * (0.6 + 0.8 * k);
    }
    return sum * 2.4 / float(SAMPLES);
  }
  void main(){
    vec3 p = place(vUv);
    if (-p.z > 900.0) { gl_FragColor = vec4(1.0, -p.z, 0.0, 1.0); return; }
    vec2 e = 1.0 / uSize;
    vec3 l = p - place(vUv - vec2(e.x, 0.0)); vec3 r = place(vUv + vec2(e.x, 0.0)) - p; vec3 b = p - place(vUv - vec2(0.0, e.y)); vec3 t = place(vUv + vec2(0.0, e.y)) - p;
    vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(b.z) < abs(t.z) ? b : t));
    float turn = ign(gl_FragCoord.xy) * 6.2832;
    // Once for folds and bolts, and once for the dark place under a ship.
    float ao = max(0.0, 1.0 - ring(p, n, uReach * 0.22, turn, e)) * max(0.0, 1.0 - ring(p, n, uReach * (1.0 + -p.z * 0.02), turn + 2.0, e));
    gl_FragColor = vec4(mix(ao, 1.0, smoothstep(500.0, 900.0, -p.z)), -p.z, 0.0, 1.0);
  }`;
const SMOOTH = /* glsl */`
  varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uStep;
  void main(){
    vec2 c = texture2D(tMap, vUv).rg; float sum = c.r; float all = 1.0;
    for (int i = -3; i <= 3; i++) { if (i == 0) continue; vec2 s = texture2D(tMap, vUv + uStep * float(i)).rg; float w = exp(-float(i * i) * 0.12) * max(0.0, 1.0 - abs(s.g - c.g) / (0.05 + 0.02 * c.g)); sum += s.r * w; all += w; }
    gl_FragColor = vec4(sum / all, c.g, 0.0, 1.0);
  }`;
/** Half as large, with how far out of focus every point is. */
const HALVE = /* glsl */`
  varying vec2 vUv; uniform sampler2D tMap; uniform sampler2D tCorner; uniform vec2 uSize; uniform vec3 uLens; ${FAR}
  void main(){
    vec2 e = 0.5 / uSize; vec3 c = vec3(0.0);
    for (int i = 0; i < 4; i++) c += min(texture2D(tMap, vUv + e * (vec2(float(i & 1), float(i >> 1)) - 0.5)).rgb, 40.0);
    float ao = texture2D(tCorner, vUv).r; c *= 0.25 * mix(ao, 1.0, smoothstep(1.0, 3.0, max(c.r, c.b) * 0.25));
    float d = metres(vUv); gl_FragColor = vec4(c, clamp((1.0 - uLens.x / d) * uLens.y, -uLens.z, uLens.z));
  }`;
const BOKEH = /* glsl */`
  varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uSize;
  float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
  void main(){
    vec4 c = texture2D(tMap, vUv); float r = max(abs(c.a), 0.0); float turn = ign(gl_FragCoord.xy) * 6.2832; vec2 e = 1.0 / uSize;
    vec3 sum = c.rgb; float all = 1.0; float big = r;
    for (int i = 0; i < 90; i++) {
      float a = turn * 0.35 + float(i) * 2.39996; float k = sqrt((float(i) + 0.6) / 90.0) * REACH;
      vec4 s = texture2D(tMap, vUv + vec2(cos(a), sin(a)) * k * e);
      float w = smoothstep(k - 1.0, k + 1.0, s.a > c.a + 0.5 ? min(abs(s.a), r + 0.5) : abs(s.a));
      sum += s.rgb * w; all += w; big = max(big, w * abs(s.a));
    }
    gl_FragColor = vec4(sum / all, max(r, big * 0.8));
  }`;
const DOWN = /* glsl */`
  varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uSize; uniform float uOver;
  vec3 at(vec2 o) { vec3 c = texture2D(tMap, vUv + o / uSize).rgb; if (uOver > 0.0) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(uOver * 0.6, uOver * 2.2, l); } return min(c, 60.0); }
  void main(){
    vec3 c = at(vec2(0.0)) * 0.25 + (at(vec2(-1.0, -1.0)) + at(vec2(1.0, -1.0)) + at(vec2(-1.0, 1.0)) + at(vec2(1.0, 1.0))) * 0.125 + (at(vec2(-2.0, 0.0)) + at(vec2(2.0, 0.0)) + at(vec2(0.0, -2.0)) + at(vec2(0.0, 2.0))) * 0.0625;
    gl_FragColor = vec4(c, 1.0);
  }`;
const UP = /* glsl */`
  varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uSize; uniform float uPart;
  void main(){
    vec2 e = 1.0 / uSize; vec3 c = vec3(0.0);
    for (int i = 0; i < 8; i++) { float a = float(i) * 0.7854; c += texture2D(tMap, vUv + e * vec2(cos(a), sin(a)) * 1.1).rgb; }
    gl_FragColor = vec4(c * 0.125, uPart);
  }`;
const LAST = /* glsl */`
  varying vec2 vUv; uniform sampler2D tMap; uniform sampler2D tSoft; uniform sampler2D tCorner; uniform sampler2D tGlow; uniform vec2 uSize;
  uniform float uGlow; uniform float uBlur; uniform float uLight; uniform float uBlack; uniform float uFlash; uniform float uTime; uniform float uRich; uniform vec3 uTint; uniform float uBars; uniform float uSharp;
  // A picture that is stretched over a large screen gets soft. This gives the small edges back, and leaves alone what is sharp already.
  vec3 tame(vec2 uv) { vec3 c = min(texture2D(tMap, uv).rgb, 200.0); return sqrt(c / (1.0 + max(c.r, max(c.g, c.b)))); }
  vec3 crisp(vec2 uv) {
    vec2 e = 1.0 / uSize; vec3 c = tame(uv), a = tame(uv + vec2(0.0, e.y)), b = tame(uv - vec2(0.0, e.y)), d = tame(uv + vec2(e.x, 0.0)), f = tame(uv - vec2(e.x, 0.0));
    vec3 low = min(c, min(min(a, b), min(d, f))), high = max(c, max(max(a, b), max(d, f)));
    vec3 w = -sqrt(clamp(min(low, 1.0 - high) / max(high, 0.0001), 0.0, 1.0)) * uSharp;
    c = clamp((c + (a + b + d + f) * w) / (1.0 + 4.0 * w), 0.0, 0.995); c *= c;
    return c / (1.0 - max(c.r, max(c.g, c.b)));
  }
  // The film curve that cinemas use (ACES, after Stephen Hill): bright things lose their colour slowly, and dark ones keep their depth.
  vec3 film(vec3 c) {
    c = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * c;
    c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.4329510) + 0.238081);
    return clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * c, 0.0, 1.0);
  }
  void main(){
    vec3 c = crisp(vUv); float top = max(c.r, c.b);
    c *= mix(texture2D(tCorner, vUv).r, 1.0, smoothstep(1.0, 3.0, top));
    if (uBlur > 0.0) { vec4 s = texture2D(tSoft, vUv); c = mix(c, s.rgb, smoothstep(0.7, 1.8, s.a)); }
    c += texture2D(tGlow, vUv).rgb * uGlow;
    vec2 q = vUv - 0.5; c *= uLight * (1.0 - 0.42 * smoothstep(0.1, 1.0, dot(q, q) * 2.0));
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c = max(vec3(0.0), mix(vec3(l), c, uRich)) * mix(uTint, vec3(1.0), smoothstep(0.0, 0.35, l));
    c = min(vec3(1.0), film(c * 1.25) + vec3(1.0, 0.72, 0.45) * uFlash) * (1.0 - uBlack);
    c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0031308)), vec3(0.41667)) - 0.055, step(0.0031308, c));
    vec3 m = fract(vec3(gl_FragCoord.xyx + mod(floor(uTime * 24.0), 61.0) * vec3(5.0, 11.0, 5.0)) * vec3(0.1031, 0.1030, 0.0973)); m += dot(m, m.yzx + 33.33);
    c += (fract((m.x + m.y) * m.z) - 0.5) * 0.018;
    if (abs(q.y) > 0.5 - uBars) c = vec3(0.0);
    gl_FragColor = vec4(c, 1.0);
  }`;

const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, defines: Record<string, number | string> = {}) =>
  new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false, fog: false });
const v2 = () => ({ value: new THREE.Vector2(4, 4) });
const map = () => ({ value: null as THREE.Texture | null });

export class Lens {
  /** how far away the sharpest thing is, and how soft the rest. 0 is sharp everywhere. */
  focus = 10;
  open = 0;
  glow = 0.05;
  light = 1;
  rich = 1.06;
  tint = new THREE.Vector3(0.9, 0.97, 1.12);
  black = 0;
  flash = 0;
  bars = 0;
  reach = 1.1;
  /** how much of the small edges it gives back. More than 0.15 draws lines around everything */
  sharp = 0.1;
  private main: THREE.WebGLRenderTarget;
  private half: THREE.WebGLRenderTarget;
  private soft: THREE.WebGLRenderTarget;
  private corner: THREE.WebGLRenderTarget[];
  private glows: THREE.WebGLRenderTarget[];
  private quad = new THREE.Mesh(new THREE.BufferGeometry(), undefined as unknown as THREE.Material);
  private eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private depth = map();
  private range = { value: new THREE.Vector2() };
  private pCorner = pass(CORNERS, { tDepth: this.depth, uRange: this.range, uSize: v2(), uView: v2(), uReach: { value: 1 } }, { SAMPLES: 12 });
  private pSmooth = pass(SMOOTH, { tMap: map(), uStep: v2() });
  private pHalve = pass(HALVE, { tDepth: this.depth, uRange: this.range, tMap: map(), tCorner: map(), uSize: v2(), uLens: { value: new THREE.Vector3() } });
  private pBokeh = pass(BOKEH, { tMap: map(), uSize: v2() }, { REACH: '26.0' });
  private pDown = pass(DOWN, { tMap: map(), uSize: v2(), uOver: { value: 1 } });
  private pUp = pass(UP, { tMap: map(), uSize: v2(), uPart: { value: 0.5 } });
  private pLast = pass(LAST, { tMap: map(), tSoft: map(), tCorner: map(), tGlow: map(), uSize: v2(), uGlow: { value: 0 }, uBlur: { value: 0 }, uLight: { value: 1 }, uBlack: { value: 0 }, uFlash: { value: 0 }, uTime: { value: 0 }, uRich: { value: 1 }, uTint: { value: new THREE.Vector3(1, 1, 1) }, uBars: { value: 0 }, uSharp: { value: 0.1 } });
  constructor(private renderer: THREE.WebGLRenderer) {
    const make = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    this.main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    this.main.depthTexture = new THREE.DepthTexture(4, 4, THREE.FloatType);
    this.depth.value = this.main.depthTexture;
    this.half = make(); this.soft = make(); this.corner = [make(), make()]; this.glows = Array.from({ length: 7 }, make);
    this.quad.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.quad.frustumCulled = false;
    this.pUp.transparent = true;
  }
  /** How often every point at an edge is looked at. */
  samples(n: number) { if (this.main.samples === n) return; this.main.samples = n; this.main.dispose(); }
  size(w: number, h: number) {
    this.main.setSize(w, h);
    const [a, b] = [Math.ceil(w / 2), Math.ceil(h / 2)];
    for (const t of [this.half, this.soft, ...this.corner]) t.setSize(a, b);
    this.glows.forEach((t, i) => t.setSize(Math.max(2, a >> (i + 1)), Math.max(2, b >> (i + 1))));
  }
  private paint(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) { this.quad.material = m; this.renderer.setRenderTarget(to); this.renderer.render(this.quad, this.eye); }
  draw(scene: THREE.Scene, camera: THREE.PerspectiveCamera, time = 0) {
    const r = this.renderer;
    r.setRenderTarget(this.main);
    r.autoClear = true;
    r.render(scene, camera);
    r.autoClear = false;
    const size = (m: THREE.ShaderMaterial, x: THREE.WebGLRenderTarget) => (m.uniforms.uSize.value as THREE.Vector2).set(x.width, x.height);
    this.range.value.set(camera.near, camera.far);
    const c = this.pCorner.uniforms;
    const v = Math.tan((camera.fov * Math.PI) / 360);
    (c.uView.value as THREE.Vector2).set(v * camera.aspect, v);
    c.uReach.value = this.reach;
    size(this.pCorner, this.corner[0]);
    this.paint(this.pCorner, this.corner[0]);
    const s = this.pSmooth.uniforms;
    for (const [i, x, y] of [[0, 1 / this.half.width, 0], [1, 0, 1 / this.half.height]]) { s.tMap.value = this.corner[i].texture; (s.uStep.value as THREE.Vector2).set(x, y); this.paint(this.pSmooth, this.corner[1 - i]); }
    const h = this.pHalve.uniforms;
    h.tMap.value = this.main.texture; h.tCorner.value = this.corner[0].texture;
    const k = this.half.height / 450;
    (h.uLens.value as THREE.Vector3).set(this.focus, this.open * 9 * k, 25);
    size(this.pHalve, this.half);
    this.paint(this.pHalve, this.half);
    if (this.open) { this.pBokeh.uniforms.tMap.value = this.half.texture; size(this.pBokeh, this.half); this.paint(this.pBokeh, this.soft); }
    let from = this.half;
    this.glows.forEach((g, i) => { this.pDown.uniforms.tMap.value = from.texture; this.pDown.uniforms.uOver.value = i ? 0 : 1.1; size(this.pDown, from); this.paint(this.pDown, g); from = g; });
    for (let i = this.glows.length - 1; i > 0; i--) { this.pUp.uniforms.tMap.value = this.glows[i].texture; this.pUp.uniforms.uPart.value = 0.66; size(this.pUp, this.glows[i]); this.paint(this.pUp, this.glows[i - 1]); }
    const u = this.pLast.uniforms;
    size(this.pLast, this.main);
    u.tMap.value = this.main.texture; u.tSoft.value = this.soft.texture; u.tCorner.value = this.corner[0].texture; u.tGlow.value = this.glows[0].texture;
    u.uGlow.value = this.glow; u.uBlur.value = this.open ? 1 : 0; u.uLight.value = this.light; u.uBlack.value = this.black; u.uFlash.value = this.flash; u.uTime.value = time; u.uRich.value = this.rich; u.uBars.value = this.bars; u.uSharp.value = this.sharp;
    (u.uTint.value as THREE.Vector3).copy(this.tint);
    this.paint(this.pLast, null);
    r.autoClear = true;
  }
}
