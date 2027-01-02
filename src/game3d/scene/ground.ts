// The ground as you see it: sand, layered rock, ice, loose stones, and mountains far away.
import * as THREE from 'three';
import { HALF, ICE, STEP, type Land } from '../rules/land';
import { luck, noise } from '../rules/noise';

/** Soft random spots that fit together at the edges. */
function spots(): THREE.DataTexture {
  const n = 256;
  const d = new Uint8Array(n * n * 4);
  const wrap = (x: number, z: number, cells: number, seed: number) => {
    // Blends four copies, so that the picture can be laid side by side without a seam.
    const u = x / n;
    const v = z / n;
    const at = (a: number, b: number) => noise((a * cells), (b * cells), seed);
    return (at(u, v) * (1 - u) + at(u - 1, v) * u) * (1 - v) + (at(u, v - 1) * (1 - u) + at(u - 1, v - 1) * u) * v;
  };
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
    const k = (z * n + x) * 4;
    const big = wrap(x, z, 8, 3) * 0.5 + wrap(x, z, 17, 5) * 0.3 + wrap(x, z, 41, 7) * 0.2;
    const fine = wrap(x, z, 60, 9) * 0.6 + wrap(x, z, 110, 13) * 0.4;
    d[k] = 255 * Math.min(1, Math.max(0, (big - 0.5) * 1.9 + 0.5));
    d[k + 1] = 255 * fine;
    d[k + 2] = 255 * wrap(x, z, 24, 21);
    d[k + 3] = 255;
  }
  const t = new THREE.DataTexture(d, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

export function groundPaint(sunDir: THREE.Vector3): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.95, metalness: 0 });
  const uSun = { value: sunDir };
  const uSpots = { value: spots() };
  const uIce = { value: new THREE.Vector4((ICE.x0 + ICE.x1) / 2, (ICE.z0 + ICE.z1) / 2, (ICE.x1 - ICE.x0) / 2 - 0.5, (ICE.z1 - ICE.z0) / 2 - 0.5) };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uSpots, uIce, uSun });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vWn;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.0)).xyz; vWn = normal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vW; varying vec3 vWn; uniform sampler2D uSpots; uniform vec4 uIce; uniform vec3 uSun;
        float gIce; float gRock;`)
      .replace('#include <color_fragment>', `
        vec3 up = normalize(vWn);
        float steep = 1.0 - up.y;
        // On a wall the picture is laid on from the side, otherwise it would be pulled into long threads.
        float wall = smoothstep(0.12, 0.4, steep);
        float east = smoothstep(0.35, 0.65, up.x * up.x / max(0.0001, up.x * up.x + up.z * up.z));
        vec2 sideX = vec2(vW.x, vW.y * 1.7);
        vec2 sideZ = vec2(vW.z + 31.0, vW.y * 1.7);
        vec3 wide = texture2D(uSpots, vW.xz / 210.0).rgb;
        vec3 mid = mix(texture2D(uSpots, vW.xz / 47.0 + 0.3).rgb, mix(texture2D(uSpots, sideX / 47.0 + 0.3).rgb, texture2D(uSpots, sideZ / 47.0 + 0.3).rgb, east), wall);
        vec3 near = mix(texture2D(uSpots, vW.xz / 9.0).rgb, mix(texture2D(uSpots, sideX / 9.0).rgb, texture2D(uSpots, sideZ / 9.0).rgb, east), wall);
        vec3 sand = mix(vec3(0.53, 0.215, 0.118), vec3(0.78, 0.41, 0.25), smoothstep(0.25, 0.75, wide.r * 0.6 + mid.r * 0.4));
        sand = mix(sand, vec3(0.88, 0.54, 0.35), smoothstep(0.55, 0.85, mid.b) * 0.5);
        float ripple = sin(vW.x * 1.1 + vW.z * 2.3 + mid.r * 11.0) * 0.5 + 0.5;
        sand *= 0.9 + 0.07 * ripple * smoothstep(0.5, 0.2, abs(mid.g - 0.5)) + 0.2 * (near.g - 0.4);
        // Rock lies in layers, each with its own colour.
        float layer = vW.y * 0.42 + mid.r * 1.1 + wide.r * 2.0;
        float band = texture2D(uSpots, vec2(layer * 0.061, 0.37)).b;
        vec3 rock = mix(vec3(0.27, 0.085, 0.05), vec3(0.66, 0.29, 0.155), smoothstep(0.3, 0.7, band));
        rock = mix(rock, vec3(0.80, 0.50, 0.33), smoothstep(0.76, 0.82, texture2D(uSpots, vec2(layer * 0.021, 0.77)).b));
        rock *= 0.82 + 0.36 * near.r;
        gRock = smoothstep(0.1, 0.27, steep + (mid.r - 0.5) * 0.12 + (near.r - 0.5) * 0.07);
        vec3 ground = mix(sand, rock, gRock);
        // Ice shines through the sand where the ice works likes to stand.
        vec2 away = abs(vW.xz - uIce.xy) - uIce.zw;
        gIce = smoothstep(3.0, -2.5, max(away.x, away.y) + (mid.r - 0.5) * 9.0 + (near.r - 0.5) * 3.0);
        float crack = smoothstep(0.045, 0.0, abs(near.b - 0.5)) * 0.5 + smoothstep(0.03, 0.0, abs(mid.b - 0.52)) * 0.5;
        vec3 ice = mix(vec3(0.50, 0.74, 0.84), vec3(0.86, 0.95, 0.98), mid.g * 0.5 + near.r * 0.5) * (1.0 - 0.35 * crack);
        ground = mix(ground, ice, gIce * 0.92);
        diffuseColor.rgb = ground;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.96, 0.24, gIce * 0.85);')
      .replace('#include <normal_fragment_maps>', `
        {
          float e = 0.035;
          vec2 p = vW.xz / 9.0;
          float h0 = texture2D(uSpots, p).r;
          vec2 g = vec2(texture2D(uSpots, p + vec2(e, 0.0)).r - h0, texture2D(uSpots, p + vec2(0.0, e)).r - h0);
          vec2 p2 = vec2(vW.x + vW.z, vW.y * 2.2) / 15.0;
          float k0 = texture2D(uSpots, p2).r;
          float k1 = texture2D(uSpots, p2 + vec2(0.0, e)).r;
          vec3 wn = normalize(vWn);
          wn.xz -= g * 0.75 * (1.0 - wall) * (1.0 - gIce * 0.7);
          wn.y += (k1 - k0) * gRock * 1.1;
          // A bump on the dark side of a hill never catches the sun.
          float lit = dot(up, uSun);
          wn = normalize(wn);
          wn -= uSun * max(0.0, dot(wn, uSun) - max(lit, 0.0)) * (1.0 - smoothstep(0.0, 0.25, lit));
          float toward = gl_FrontFacing ? 1.0 : -1.0;
          normal = normalize((viewMatrix * vec4(normalize(wn), 0.0)).xyz) * toward;
        }`);
  };
  return m;
}

const PART = 50;

export function makeGround(land: Land, sunDir: THREE.Vector3): THREE.Group {
  const all = new THREE.Group();
  const paint = groundPaint(sunDir);
  const parts = (land.across - 1) / PART;
  for (let pj = 0; pj < parts; pj++) for (let pi = 0; pi < parts; pi++) {
    const n = PART + 1;
    const pos = new Float32Array(n * n * 3);
    const up = new Float32Array(n * n * 3);
    const index = new Uint16Array(PART * PART * 6);
    let k = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++, k += 3) {
      const a = pi * PART + i;
      const b = pj * PART + j;
      const x = a * STEP - HALF;
      const z = b * STEP - HALF;
      pos[k] = x;
      pos[k + 1] = land.heights[b * land.across + a];
      pos[k + 2] = z;
      const c = Math.min(land.across - 1, a + 1);
      const d = Math.max(0, a - 1);
      const e = Math.min(land.across - 1, b + 1);
      const f = Math.max(0, b - 1);
      const dx = (land.heights[b * land.across + c] - land.heights[b * land.across + d]) / ((c - d) * STEP);
      const dz = (land.heights[e * land.across + a] - land.heights[f * land.across + a]) / ((e - f) * STEP);
      const l = Math.hypot(dx, 1, dz);
      up[k] = -dx / l;
      up[k + 1] = 1 / l;
      up[k + 2] = -dz / l;
    }
    let q = 0;
    for (let j = 0; j < PART; j++) for (let i = 0; i < PART; i++) {
      const a = j * n + i;
      // The same two triangles that land.at() measures.
      index[q++] = a; index[q++] = a + n; index[q++] = a + 1;
      index[q++] = a + 1; index[q++] = a + n; index[q++] = a + n + 1;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(up, 3));
    g.setIndex(new THREE.BufferAttribute(index, 1));
    const mesh = new THREE.Mesh(g, paint);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    all.add(mesh);
  }
  all.add(farAway(land, paint));
  return all;
}

/** Everything beyond the edge, measured roughly. */
function farAway(land: Land, paint: THREE.Material): THREE.Mesh {
  const step = 30;
  const reach = 1500;
  const n = (reach * 2) / step + 1;
  const g = new THREE.PlaneGeometry(reach * 2, reach * 2, n - 1, n - 1).rotateX(-Math.PI / 2);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const in_ = Math.max(Math.abs(x), Math.abs(z)) < HALF - 1;
    p.setY(i, in_ ? land.at(x, z) - 14 : land.far(x, z));
  }
  const old = g.index!;
  const keep: number[] = [];
  for (let i = 0; i < old.count; i += 3) {
    const t = [old.getX(i), old.getX(i + 1), old.getX(i + 2)];
    if (t.some(v => Math.max(Math.abs(p.getX(v)), Math.abs(p.getZ(v))) > HALF - step * 1.5)) keep.push(...t);
  }
  g.setIndex(keep);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, paint);
  m.receiveShadow = false;
  return m;
}

function rockShape(seed: number, detail: number): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const k = 0.72 + 0.56 * noise(x * 1.7 + 9 + seed, z * 1.7 + y * 2.1 + 5, seed);
    p.setXYZ(i, x * k, Math.max(-0.5, y * k * 0.82), z * k);
  }
  g.computeVertexNormals();
  return g;
}

export function makeStones(land: Land): THREE.Group {
  const all = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.95, flatShading: true });
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const c = new THREE.Color();
  const roll = luck(77);
  for (let kind = 0; kind < 3; kind++) {
    const mine = land.boulders.filter((_, i) => i % 3 === kind);
    const mesh = new THREE.InstancedMesh(rockShape(kind * 7 + 2, 1), paint, mine.length);
    mine.forEach((b, i) => {
      e.set((roll() - 0.5) * 0.5, b.turn, (roll() - 0.5) * 0.5);
      m.compose(new THREE.Vector3(b.x, land.at(b.x, b.z) + b.r * 0.15, b.z), q.setFromEuler(e), new THREE.Vector3(b.r * 1.15, b.r * (0.9 + roll() * 0.5), b.r * 1.15));
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, c.setHSL(0.035 + roll() * 0.02, 0.5, 0.24 + roll() * 0.13));
    });
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    all.add(mesh);
  }
  const small = new THREE.InstancedMesh(rockShape(4, 0), paint, 2600);
  let k = 0;
  for (let i = 0; i < 9000 && k < 2600; i++) {
    const r = 20 + roll() * 400;
    const a = roll() * 6.283;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const inTown = Math.hypot(x, z) < 70;
    if ((inTown && roll() < 0.85) || land.up(x, z)[1] < 0.8) continue;
    const s = (0.12 + roll() * roll() * 0.55) * (inTown ? 0.6 : 1);
    e.set(roll() * 3, roll() * 6, roll() * 3);
    m.compose(new THREE.Vector3(x, land.at(x, z) + s * 0.2, z), q.setFromEuler(e), new THREE.Vector3(s, s, s));
    small.setMatrixAt(k, m);
    small.setColorAt(k++, c.setHSL(0.035 + roll() * 0.025, 0.5, 0.22 + roll() * 0.2));
  }
  small.count = k;
  small.receiveShadow = true;
  small.castShadow = true;
  small.frustumCulled = false;
  all.add(small);
  return all;
}
