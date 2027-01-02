// A dark room from the inside, a door, and a line of light under it. It hangs high above the town, where nobody sees it from outside.
import * as THREE from 'three';
import { V, type World } from '../world';

/** The room is up here. */
export const ROOM = 640;
/** Half as wide as the door, and how high it is. */
const DOOR = [1.15, 3.1];

const VERTEX = 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const HEAD = `
  varying vec3 vP; uniform float open; uniform float line; uniform float time; uniform float px;
  const float W = ${DOOR[0].toFixed(3)}; const float H = ${DOOR[1].toFixed(3)};
  float hash(float n){ return fract(sin(n) * 43758.5453); }
  float soft(float x){ float i = floor(x); float f = fract(x); return mix(hash(i), hash(i + 1.0), f * f * (3.0 - 2.0 * f)); }
  const vec3 SUN = vec3(1.0, 0.72, 0.42);`;

export class Doorway {
  group = new THREE.Group();
  /** 0 shut, 1 wide open */
  open = 0;
  /** how bright the line under the door is */
  line = 0;
  /** where the pilot stands, for the shadow */
  px = 0;
  private uniforms = { open: { value: 0 }, line: { value: 0 }, time: { value: 0 }, px: { value: 0 } };
  constructor(private w: World) {
    const make = (g: THREE.BufferGeometry, fragmentShader: string) => {
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERTEX, fragmentShader: HEAD + fragmentShader, side: THREE.DoubleSide, fog: false }));
      m.frustumCulled = false;
      this.group.add(m);
    };
    // The wall with the door. It opens on the side of +x, and outside lies the sand, which gets lower while one pushes.
    make(new THREE.PlaneGeometry(60, 40), `
      void main(){
        vec2 p = vP.xy;
        float gap = open * W * 2.0;
        float inside = step(abs(p.x), W) * step(0.0, p.y) * step(p.y, H);
        float seen = inside * smoothstep(0.0, 0.03, p.x - (W - gap)) * step(0.001, open);
        float heap = mix(1.9, 0.5, smoothstep(0.0, 1.0, open)) + 0.16 * sin(p.x * 3.1 + 1.0) + 0.05 * soft(p.x * 9.0);
        vec3 sky = mix(vec3(1.0, 0.86, 0.62), vec3(1.0, 0.95, 0.86), smoothstep(heap, H, p.y)) * 3.4;
        vec3 sand = mix(vec3(0.34, 0.12, 0.05), SUN * 1.5, smoothstep(heap - 0.5, heap, p.y));
        vec3 c = mix(sand, sky, smoothstep(heap - 0.02, heap + 0.05, p.y)) * seen;
        // Under the door it shines. Grains of sand sit in the crack.
        float x = smoothstep(W, W - 0.08, abs(p.x));
        float grains = 0.55 + 0.45 * smoothstep(0.25, 0.6, soft(p.x * 15.0 + 3.0));
        c += SUN * line * x * grains * (exp(-max(p.y, 0.0) * 46.0) * 3.2 + exp(-max(p.y, 0.0) * 5.0) * 0.10) * step(0.0, p.y) * (1.0 - seen);
        // What falls in from the gap lies on the frame and the planks.
        float side = max(0.0, max(p.x - W, (W - gap) - p.x));
        float over = max(0.0, max(p.y - H, heap * 0.6 - p.y));
        c += SUN * (1.0 - seen) * open * 0.55 * exp(-length(vec2(side, over)) * 2.3);
        float planks = step(0.06, fract(p.x * 1.3 + 0.5)) * (0.7 + 0.3 * hash(floor(p.x * 1.3 + 0.5)));
        c += vec3(0.055, 0.03, 0.03) * inside * planks * (0.25 * line + open) * (1.0 - seen);
        c += vec3(0.010, 0.008, 0.016);
        gl_FragColor = vec4(c, 1.0);
      }`);
    // The floor: the line lies on it as a soft fan, and the gap as a strip that gets wider.
    const floor = new THREE.PlaneGeometry(60, 40).rotateX(-Math.PI / 2).translate(0, 0, -20);
    make(floor, `
      void main(){
        float d = -vP.z; float x = vP.x;
        float gap = open * W * 2.0;
        float boards = 0.82 + 0.18 * step(0.05, fract(x * 1.15)) - 0.12 * hash(floor(x * 1.15));
        float fan = smoothstep(W + 0.1 + d * 0.5, W - 0.3 - d * 0.1, abs(x)) * exp(-d * 1.5);
        float a = W - gap + d * 0.10; float b = W + d * 0.34;
        float edge = 0.04 + d * 0.05;
        float beam = smoothstep(a - edge, a + edge, x) * (1.0 - smoothstep(b - edge, b + edge, x)) * exp(-d * 0.13) * smoothstep(0.0, 0.05, open);
        // Somebody stands in the light.
        float s = smoothstep(0.5, 0.25, abs(x - px - (d - 1.1) * 0.16)) * smoothstep(0.9, 1.3, d);
        vec3 c = SUN * boards * (fan * line * 0.55 + beam * 1.5 * (1.0 - s * 0.85) + open * 0.10 * exp(-d * 0.22));
        c += vec3(0.008, 0.006, 0.012);
        gl_FragColor = vec4(c, 1.0);
      }`);
    this.group.position.set(0, ROOM, 0);
    w.scene.add(this.group);
    // Only what falls in through the door lights up the pilot.
    w.dims = stage => {
      const { sun } = stage;
      sun.position.copy(sun.target.position).add(V(90, 130, 260));
      sun.color.set('#ffc48a');
      sun.intensity = this.open ** 0.7 * 9 + this.line * 0.05;
      stage.fill.intensity = 0.02 + this.open * 0.25;
    };
    w.tidy.add(this.remove);
  }
  move(time: number) {
    const u = this.uniforms;
    u.open.value = this.open;
    u.line.value = this.line;
    u.time.value = time;
    u.px.value = this.px;
  }
  remove = () => {
    this.group.removeFromParent();
    this.group.traverse(o => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } });
    this.w.dims = null;
    this.w.tidy.delete(this.remove);
  };
}
