// Mars from outside. One picture all around the camera: stars, and a planet that the computer works out for every point.
import * as THREE from 'three';
import { U } from './air';

export class Space {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  /** where the camera is, seen from the middle of Mars. 1 is the ground. */
  at = new THREE.Vector3(0, 0, 2);
  private turn = { value: 0 };
  constructor() {
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: { uAt: { value: this.at }, uTurn: this.turn, uSunDir: U.uSunDir },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }',
      fragmentShader: /* glsl */`
        varying vec3 vDir; uniform vec3 uAt; uniform vec3 uSunDir; uniform float uTurn;
        float h3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
        float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
        const mat3 R = mat3(0.36, 0.48, -0.8, -0.8, 0.6, 0.0, 0.48, 0.64, 0.6);
        float f3(vec3 p, int n) { float s = 0.0, a = 0.5; for (int i = 0; i < n; i++) { s += n3(p) * a; p = R * p * 2.03; a *= 0.5; } return s; }
        /** Holes of one size: a flat floor and a raised edge. */
        float holes(vec3 p, float much) { vec3 i = floor(p); float h = 0.0; for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) { vec3 c = i + vec3(x, y, z); if (h3(c + 5.0) > much) continue; float r = 0.16 + 0.3 * h3(c + 9.0); float d = length(p - c - vec3(h3(c), h3(c + 1.0), h3(c + 2.0))) / r; h += (smoothstep(0.55, 0.95, d) * 0.9 - 0.9) * step(d, 1.0) * r + exp(-(d - 1.0) * (d - 1.0) * 18.0) * 0.32 * r; } return h; }
        float scar(vec3 p) { vec3 q = p + (vec3(f3(p * 5.0, 4), f3(p * 5.0 + 7.0, 4), f3(p * 5.0 + 3.0, 4)) - 0.5) * 0.11; float off = abs(q.y + 0.12 + 0.05 * sin(q.x * 6.0)); float along = smoothstep(0.62, 0.36, abs(q.x - 0.02)) * step(0.0, q.z); float side = abs(q.y + 0.02 + 0.07 * q.x); return max(smoothstep(0.036, 0.012, off), 0.7 * smoothstep(0.02, 0.006, side) * smoothstep(0.3, 0.1, abs(q.x - 0.1))) * along; }
        float high(vec3 p) { vec3 w = (vec3(n3(p * 21.0), n3(p * 21.0 + 5.0), n3(p * 21.0 + 9.0)) - 0.5) * 0.02; float old = smoothstep(0.42, 0.6, f3(p * 1.7 + 30.0, 3)); return f3(p * 3.1 + 2.0, 7) * 0.9 + holes((p + w) * 11.0, 0.3) * 0.16 * old + holes((p + w) * 26.0 + 4.0, 0.5) * 0.1 * (0.3 + old) + holes((p + w * 0.5) * 61.0 + 8.0, 0.5) * 0.04 - scar(p) * 0.3 + f3(p * 42.0, 4) * 0.07; }
        void main(){
          vec3 d = normalize(vDir); float b = dot(uAt, d); float c = dot(uAt, uAt) - 1.0; float q = b * b - c;
          // Stars
          vec3 g = d * 190.0; vec3 i = floor(g); float r = h3(i); vec3 col = smoothstep(0.985, 1.0, r) * smoothstep(0.42, 0.05, length(fract(g) - 0.5)) * (0.25 + 3.2 * pow(h3(i + 7.0), 7.0)) * mix(vec3(1.0, 0.85, 0.7), vec3(0.75, 0.86, 1.0), h3(i + 3.0));
          float way = pow(max(0.0, 1.0 - abs(dot(d, normalize(vec3(0.35, 0.72, -0.6)))) * 2.4), 2.0); col += way * vec3(0.016, 0.017, 0.024) * (0.25 + 1.5 * f3(d * 6.0, 5) * f3(d * 17.0, 3) * 2.0);
          float near = max(0.0, -b); float low = length(uAt + d * near);
          vec3 sun = uSunDir;
          if (q > 0.0 && b < 0.0) {
            vec3 n = uAt + d * (-b - sqrt(q)); float ct = cos(uTurn), st = sin(uTurn); vec3 o = vec3(n.x, -n.z, n.y); vec3 p = vec3(o.x * ct - o.z * st, o.y, o.x * st + o.z * ct);
            float e = 0.0016 + 0.0016 * length(n - uAt); float h = high(p); vec3 t1 = normalize(cross(p, vec3(0.3, 1.0, 0.1))); vec3 t2 = cross(p, t1);
            vec3 slope = t1 * (high(p + t1 * e) - h) / e + t2 * (high(p + t2 * e) - h) / e; slope = vec3(slope.x * ct + slope.z * st, slope.y, -slope.x * st + slope.z * ct); slope = vec3(slope.x, slope.z, -slope.y);
            vec3 m = normalize(n - slope * 0.07);
            float old = f3(p * 2.2 + 11.0, 6); float dust = f3(p * vec3(7.0, 14.0, 7.0) + old * 3.0, 5);
            vec3 land = mix(vec3(0.42, 0.205, 0.1), vec3(0.62, 0.36, 0.19), smoothstep(0.35, 0.65, dust * 0.6 + old * 0.4)); land = mix(land, vec3(0.16, 0.085, 0.06), smoothstep(0.52, 0.66, old) * 0.8); land = mix(land, vec3(0.2, 0.09, 0.05), scar(p) * 0.55);
            land = mix(land, vec3(0.85, 0.83, 0.82), smoothstep(0.93, 0.965, abs(p.y) + (dust - 0.5) * 0.06));
            float s = dot(n, sun); float lit = max(0.0, dot(m, sun)) * smoothstep(-0.06, 0.1, s);
            vec3 c2 = land * lit * 3.3;
            // Thin air: paler towards the edge, and a little blue where the sun goes down.
            float edge = pow(1.0 - max(0.0, dot(n, -d)), 3.2); float day = smoothstep(-0.16, 0.25, s);
            vec3 air = mix(vec3(0.36, 0.5, 0.72), vec3(0.9, 0.66, 0.46), smoothstep(-0.02, 0.28, s)); c2 = mix(c2, air * day * 1.25, clamp(edge * 0.85 + 0.05, 0.0, 1.0));
            float cl = smoothstep(0.56, 0.8, f3(p * vec3(4.0, 9.0, 4.0) + 21.0, 6)) * 0.35; c2 = mix(c2, vec3(1.3) * max(0.0, s + 0.05), cl);
            col = c2;
          } else if (b < 0.0) {
            float up = (low - 1.0) / 0.0125; vec3 n = normalize(uAt + d * near); float s = dot(n, sun); float f = pow(max(0.0, dot(d, sun)), 6.0);
            col += (mix(vec3(0.3, 0.5, 0.85), vec3(0.95, 0.68, 0.47), smoothstep(0.0, 0.3, s)) * smoothstep(-0.2, 0.25, s) * 1.15 + vec3(0.5, 0.7, 1.0) * f * 3.0) * exp(-up * 1.25);
            // A second, very thin skin of haze
            col += vec3(0.5, 0.42, 0.4) * smoothstep(-0.1, 0.3, s) * 0.18 * exp(-pow((up - 3.6) * 1.9, 2.0));
          }
          float a = acos(clamp(dot(d, sun), -1.0, 1.0)); float free = q > 0.0 && b < 0.0 ? 0.0 : 1.0;
          col += free * vec3(1.0, 0.95, 0.88) * (smoothstep(0.0062, 0.0046, a) * 400.0 + 0.025 * exp(-a * 9.0) + 0.3 * exp(-a * 60.0));
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -0.5;
    this.mesh.visible = false;
  }
  spin(a: number) { this.turn.value = a; }
}
