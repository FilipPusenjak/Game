// The stage: camera, sun, sky, fog and the last touches on the picture. Nothing here knows the story.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { clamp, mix, smooth } from '../rules/noise';

interface Look { zenith: string; horizon: string; glow: string; sun: string; sunPower: number; above: string; below: string; fill: number; fog: number }
const DAY: Look = { zenith: '#b98474', horizon: '#f8d8b8', glow: '#fff1d8', sun: '#ffecd2', sunPower: 3.3, above: '#e6d8f0', below: '#c07a5c', fill: 1.75, fog: 0.00125 };
// On Mars the sky turns blue around the sun when it goes down.
const DUSK: Look = { zenith: '#4d4a78', horizon: '#b8948f', glow: '#86c4ff', sun: '#dfe4ff', sunPower: 2.3, above: '#b4c2f2', below: '#8d5c62', fill: 2.1, fog: 0.0014 };
const NIGHT: Look = { zenith: '#070a1c', horizon: '#2a2746', glow: '#8fb0ff', sun: '#93a9ff', sunPower: 1.5, above: '#7486d0', below: '#4a2f48', fill: 1.35, fog: 0.0016 };
const STORM: Look = { zenith: '#5d3120', horizon: '#9c5632', glow: '#c77a48', sun: '#ffb27a', sunPower: 1.1, above: '#c48f72', below: '#6a3a2a', fill: 1.3, fog: 0.004 };

const A = new THREE.Color();
const B = new THREE.Color();
function blend(a: Look, b: Look, t: number): Look {
  const c = (k: 'zenith' | 'horizon' | 'glow' | 'sun' | 'above' | 'below') => `#${A.set(a[k]).lerp(B.set(b[k]), t).getHexString()}`;
  return {
    zenith: c('zenith'), horizon: c('horizon'), glow: c('glow'), sun: c('sun'), above: c('above'), below: c('below'),
    sunPower: mix(a.sunPower, b.sunPower, t), fill: mix(a.fill, b.fill, t), fog: mix(a.fog, b.fog, t),
  };
}

const SKY = {
  vertexShader: 'varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
  fragmentShader: `
    varying vec3 vDir; uniform vec3 zenith; uniform vec3 horizon; uniform vec3 glow; uniform vec3 sunDir; uniform float stars; uniform float disc; uniform float time; uniform float blue;
    float hash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    void main(){
      vec3 d = normalize(vDir);
      float up = max(d.y, 0.0);
      vec3 c = mix(horizon, zenith, pow(smoothstep(0.0, 0.75, up), 0.62));
      float s = max(dot(d, sunDir), 0.0);
      // Fine dust lets the blue light through only close to the sun.
      c = mix(c, glow * 0.95, blue * (0.72 * pow(s, 14.0) + 0.2 * pow(s, 3.0)) * smoothstep(-0.25, 0.05, d.y));
      c += glow * (pow(s, 9.0) * 0.28 + pow(s, 90.0) * 0.55) * disc;
      c += glow * smoothstep(0.99965, 0.99985, s) * 7.0 * disc;
      if (stars > 0.01 && d.y > 0.0) {
        vec3 q = d * 190.0; vec3 cell = floor(q); float h = hash(cell);
        float there = step(0.988, h);
        float dist = length(fract(q) - 0.5);
        float blink = 0.75 + 0.25 * sin(time * 2.0 + h * 900.0);
        c += vec3(0.9, 0.94, 1.0) * there * smoothstep(0.42, 0.05, dist) * stars * blink * smoothstep(0.0, 0.16, d.y) * (0.5 + 30.0 * (h - 0.988));
        float band = exp(-pow(dot(d, normalize(vec3(0.5, 0.42, -0.75))), 2.0) * 9.0);
        c += vec3(0.10, 0.09, 0.17) * band * stars * (0.5 + 0.5 * hash(floor(d * 46.0)));
      }
      gl_FragColor = vec4(c, 1.0);
    }`,
};

/** Blurs the top and the bottom of the picture a little, which makes the world look like a small model. */
const LENS = {
  uniforms: { tDiffuse: { value: null }, blur: { value: 1 }, focus: { value: 0.46 }, aspect: { value: 1.6 }, dark: { value: 0.3 }, flash: { value: 0 }, black: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    varying vec2 vUv; uniform sampler2D tDiffuse; uniform float blur; uniform float focus; uniform float aspect; uniform float dark; uniform float flash; uniform float black;
    void main(){
      float away = smoothstep(0.17, 0.56, abs(vUv.y - focus)) * blur * 0.0075;
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      if (away > 0.0004) {
        float all = 1.0;
        for (int i = 1; i < 15; i++) {
          float a = float(i) * 2.39996; float r = sqrt(float(i) / 14.0) * away;
          c += min(texture2D(tDiffuse, vUv + vec2(cos(a) / aspect, sin(a)) * r).rgb, vec3(4.0)); all += 1.0;
        }
        c /= all;
      }
      vec2 q = vUv - 0.5;
      c *= 1.0 - dark * smoothstep(0.22, 0.95, dot(q, q) * 2.0);
      c = mix(c, vec3(1.0, 0.93, 0.85), flash);
      gl_FragColor = vec4(c * (1.0 - black), 1.0);
    }`,
};

export class Stage {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(46, 1.6, 0.5, 2600);
  sun = new THREE.DirectionalLight('#fff', 3);
  fill = new THREE.HemisphereLight('#fff', '#a55', 1);
  /** 0 to 24. The sun is highest at 12. */
  hour = 10;
  /** 0 is clear air and 1 the middle of a dust storm */
  storm = 0;
  /** how much the picture looks like a small model, 0 to 1 */
  model = 1;
  /** how bright windows should be, 0 to 1 */
  lamps = 0;
  sunDir = new THREE.Vector3(0.4, 0.7, 0.3);
  private sky: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private composer: EffectComposer;
  private bloom: UnrealBloomPass;
  private lens: ShaderPass;
  private slow = 0;
  private sharp: number;
  /** 2 is everything, 1 is without the glow, 0 is as light as possible */
  finery = 2;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.sharp = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(this.sharp);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1;
    this.scene.fog = new THREE.FogExp2('#f6cfa8', 0.001);
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), new THREE.ShaderMaterial({
      ...SKY, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
      uniforms: { zenith: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, glow: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, stars: { value: 0 }, disc: { value: 1 }, time: { value: 0 }, blue: { value: 0 } },
    }));
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -10;
    const s = this.sun;
    s.castShadow = true;
    s.shadow.mapSize.set(2048, 2048);
    s.shadow.bias = -0.0012;
    s.shadow.normalBias = 0.35;
    s.shadow.camera.near = 10;
    s.shadow.camera.far = 620;
    this.scene.add(this.sky, s, s.target, this.fill);
    const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(this.renderer, target);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.34, 0.55, 1);
    this.composer.addPass(this.bloom);
    this.lens = new ShaderPass(LENS);
    this.composer.addPass(this.lens);
    this.composer.addPass(new OutputPass());
    this.resize();
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(this.sharp);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.lens.uniforms.aspect.value = w / h;
  }

  /** A weak computer gets a simpler picture instead of a slow one. Returns true when something was taken away. */
  pace(dt: number): boolean {
    if (dt > 0.5) return false;
    this.slow = mix(this.slow, dt, 0.03);
    if (this.slow < 0.03 || this.finery === 0) return false;
    this.slow = 0;
    this.finery -= 1;
    this.sharp = Math.max(0.75, Math.min(this.sharp, this.finery === 1 ? 1.25 : 1));
    this.bloom.enabled = this.finery > 1;
    if (this.finery === 0) {
      this.sun.shadow.mapSize.set(1024, 1024);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
    this.renderer.setPixelRatio(this.sharp);
    this.resize();
    return true;
  }

  flash(x: number) { this.lens.uniforms.flash.value = x; }
  black(x: number) { this.lens.uniforms.black.value = x; }

  /** Where the sun and the shadows look. "wide" is how far around it there are shadows. */
  light(at: THREE.Vector3, wide: number, time: number) {
    const turn = ((this.hour - 6) / 12) * Math.PI;
    const high = Math.sin(turn);
    const dusk = 1 - smooth(0.05, 0.42, high);
    const dark = 1 - smooth(-0.2, 0.06, high);
    let look = blend(blend(DAY, DUSK, dusk), NIGHT, dark);
    look = blend(look, blend(STORM, NIGHT, dark * 0.6), this.storm);
    this.lamps = Math.max(dusk * 0.9, dark, this.storm * 0.9);
    // By night the light comes from a small moon on the other side.
    const day = dark < 0.5;
    const h = Math.max(0.1, day ? high : 0.55);
    this.sunDir.set(Math.cos(turn) * 0.8 * (day ? 1 : 0.4) + 0.12, h * 0.86, 0.52).normalize();
    const sun = this.sun;
    sun.color.set(look.sun);
    sun.intensity = look.sunPower * (1 - 0.95 * Math.max(0, 1 - Math.abs(dark - 0.5) * 2));
    this.fill.color.set(look.above);
    this.fill.groundColor.set(look.below);
    this.fill.intensity = look.fill;
    const grid = wide / 512;
    const ax = Math.round(at.x / grid) * grid;
    const az = Math.round(at.z / grid) * grid;
    sun.target.position.set(ax, at.y, az);
    sun.position.copy(sun.target.position).addScaledVector(this.sunDir, 300);
    const c = sun.shadow.camera;
    if (c.right !== wide) {
      c.left = c.bottom = -wide;
      c.right = c.top = wide;
      c.updateProjectionMatrix();
    }
    const u = this.sky.material.uniforms;
    u.zenith.value.set(look.zenith);
    u.horizon.value.set(look.horizon);
    u.glow.value.set(look.glow);
    u.sunDir.value.set(Math.cos(turn) * 0.8 + 0.12, high * 0.86, 0.52).normalize();
    u.stars.value = clamp(dark - this.storm);
    u.disc.value = 1 - 0.85 * this.storm;
    u.blue.value = dusk * (1 - dark) * (1 - this.storm);
    u.time.value = time;
    const fog = this.scene.fog as THREE.FogExp2;
    fog.color.set(look.horizon);
    fog.density = look.fog;
  }

  draw() {
    this.lens.uniforms.blur.value = this.finery > 0 ? this.model : 0;
    this.composer.render();
  }
}
