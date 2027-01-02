// Two small helpers for the night: points of light that one sees from far away, and ropes that hang.
import * as THREE from 'three';
import { AIR, U } from './air';

const ROOM = 64;
/** Lamps, seen from afar. However small they are, they stay one point of light. */
export class Glows {
  mesh: THREE.Mesh;
  private at = new THREE.InstancedBufferAttribute(new Float32Array(ROOM * 4), 4);
  private col = new THREE.InstancedBufferAttribute(new Float32Array(ROOM * 3), 3);
  private g = new THREE.InstancedBufferGeometry();
  private n = 0;
  constructor() {
    this.g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    this.g.setIndex([0, 1, 2, 0, 2, 3]);
    this.g.setAttribute('at', this.at); this.g.setAttribute('col', this.col);
    this.mesh = new THREE.Mesh(this.g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U },
      vertexShader: `attribute vec4 at; attribute vec3 col; varying vec2 vQ; varying vec3 vCol; ${AIR}
        void main(){ vec4 c = projectionMatrix * viewMatrix * vec4(at.xyz, 1.0); float w = max(c.w, 0.01); float s = at.w * projectionMatrix[1][1] / w; float big = max(s, 0.0075); vQ = position.xy;
          vCol = col * mix(1.0, s / big, 0.45) * hazeTo(cameraPosition, at.xyz, 0.8) * smoothstep(0.6, 2.2, w);
          c.z -= 0.0004 * w; c.xy += position.xy * big * vec2(projectionMatrix[0][0] / projectionMatrix[1][1], 1.0) * c.w; gl_Position = c; }`,
      fragmentShader: 'varying vec2 vQ; varying vec3 vCol; void main(){ float r = length(vQ); if (r > 1.0) discard; float a = exp(-r * r * 26.0) * 5.0 + pow(1.0 - r, 3.0) * 0.34; gl_FragColor = vec4(vCol * a, 1.0); }',
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
  }
  begin() { this.n = 0; }
  add(x: number, y: number, z: number, size: number, r: number, g: number, b: number) { if (this.n >= ROOM) return; this.at.setXYZW(this.n, x, y, z, size); this.col.setXYZ(this.n++, r, g, b); }
  end() { this.g.instanceCount = this.n; this.at.needsUpdate = this.col.needsUpdate = true; }
}

const [LONG, ROUND] = [26, 6];
/** A rope between two places. Its points are given anew for every picture. */
export class Strand {
  mesh: THREE.Mesh;
  private p: THREE.BufferAttribute;
  private q: THREE.BufferAttribute;
  private line = Array.from({ length: LONG + 1 }, () => new THREE.Vector3());
  constructor(material: THREE.Material, private r = 0.03) {
    const g = new THREE.BufferGeometry();
    const n = (LONG + 1) * ROUND;
    g.setAttribute('position', (this.p = new THREE.BufferAttribute(new Float32Array(n * 3), 3)));
    g.setAttribute('normal', (this.q = new THREE.BufferAttribute(new Float32Array(n * 3), 3)));
    const index: number[] = [];
    for (let i = 0; i < LONG; i++) for (let j = 0; j < ROUND; j++) { const [a, b] = [i * ROUND + j, i * ROUND + ((j + 1) % ROUND)]; index.push(a, b, a + ROUND, b, b + ROUND, a + ROUND); }
    g.setIndex(index);
    this.mesh = new THREE.Mesh(g, material);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
  }
  /** "long" is how much rope there is. What is too much of it hangs, or lies on the ground. */
  hang(a: THREE.Vector3, b: THREE.Vector3, long: number, ground: (x: number, z: number) => number, wave = 0) {
    const d = a.distanceTo(b);
    const sag = d < long ? Math.sqrt(Math.max(0, (long - d) * long * 0.375)) : 0;
    this.line.forEach((p, i) => {
      const t = i / LONG;
      p.lerpVectors(a, b, t);
      const s = 4 * t * (1 - t);
      const y = p.y - sag * s;
      const low = ground(p.x, p.z) + this.r;
      // What does not fit above the ground lies there in bends.
      if (y < low) { const k = Math.min(1.4, (low - y) * 0.3) * Math.sin(t * 19); p.x += k * (b.z - a.z) / (d || 1); p.z -= k * (b.x - a.x) / (d || 1); }
      p.y = Math.max(y + Math.sin(t * 9 + wave * 30) * wave * 0.05 * s, Math.min(low, Math.max(a.y, b.y)));
    });
    this.skin();
  }
  /** A tight rope: it goes straight from one place to the next, and is drawn a little thicker where it is far away, so that one still sees it. */
  taut(points: THREE.Vector3[], eye: THREE.Vector3) {
    const far = points.map((p, i) => (i ? p.distanceTo(points[i - 1]) : 0));
    const all = far.reduce((a, b) => a + b, 0) || 1;
    let [k, sum] = [1, 0];
    for (let i = 0; i <= LONG; i++) {
      // Near the end there are more points than far away.
      const want = all * (1 - (1 - i / LONG) ** 1.6);
      while (k < points.length - 1 && sum + far[k] < want) sum += far[k++];
      this.line[i].lerpVectors(points[k - 1], points[k], Math.min(1, Math.max(0, (want - sum) / (far[k] || 1))));
    }
    this.skin(eye);
  }
  private skin(eye?: THREE.Vector3) {
    const [u, v, w] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    for (let i = 0; i <= LONG; i++) {
      const r = eye ? Math.max(this.r, this.line[i].distanceTo(eye) * 0.0009) : this.r;
      u.subVectors(this.line[Math.min(LONG, i + 1)], this.line[Math.max(0, i - 1)]).normalize();
      v.set(0, 1, 0).cross(u); if (v.lengthSq() < 0.001) v.set(1, 0, 0); v.normalize(); w.crossVectors(u, v);
      for (let j = 0; j < ROUND; j++) { const k = (j / ROUND) * 6.2832; const [c, s] = [Math.cos(k), Math.sin(k)]; const [x, y, z] = [v.x * c + w.x * s, v.y * c + w.y * s, v.z * c + w.z * s]; const o = this.line[i]; this.p.setXYZ(i * ROUND + j, o.x + x * r, o.y + y * r, o.z + z * r); this.q.setXYZ(i * ROUND + j, x, y, z); }
    }
    this.p.needsUpdate = this.q.needsUpdate = true;
  }
}
