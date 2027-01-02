// The last touches: soft corners, soft distance, glow, colour. It takes the picture that the camera saw and how far away everything is.
import * as THREE from 'three';
import { AIR } from './air';

const VERTEX = 'varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const FAR = `
  uniform sampler2D tDepth; uniform vec2 uRange;
  // A half as fine picture asks for a point just between two dots. Which of them is read would then be a matter of rounding, another one in
  // every row, and on real graphics cards that drew level lines over the sand. So the dot itself is always named.
  float far(ivec2 n) { float z = texelFetch(tDepth, clamp(n, ivec2(0), textureSize(tDepth, 0) - 1), 0).r; return uRange.x * uRange.y / (uRange.y - z * (uRange.y - uRange.x)); }
  float metres(vec2 uv) { return far(ivec2(floor(uv * vec2(textureSize(tDepth, 0)) + 0.25))); }
  float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }`;
/** How many pixels a point is spread over. Below zero it is nearer than what one looks at. */
const SPREAD = `
  uniform vec4 uLens; uniform float uTilt;
  float spread(float far, vec2 uv) {
    float k = 1.0 - uLens.x / far;
    float c = k > 0.0 ? max(0.0, k - 0.3) * 1.3 : min(0.0, k + 0.6) * 0.8;
    // Top and bottom of the picture always get a little of it, as in photographs of models.
    float t = smoothstep(0.24, 0.62, abs(uv.y - 0.47)) * uTilt;
    c = k > 0.0 ? max(c, t) : min(c, -t);
    // The sky is no thing that one could miss. Stars stay small.
    return clamp(c, -1.0, 1.0) * (far > uRange.y * 0.97 ? min(uLens.y, uLens.z) : uLens.y);
  }`;

const CORNERS = `
  varying vec2 vUv; ${FAR} uniform vec2 uSize; uniform vec2 uView;
  // The place keeps its own number also beyond the edge, or two places there would be the same.
  vec3 place(vec2 uv) {
    vec2 full = vec2(textureSize(tDepth, 0));
    ivec2 n = ivec2(floor(uv * full + 0.25));
    float d = far(n);
    return vec3(((vec2(n) + 0.5) / full * 2.0 - 1.0) * uView * d, -d);
  }
  void main(){
    vec3 p = place(vUv);
    if (-p.z > 230.0) { gl_FragColor = vec4(1.0, -p.z, 0.0, 1.0); return; }
    vec2 e = 1.0 / uSize;
    vec3 l = p - place(vUv - vec2(e.x, 0.0)); vec3 r = place(vUv + vec2(e.x, 0.0)) - p;
    vec3 b = p - place(vUv - vec2(0.0, e.y)); vec3 t = place(vUv + vec2(0.0, e.y)) - p;
    vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(b.z) < abs(t.z) ? b : t));
    float reach = 1.9;
    float wide = clamp(reach / (uView.y * -p.z) * 0.5, 2.5 * e.y, 0.13);
    float turn = ign(gl_FragCoord.xy) * 6.2832;
    float sum = 0.0;
    for (int i = 0; i < SAMPLES; i++) {
      float k = (float(i) + 0.5) / float(SAMPLES);
      float a = turn + float(i) * 2.39996;
      vec3 v = place(vUv + vec2(cos(a) * uView.y / uView.x, sin(a)) * wide * k) - p;
      float d2 = dot(v, v);
      sum += max(0.0, dot(v, n) / sqrt(d2 + 0.0001) - 0.06 - 0.0004 * -p.z) * max(0.0, 1.0 - d2 / (reach * reach)) * (0.6 + 0.8 * k);
    }
    float ao = max(0.0, 1.0 - sum * 2.5 / float(SAMPLES));
    gl_FragColor = vec4(mix(ao, 1.0, smoothstep(120.0, 230.0, -p.z)), -p.z, 0.0, 1.0);
  }`;
const SMOOTH = `
  varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uStep;
  void main(){
    vec2 c = texture2D(tMap, vUv).rg; float sum = c.r; float all = 1.0;
    for (int i = -3; i <= 3; i++) {
      if (i == 0) continue;
      vec2 s = texture2D(tMap, vUv + uStep * float(i)).rg;
      float w = exp(-float(i * i) * 0.12) * max(0.0, 1.0 - abs(s.g - c.g) / (0.25 + 0.02 * c.g));
      sum += s.r * w; all += w;
    }
    gl_FragColor = vec4(sum / all, c.g, 0.0, 1.0);
  }`;
/** Half as large, with the spread of every point beside its colour. */
const HALVE = `
  varying vec2 vUv; uniform sampler2D tMap; uniform sampler2D tCorner; uniform vec2 uSize; uniform float uCorner; ${FAR} ${SPREAD}
  void main(){
    vec2 e = 0.5 / uSize;
    vec3 c = min(texture2D(tMap, vUv + e * vec2(-0.5, -0.5)).rgb, 24.0) + min(texture2D(tMap, vUv + e * vec2(0.5, -0.5)).rgb, 24.0) + min(texture2D(tMap, vUv + e * vec2(-0.5, 0.5)).rgb, 24.0) + min(texture2D(tMap, vUv + e * vec2(0.5, 0.5)).rgb, 24.0);
    c *= 0.25;
    if (uCorner > 0.0) c *= mix(1.0, texture2D(tCorner, vUv).r, uCorner * (1.0 - smoothstep(0.7, 1.6, max(c.r, c.b))));
    gl_FragColor = vec4(c, spread(metres(vUv), vUv));
  }`;
/** Every point becomes a small round disc, as behind a lens. Sharp things in front keep their edge. */
const BOKEH = `
  varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uSize;
  float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
  void main(){
    vec4 c = texture2D(tMap, vUv); float r = abs(c.a) * 0.5;
    if (r < 0.4) { gl_FragColor = c; return; }
    float turn = ign(gl_FragCoord.xy) * 6.2832;
    vec3 sum = c.rgb; float all = 1.0; vec2 e = 1.0 / uSize;
    for (int i = 0; i < SAMPLES; i++) {
      float a = turn + float(i) * 2.39996; float k = sqrt((float(i) + 0.6) / float(SAMPLES)) * r;
      vec4 s = texture2D(tMap, vUv + vec2(cos(a), sin(a)) * k * e);
      // What is farther away may be covered by me, but never by something sharp.
      float w = s.a > c.a - 0.5 ? smoothstep(0.0, 1.0, abs(s.a) * 0.5 - k + 1.5 + step(c.a, s.a)) : smoothstep(k - 1.0, k + 0.5, abs(s.a) * 0.5);
      sum += s.rgb * w; all += w;
    }
    gl_FragColor = vec4(sum / all, c.a);
  }`;
const DOWN = `
  varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uSize; uniform float uOver;
  vec3 at(vec2 o) { vec3 c = texture2D(tMap, vUv + o / uSize).rgb; if (uOver > 0.0) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(uOver * 0.72, uOver * 1.5, l); c = min(c, 9.0); } return c; }
  void main(){
    vec3 c = at(vec2(0.0)) * 0.25 + (at(vec2(-1.0, -1.0)) + at(vec2(1.0, -1.0)) + at(vec2(-1.0, 1.0)) + at(vec2(1.0, 1.0))) * 0.125 + (at(vec2(-2.0, 0.0)) + at(vec2(2.0, 0.0)) + at(vec2(0.0, -2.0)) + at(vec2(0.0, 2.0))) * 0.0625;
    gl_FragColor = vec4(c, 1.0);
  }`;
const UP = `
  varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uSize; uniform float uPart;
  void main(){
    vec2 e = 1.0 / uSize;
    vec3 c = (texture2D(tMap, vUv + e * vec2(-1.0, 0.0)).rgb + texture2D(tMap, vUv + e * vec2(1.0, 0.0)).rgb + texture2D(tMap, vUv + e * vec2(0.0, -1.0)).rgb + texture2D(tMap, vUv + e * vec2(0.0, 1.0)).rgb) * 0.166667
      + (texture2D(tMap, vUv + e * vec2(-0.5, 0.5)).rgb + texture2D(tMap, vUv + e * vec2(0.5, 0.5)).rgb) * 0.166667;
    gl_FragColor = vec4(c, uPart);
  }`;
const LAST = `
  varying vec2 vUv; uniform sampler2D tMap; uniform sampler2D tHalf; uniform sampler2D tCorner; uniform sampler2D tGlow; uniform vec2 uSize;
  uniform float uCorner; uniform float uGlow; uniform float uBlur; uniform float uLight; uniform float uFlash; uniform float uBlack; uniform float uRich; uniform float uTime; uniform vec3 uCool; uniform vec3 uWarm; uniform vec4 uAir[10];
  ${FAR} ${SPREAD}
  // Keeps colours as they are, and only bends the very bright ones gently towards white (after the "neutral" curve of Khronos).
  vec3 bend(vec3 c) {
    float x = min(c.r, min(c.g, c.b)); c -= 0.3 * (x < 0.08 ? x - 6.25 * x * x : 0.04);
    float p = max(c.r, max(c.g, c.b)); if (p < 0.72) return c;
    float d = 0.28; float q = 1.0 - d * d / (p + d - 0.72); c *= q / p;
    return mix(c, vec3(q), 1.0 - 1.0 / (0.13 * (p - q) + 1.0));
  }
  void main(){
    vec3 c = texture2D(tMap, vUv).rgb;
    if (uCorner > 0.0) c *= mix(1.0, texture2D(tCorner, vUv).r, uCorner * (1.0 - smoothstep(0.7, 1.6, max(c.r, c.b))));
    if (uBlur > 0.0) { float s = abs(spread(metres(vUv), vUv)); if (s > 0.6) c = mix(c, texture2D(tHalf, vUv).rgb, smoothstep(0.6, 2.2, s)); }
    if (uGlow > 0.0) c += texture2D(tGlow, vUv).rgb * uGlow;
    vec2 q = vUv - 0.5;
    c *= uLight * (1.0 - 0.34 * smoothstep(0.16, 1.05, dot(q, q) * 2.0));
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    // Shadows a little cooler, lights a little warmer, and both a little farther apart.
    c *= mix(uCool, uWarm, smoothstep(0.02, 0.55, l));
    c = max(vec3(0.0), mix(vec3(l), c, uRich));
    c = pow(c * 4.0, vec3(1.09)) * 0.25;
    // Very bright red turns orange and yellow on its way to white, like glowing iron, and never pink.
    c.g += max(0.0, c.r - max(c.g * 1.6, 1.3)) * 0.34;
    c = bend(c);
    c = mix(c, vec3(1.0, 0.93, 0.85), uFlash) * (1.0 - uBlack);
    c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0031308)), vec3(0.41667)) - 0.055, step(0.0031308, c));
    // Grain, so fine that one only misses it when it is gone. It also hides the steps in a soft sky.
    vec3 m = fract(vec3(gl_FragCoord.xyx + mod(floor(uTime * 14.0), 61.0) * vec3(5.0, 11.0, 5.0)) * vec3(0.1031, 0.1030, 0.0973)); m += dot(m, m.yzx + 33.33); float g = fract((m.x + m.y) * m.z) - 0.5;
    c += g * mix(0.01, 0.022, smoothstep(0.0, 0.4, l) * smoothstep(1.2, 0.5, l)) * (1.0 - uBlack);
    gl_FragColor = vec4(c, 1.0);
  }`;

type Uniforms = Record<string, THREE.IUniform>;
const pass = (fragmentShader: string, uniforms: Uniforms, defines: Record<string, number> = {}) =>
  new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false, fog: false });

export interface Touch { focus: number; model: number; corners: number; light: number; glow: number; flash: number; black: number; rich: number; time: number; cool: THREE.Vector3; warm: THREE.Vector3 }

export class Finish {
  /** 2 is everything. 1 is without soft corners, with a plainer blur. 0 is one single pass. */
  level = 2;
  private main!: THREE.WebGLRenderTarget;
  private half: THREE.WebGLRenderTarget;
  private soft: THREE.WebGLRenderTarget;
  private corner: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget];
  private glows: THREE.WebGLRenderTarget[];
  private quad = new THREE.Mesh(new THREE.BufferGeometry(), undefined as unknown as THREE.Material);
  private eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private range = { value: new THREE.Vector2(0.5, 2600) };
  private depth: THREE.IUniform<THREE.Texture | null> = { value: null };
  private lens = { value: new THREE.Vector4(60, 8, 0.6, 0) };
  private tilt = { value: 0 };
  private pCorner: THREE.ShaderMaterial;
  private pSmooth: THREE.ShaderMaterial;
  private pHalve: THREE.ShaderMaterial;
  private pBokeh: [THREE.ShaderMaterial, THREE.ShaderMaterial];
  private pDown: THREE.ShaderMaterial;
  private pUp: THREE.ShaderMaterial;
  private pLast: THREE.ShaderMaterial;
  private type: THREE.TextureDataType;

  constructor(private renderer: THREE.WebGLRenderer) {
    const gl = renderer.getContext();
    // Without half numbers the picture is kept in whole ones. Bright lights then glow less, and everything else stays.
    this.type = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float') ? THREE.HalfFloatType : THREE.UnsignedByteType;
    const make = () => {
      const t = new THREE.WebGLRenderTarget(4, 4, { type: this.type, depthBuffer: false });
      if (this.type === THREE.UnsignedByteType) t.texture.colorSpace = THREE.SRGBColorSpace;
      return t;
    };
    this.half = make();
    this.soft = make();
    this.corner = [make(), make()];
    this.glows = Array.from({ length: 6 }, make);
    const triangle = new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3);
    (this.quad.geometry as THREE.BufferGeometry).setAttribute('position', triangle);
    this.quad.frustumCulled = false;
    const v2 = () => ({ value: new THREE.Vector2(4, 4) });
    const map = () => ({ value: null as THREE.Texture | null });
    const far = { tDepth: this.depth, uRange: this.range };
    const spread = { uLens: this.lens, uTilt: this.tilt };
    this.pCorner = pass(CORNERS, { ...far, uSize: v2(), uView: v2() }, { SAMPLES: 10 });
    this.pSmooth = pass(SMOOTH, { tMap: map(), uStep: v2() });
    this.pHalve = pass(HALVE, { ...far, ...spread, tMap: map(), tCorner: map(), uSize: v2(), uCorner: { value: 0 } });
    this.pBokeh = [pass(BOKEH, { tMap: map(), uSize: v2() }, { SAMPLES: 9 }), pass(BOKEH, { tMap: map(), uSize: v2() }, { SAMPLES: 22 })];
    this.pDown = pass(DOWN, { tMap: map(), uSize: v2(), uOver: { value: 1 } });
    this.pUp = pass(UP, { tMap: map(), uSize: v2(), uPart: { value: 0.5 } });
    this.pUp.transparent = true;
    this.pLast = pass(LAST, {
      ...far, ...spread, tMap: map(), tHalf: map(), tCorner: map(), tGlow: map(), uSize: v2(), uCorner: { value: 0 }, uGlow: { value: 0 }, uBlur: { value: 0 }, uLight: { value: 1 },
      uFlash: { value: 0 }, uBlack: { value: 0 }, uRich: { value: 1 }, uTime: { value: 0 }, uCool: { value: new THREE.Vector3(1, 1, 1) }, uWarm: { value: new THREE.Vector3(1, 1, 1) }, uAir: { value: AIR },
    });
    this.begin();
  }

  private begin() {
    const t = new THREE.WebGLRenderTarget(4, 4, { type: this.type, samples: this.level > 1 ? 4 : 2 });
    if (this.type === THREE.UnsignedByteType) t.texture.colorSpace = THREE.SRGBColorSpace;
    if (this.level) {
      t.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
      this.depth.value = t.depthTexture;
    } else t.resolveDepthBuffer = false;
    this.main = t;
  }

  setLevel(level: number, w: number, h: number) {
    if (level === this.level) return;
    const other = (level > 1) !== (this.level > 1) || !level !== !this.level;
    this.level = level;
    if (other) {
      this.main.depthTexture?.dispose();
      this.main.dispose();
      this.begin();
    }
    this.size(w, h);
  }

  /** In real pixels. */
  size(w: number, h: number) {
    this.main.setSize(w, h);
    const [a, b] = [Math.max(2, Math.ceil(w / 2)), Math.max(2, Math.ceil(h / 2))];
    for (const t of [this.half, this.soft]) t.setSize(a, b);
    for (const t of this.corner) t.setSize(this.level > 1 ? a : 2, this.level > 1 ? b : 2);
    this.glows.forEach((t, i) => t.setSize(Math.max(2, a >> (i + 1)), Math.max(2, b >> (i + 1))));
  }

  private paint(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) {
    this.quad.material = m;
    this.renderer.setRenderTarget(to);
    this.renderer.render(this.quad, this.eye);
  }

  draw(scene: THREE.Scene, camera: THREE.PerspectiveCamera, t: Touch) {
    const r = this.renderer;
    const auto = r.autoClear;
    r.setRenderTarget(this.main);
    r.autoClear = true;
    r.render(scene, camera);
    r.autoClear = false;
    const size = (m: THREE.ShaderMaterial, x: THREE.WebGLRenderTarget) => (m.uniforms.uSize.value as THREE.Vector2).set(x.width, x.height);
    const u = this.pLast.uniforms;
    const corners = this.level > 1 ? t.corners : 0;
    this.range.value.set(camera.near, camera.far);
    const high = this.main.height;
    this.lens.value.set(t.focus, this.level ? high * 0.008 * t.model : 0, high * 0.0009, 0);
    this.tilt.value = (this.level > 1 ? 0.34 : 0.62) * Math.min(1, t.model * 1.3);
    if (this.level > 1) {
      const v = this.pCorner.uniforms.uView.value as THREE.Vector2;
      v.y = Math.tan((camera.fov * Math.PI) / 360);
      v.x = v.y * camera.aspect;
      size(this.pCorner, this.corner[0]);
      this.paint(this.pCorner, this.corner[0]);
      const s = this.pSmooth.uniforms;
      s.tMap.value = this.corner[0].texture;
      (s.uStep.value as THREE.Vector2).set(1 / this.corner[0].width, 0);
      this.paint(this.pSmooth, this.corner[1]);
      s.tMap.value = this.corner[1].texture;
      (s.uStep.value as THREE.Vector2).set(0, 1 / this.corner[0].height);
      this.paint(this.pSmooth, this.corner[0]);
    }
    const blurs = this.level > 0 && this.lens.value.y > 0.4;
    if (this.level) {
      const h = this.pHalve.uniforms;
      h.tMap.value = this.main.texture;
      h.tCorner.value = this.corner[0].texture;
      h.uCorner.value = corners;
      size(this.pHalve, this.half);
      this.paint(this.pHalve, this.half);
      if (blurs) {
        const b = this.pBokeh[this.level - 1];
        b.uniforms.tMap.value = this.half.texture;
        size(b, this.half);
        this.paint(b, this.soft);
      }
      // Glow: smaller and smaller, and then back up again, every time a little softer.
      const d = this.pDown.uniforms;
      let from = this.half;
      this.glows.forEach((g, i) => {
        d.tMap.value = from.texture;
        d.uOver.value = i ? 0 : this.type === THREE.HalfFloatType ? 1.05 : 0.9;
        size(this.pDown, from);
        this.paint(this.pDown, g);
        from = g;
      });
      for (let i = this.glows.length - 1; i > 0; i--) {
        this.pUp.uniforms.tMap.value = this.glows[i].texture;
        this.pUp.uniforms.uPart.value = 0.62;
        size(this.pUp, this.glows[i]);
        this.paint(this.pUp, this.glows[i - 1]);
      }
    }
    u.tMap.value = this.main.texture;
    u.tHalf.value = this.soft.texture;
    u.tCorner.value = this.corner[0].texture;
    u.tGlow.value = this.glows[0].texture;
    u.uCorner.value = corners;
    u.uBlur.value = blurs ? 1 : 0;
    u.uGlow.value = this.level ? t.glow : 0;
    u.uLight.value = t.light;
    u.uFlash.value = t.flash;
    u.uBlack.value = t.black;
    u.uRich.value = t.rich;
    u.uTime.value = t.time;
    (u.uCool.value as THREE.Vector3).copy(t.cool);
    (u.uWarm.value as THREE.Vector3).copy(t.warm);
    size(this.pLast, this.main);
    this.paint(this.pLast, null);
    r.autoClear = auto;
  }
}
