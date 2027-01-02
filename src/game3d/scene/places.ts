// The places that are worth a drive: what stands there, and what the ground looks like there.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CAVE, FLAGS, iceWall, PLACES, type Land } from '../rules/land';
import { clamp, hills, luck, mix, noise, smooth } from '../rules/noise';
import { COLOURS, glue, type Model, paint, put } from './models';

// ---------- the ground ----------

/** The colour of the sky low down. Salt and wet ice give it back. Shared with the fog of the scene. */
const sky = { value: new THREE.Color('#f8d8b8') };
/** 0 or 1: the iron star has fallen. Before that its crater is only an old hollow. */
const fallen = { value: 0 };
/** 0 to 1: how hot the ground still is where it fell. */
const hot = { value: 0 };

/**
 * Salt, dark rays, frost and the bed of the river, on top of whatever the ground is made of. It reads the "soil" of every point
 * and adds itself behind the line "diffuseColor.rgb = ground;" of the paint that it gets.
 */
export function paintSoil<M extends THREE.MeshStandardMaterial>(m: M): M {
  const before = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r);
    Object.assign(s.uniforms, { uLowSky: sky, uFallen: fallen, uHot: hot, uStar: { value: new THREE.Vector2(PLACES.iron.x, PLACES.iron.z) } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 soil; varying vec4 vSoil;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSoil = soil;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec4 vSoil; uniform vec3 uLowSky; uniform float uFallen; uniform float uHot; uniform vec2 uStar;
        vec2 soilTilt; float soilFlat; float soilRough; float soilShine;
        vec2 soilHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
        // Plates of dry ground: how far the next crack is, which way it lies, and a number for every plate.
        vec4 plates(vec2 p) {
          vec2 i = floor(p); vec2 f = p - i; vec2 a = vec2(0.0); vec2 b = vec2(0.0); float da = 9.0; float db = 9.0; vec2 id = i;
          for (int z = -1; z < 2; z++) for (int x = -1; x < 2; x++) {
            vec2 c = vec2(float(x), float(z)); vec2 q = c + 0.1 + 0.8 * soilHash(i + c) - f; float d = dot(q, q);
            if (d < da) { db = da; b = a; da = d; a = q; id = i + c; } else if (d < db) { db = d; b = q; }
          }
          vec2 to = normalize(b - a + 1e-5);
          return vec4(dot((a + b) * 0.5, to), to, soilHash(id + 7.0).x);
        }`)
      .replace('diffuseColor.rgb = ground;', `
        soilTilt = vec2(0.0); soilFlat = 0.0; soilRough = -1.0; soilShine = 0.0;
        if (vSoil.x + vSoil.y + vSoil.z + vSoil.w > 0.004) {
          vec3 s1 = texture2D(uSpots, vW.xz / 23.0).rgb;
          vec3 s2 = texture2D(uSpots, vW.xz / 5.3 + 0.37).rgb;
          float far = length(cameraPosition - vW);
          if (vSoil.w > 0.01) {
            // Mud that dried long ago, and broke.
            float on = smoothstep(0.25, 0.6, vSoil.w + (s1.r - 0.5) * 0.5);
            vec4 c = plates(vW.xz / 1.9);
            float line = smoothstep(0.1, 0.03, c.x) * smoothstep(75.0, 25.0, far);
            vec3 mud = mix(vec3(0.60, 0.33, 0.225), vec3(0.80, 0.56, 0.42), 0.55 * s1.g + 0.25 * c.w + 0.2 * s2.r) * (1.0 - 0.5 * line);
            ground = mix(ground, mud, on * 0.85);
            soilTilt += c.yz * line * 0.35 * on;
          }
          if (vSoil.y > 0.01) {
            float on = smoothstep(0.2, 0.75, vSoil.y * 1.15 + (s1.r - 0.5) * 0.55 + (s2.r - 0.5) * 0.3) * uFallen;
            vec3 glass = mix(vec3(0.035, 0.022, 0.034), vec3(0.15, 0.085, 0.09), s2.g * 0.7 + s1.b * 0.3);
            ground = mix(ground, glass, on * 0.96);
            soilRough = 0.66;
            // Near the middle the ground has melted and burst, and there is still fire in the cracks.
            float near = length(vW.xz - uStar);
            if (near < 27.0) {
              vec4 c = plates((vW.xz + (s2.rb - 0.5) * 1.5) / 2.7);
              float crack = smoothstep(0.1, 0.01, c.x + (s1.r - 0.5) * 0.06) * smoothstep(27.0, 9.0, near + (s1.g - 0.5) * 14.0) * uFallen;
              ground *= 1.0 - 0.8 * crack;
              totalEmissiveRadiance += vec3(1.0, 0.24, 0.035) * crack * uHot * 1.5;
            }
          }
          if (vSoil.z > 0.01) {
            // Fine golden sand, all from the same dune, with the same ripples as elsewhere.
            float on = smoothstep(0.15, 0.7, vSoil.z + (s1.r - 0.5) * 0.35);
            vec3 gold = mix(vec3(0.74, 0.34, 0.15), vec3(0.93, 0.56, 0.30), smoothstep(-2.0, 9.0, vW.y)) * mix(clamp(dot(ground, vec3(0.5, 0.4, 0.1)) * 2.1, 0.55, 1.3), 0.95, gRock);
            // A dune has no rock in it, however steep it is.
            on *= 1.0 - smoothstep(0.34, 0.5, steep);
            ground = mix(ground, gold, on * mix(0.8, 1.0, gRock));
            gN = mix(gN, up, on * gRock);
            gRock *= 1.0 - on;
          }
          if (vSoil.x > 0.01 && vW.z < 0.0) {
            float flatHere = smoothstep(0.62, 0.86, up.y);
            vec2 drift = vec2(vW.x - vW.z * 0.6, vW.y);
            float drifts = mix(0.24 + texture2D(uSpots, drift / 41.0).r * 0.28 + texture2D(uSpots, drift / 9.0).r * 0.09, s1.r * 0.6 + s2.r * 0.25, smoothstep(0.5, 0.85, up.y));
            float on = smoothstep(0.28, 0.62, vSoil.x * 1.1 + drifts - 0.425);
            vec3 snow = mix(vec3(0.78, 0.87, 0.93), vec3(0.95, 0.97, 0.98), s1.g * 0.6 + s2.r * 0.4);
            float layer = texture2D(uSpots, vec2(vW.y * 0.019 + s1.r * 0.03, 0.31)).r;
            vec3 blue = mix(vec3(0.42, 0.66, 0.79), vec3(0.74, 0.88, 0.94), smoothstep(0.1, 0.9, layer)) * (0.85 + 0.3 * s2.g);
            ground = mix(ground, mix(blue, snow, flatHere), on * 0.94);
            soilFlat = on * 0.7;
            soilRough = mix(0.5, 0.3, flatHere);
          }
          if (vSoil.x > 0.01 && vW.z > 0.0) {
            float on = smoothstep(0.3, 0.62, vSoil.x * 1.15 + (s1.r - 0.5) * 0.55 + (s2.r - 0.5) * 0.2);
            vec2 bent = vW.xz + (s2.rb - 0.5) * 0.22;
            vec4 c = plates(bent / 4.3);
            // Every plate has a raised edge, and a fine dark line in the middle of it. Far away only its light is left.
            float e = c.x * 4.3; float wide = 0.05 + far * 0.0016;
            float near = smoothstep(190.0, 60.0, far);
            float edge = smoothstep(0.5, 0.1, e);
            float line = smoothstep(wide + 0.05, wide * 0.4, e) * min(1.0, 0.09 / wide + 0.25);
            float fine = s2.b * 0.5;
            vec3 salt = mix(vec3(0.77, 0.73, 0.72), vec3(0.93, 0.905, 0.89), 0.4 * c.w + 0.35 * s1.g + 0.25 * s2.r);
            salt = mix(salt, vec3(1.0, 0.99, 0.975), edge * 0.9 * mix(0.35, 1.0, near));
            salt = mix(salt, vec3(0.62, 0.40, 0.33), line * 0.6 + fine * 0.12 * (1.0 - edge));
            ground = mix(ground, salt, on);
            soilTilt += c.yz * smoothstep(0.5, 0.36, e) * smoothstep(0.14, 0.28, e) * 0.9 * near * on;
            soilFlat = on; soilRough = 0.5;
            // Seen from low down it gives back the sky, and that is why it is called the Mirror.
            vec3 eye = normalize(cameraPosition - vW);
            soilShine = on * pow(1.0 - clamp(eye.y, 0.0, 1.0), 9.0) * 0.6 * (1.0 - edge * near * 0.6);
            totalEmissiveRadiance += mix(uLowSky, airAt(vec3(-eye.x, max(eye.y, 0.01), -eye.z)), 0.75) * soilShine;
            ground *= 1.0 - soilShine * 0.85;
          }
        }
        diffuseColor.rgb = ground;`)
      .replace('#include <metalnessmap_fragment>', 'if (soilRough >= 0.0) roughnessFactor = mix(roughnessFactor, soilRough, max(soilFlat, vSoil.y * uFallen));\n#include <metalnessmap_fragment>')
      .replace('#include <clearcoat_normal_fragment_begin>', `
        if (soilFlat > 0.0 || dot(soilTilt, soilTilt) > 0.0) {
          vec3 level = normalize((viewMatrix * vec4(normalize(vWn), 0.0)).xyz);
          normal = normalize(mix(normal, level, soilFlat) + (viewMatrix * vec4(soilTilt.x, 0.0, soilTilt.y, 0.0)).xyz);
        }
        #include <clearcoat_normal_fragment_begin>`);
  };
  return m;
}

// ---------- small helpers ----------

/** A shape in one colour for every corner. */
function tint(g: THREE.BufferGeometry, colour: (x: number, y: number, z: number, n: THREE.Vector3) => THREE.Color): THREE.BufferGeometry {
  const p = g.attributes.position as THREE.BufferAttribute;
  const up = g.attributes.normal as THREE.BufferAttribute;
  const c = new Float32Array(p.count * 3);
  const n = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) colour(p.getX(i), p.getY(i), p.getZ(i), n.fromBufferAttribute(up, i)).toArray(c, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
function bend(g: THREE.BufferGeometry, f: (p: THREE.Vector3) => void): THREE.BufferGeometry {
  const p = g.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { f(v.fromBufferAttribute(p, i)); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals();
  return g;
}
const at = new THREE.Matrix4();
const turned = new THREE.Quaternion();
/** Many of the same, each with its place, turn, size and colour. */
function many(g: THREE.BufferGeometry, m: THREE.Material, list: { x: number; y: number; z: number; rx?: number; ry?: number; rz?: number; s: number | [number, number, number]; c?: THREE.Color }[]): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(g, m, list.length);
  list.forEach((a, i) => {
    const s = typeof a.s === 'number' ? [a.s, a.s, a.s] : a.s;
    mesh.setMatrixAt(i, at.compose(new THREE.Vector3(a.x, a.y, a.z), turned.setFromEuler(new THREE.Euler(a.rx ?? 0, a.ry ?? 0, a.rz ?? 0)), new THREE.Vector3(...(s as [number, number, number]))));
    if (a.c) mesh.setColorAt(i, a.c);
  });
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  return mesh;
}

// ---------- the wall of ice ----------

const WALL = { from: -54, to: 142, high: 34 };
/** Old ice: thin layers, one for every few thousand years, small hollows that the wind has made, and light that comes out of its depth. */
function makeIcePaint(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.24 });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vIce;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 icePlace = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          icePlace = instanceMatrix * icePlace;
        #endif
        vIce = (modelMatrix * icePlace).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vIce;
        float iceRoll(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float iceNoise(vec3 x) { vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(iceRoll(i), iceRoll(i + vec3(1,0,0)), f.x), mix(iceRoll(i + vec3(0,1,0)), iceRoll(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(iceRoll(i + vec3(0,0,1)), iceRoll(i + vec3(1,0,1)), f.x), mix(iceRoll(i + vec3(0,1,1)), iceRoll(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float iceBig = iceNoise(vIce * vec3(0.13, 0.3, 0.13));
        float iceSmall = iceNoise(vIce * vec3(0.8, 2.4, 0.8));
        float iceY = (vIce.y + sin(vIce.x * 0.05) * 1.6 + (iceBig - 0.5) * 2.0 + (iceSmall - 0.5) * 0.25) / 1.9;
        float iceId = floor(iceY); float iceKind = iceRoll(vec3(iceId, 3.0, 5.0));
        float iceThin = smoothstep(0.05 + 0.16 * iceKind, 0.02, abs(fract(iceY) - 0.5)) * smoothstep(0.25, 0.6, iceNoise(vec3(vIce.x * 0.09, iceId * 7.0, 1.0)));
        vec3 iceLine = iceKind > 0.8 ? vec3(0.80, 0.50, 0.36) : vec3(0.25, 0.56, 0.72);
        diffuseColor.rgb = mix(diffuseColor.rgb, iceLine, iceThin * (iceKind > 0.8 ? 0.5 : 0.42));
        diffuseColor.rgb *= 0.86 + 0.28 * iceSmall;`)
      .replace('#include <clearcoat_normal_fragment_begin>', `
        { float near = smoothstep(120.0, 20.0, length(vViewPosition)); vec3 q = vIce * vec3(0.5, 0.42, 0.5);
          float h0 = iceNoise(q); vec3 dent = vec3(iceNoise(q + vec3(0.35, 0, 0)) - h0, iceNoise(q + vec3(0, 0.35, 0)) - h0, iceNoise(q + vec3(0, 0, 0.35)) - h0);
          normal = normalize(normal - (viewMatrix * vec4(dent, 0.0)).xyz * (0.2 + 0.35 * near)); }
        #include <clearcoat_normal_fragment_begin>`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * vec3(0.03, 0.15, 0.24) * (0.45 + 0.9 * pow(max(0.0, dot(normal, normalize(vViewPosition))), 2.0));`);
  };
  return m;
}
export const icePaint = makeIcePaint();
const snowPaint = new THREE.MeshStandardMaterial({ color: '#f6fafc', roughness: 0.75, emissive: '#9fc8e0', emissiveIntensity: 0.06 });
const DEEP = new THREE.Color('#1f6f96');
const MID = new THREE.Color('#7fc0da');
const PALE = new THREE.Color('#e6f6fb');

function makeIce(land: Land): THREE.Group {
  const all = new THREE.Group();
  const roll = luck(31);
  // Columns as in candle wax, some thick, some thin, each with its own height.
  const columns: { x: number; w: number; out: number; high: number }[] = [];
  for (let x = WALL.from; x < WALL.to;) { const w = 2.6 + roll() * roll() * 6.5; columns.push({ x: x + w, w: w * 1.13, out: 1.3 + w * 0.52 + roll() * 1.4, high: roll() * 5.4 - 2.7 }); x += w * 2; }
  const face = (x: number) => {
    let best = { out: 0, high: 0 };
    for (const c of columns) { const d = (x - c.x) / c.w; if (d > -1 && d < 1) { const out = Math.sqrt(1 - d * d) * c.out; if (out > best.out) best = { out, high: c.high }; } }
    return best;
  };
  const wide = 236;
  const tall = 34;
  const top = (x: number) => { const s = smooth(WALL.from, WALL.from + 46, x) * (1 - smooth(WALL.to - 46, WALL.to, x)); return WALL.high * mix(0.16, 1, s) + (noise(x / 21, 4, 3) - 0.5) * 7 * s; };
  const pos: number[] = [];
  const shade: number[] = [];
  const c = new THREE.Color();
  for (let j = 0; j <= tall; j++) for (let i = 0; i <= wide; i++) {
    const x = mix(WALL.from, WALL.to, i / wide);
    const v = j / tall;
    const f = face(x);
    const ends = smooth(WALL.from, WALL.from + 10, x) * (1 - smooth(WALL.to - 10, WALL.to, x));
    const z0 = iceWall(x) + 1.2;
    const ground = land.at(x, z0 + 4);
    const high = top(x) + f.high * ends;
    // A wide foot, a hollow in the middle, and a lip on top that hangs over.
    const hang = 3.4 * (1 - smooth(0, 0.16, v)) - 2.6 * smooth(0.1, 0.42, v) * (1 - smooth(0.5, 0.86, v)) + 3.6 * smooth(0.62, 0.93, v);
    const round = v > 0.93 ? (v - 0.93) / 0.07 : 0;
    const bumps = (hills(x / 5.5, v * 9, 41, 2) - 0.5) * 1.5;
    const out = (f.out * mix(1, 0.72, smooth(0.5, 1, v)) + hang + bumps) * ends * (1 - round * round * 1.9) + 1;
    const y = ground - 1.5 + (high + 1.5) * Math.min(1, v / 0.93) ** 0.94 + Math.sin(round * 1.57) * 1.3;
    pos.push(x, y, z0 + out);
    // Blue in the folds and low down, white where the light comes in, and thin old dust between the years.
    const fold = smooth(0.5, 3.6, f.out);
    c.copy(DEEP).lerp(MID, clamp(0.12 + fold * 0.7 + v * 0.25)).lerp(PALE, clamp(fold * 0.5 + smooth(0.5, 1, v) * 0.55 - 0.16 + (hills(x / 9, v * 5, 43, 2) - 0.5) * 0.6));
    if (round > 0) c.lerp(PALE, 0.9);
    shade.push(c.r, c.g, c.b);
  }
  const full = pos.slice();
  // The cave: a round opening in the wall. Corners beside it move to its edge, so that the edge is smooth.
  const floor = land.at(CAVE.x, iceWall(CAVE.x) + 8) - 0.5;
  const inCave = (k: number) => Math.hypot((pos[k * 3] - CAVE.x) / CAVE.wide, Math.max(0, pos[k * 3 + 1] - floor) / CAVE.high);
  const gone = Array.from({ length: pos.length / 3 }, (_, k) => inCave(k) < 1);
  const index: number[] = [];
  for (let j = 0; j < tall; j++) for (let i = 0; i < wide; i++) {
    const a = j * (wide + 1) + i;
    for (const t of [[a, a + 1, a + wide + 1], [a + 1, a + wide + 2, a + wide + 1]]) {
      const inside = t.filter(k => gone[k]).length;
      if (inside === 3) continue;
      index.push(...t);
    }
  }
  const used = new Set(index);
  for (const k of used) if (gone[k]) {
    const d = inCave(k) || 1;
    pos[k * 3] = CAVE.x + (pos[k * 3] - CAVE.x) / d;
    pos[k * 3 + 1] = floor + Math.max(0, pos[k * 3 + 1] - floor) / d;
  }
  const wall = new THREE.BufferGeometry();
  wall.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  wall.setAttribute('color', new THREE.Float32BufferAttribute(shade, 3));
  wall.setIndex(index);
  wall.computeVertexNormals();
  const mesh = new THREE.Mesh(wall, icePaint);
  mesh.castShadow = mesh.receiveShadow = true;
  all.add(mesh);

  // What one sees through the opening: a blue hall that gets darker towards its end. It begins exactly at the edge, behind a thick round lip.
  const surface = (x: number, y: number) => {
    const i = clamp(Math.round(((x - WALL.from) / (WALL.to - WALL.from)) * wide), 0, wide);
    for (let j = 0; j < tall; j++) { const [a, b] = [j * (wide + 1) + i, (j + 1) * (wide + 1) + i]; if (full[b * 3 + 1] >= y) return mix(full[a * 3 + 2], full[b * 3 + 2], clamp((y - full[a * 3 + 1]) / (full[b * 3 + 1] - full[a * 3 + 1] + 1e-4))); }
    return full[i * 3 + 2];
  };
  const edge = (a: number): [number, number, number] => { const x = CAVE.x + Math.cos(a) * CAVE.wide; const y = floor + Math.max(0, Math.sin(a)) * CAVE.high; return [x, y, surface(x, y)]; };
  const hall: number[] = [];
  const hallIndex: number[] = [];
  const [round2, back] = [30, 12];
  for (let j = 0; j <= back; j++) for (let i = 0; i <= round2; i++) {
    const a = (i / round2) * Math.PI;
    const [x, y, z] = edge(a);
    const t = j / back;
    // First a little wider than the door, then round like the inside of an egg.
    const k = (1 + 0.24 * Math.sin(Math.min(1, t * 2.2) * 1.57)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.45) / 0.55) ** 2.4)) * (1 + (t > 0 ? hills(a * 2.4, t * 4, 51, 2) - 0.5 : 0) * 0.3);
    hall.push(CAVE.x + (x - CAVE.x) * k, floor + (y - floor) * k, mix(z - 0.3, iceWall(CAVE.x) - CAVE.deep, t));
    if (i < round2 && j < back) { const q = j * (round2 + 1) + i; hallIndex.push(q, q + 1, q + round2 + 1, q + 1, q + round2 + 2, q + round2 + 1); }
  }
  const hallShape = new THREE.BufferGeometry();
  hallShape.setAttribute('position', new THREE.Float32BufferAttribute(hall, 3));
  hallShape.setIndex(hallIndex);
  hallShape.computeVertexNormals();
  tint(hallShape, (x, y, z) => c.copy(MID).lerp(DEEP, smooth(iceWall(CAVE.x) + 4, iceWall(CAVE.x) - CAVE.deep, z)).lerp(PALE, 0.4 * noise(x / 1.7, y / 2.3 + z / 2, 53)));
  const hallPaint = makeIcePaint();
  hallPaint.side = THREE.DoubleSide;
  hallPaint.emissive.set('#1f8fc0');
  hallPaint.emissiveIntensity = 0.32;
  const inner = new THREE.Mesh(hallShape, hallPaint);
  inner.receiveShadow = true;
  all.add(inner);
  const lipLine = new THREE.CatmullRomCurve3(Array.from({ length: 19 }, (_, i) => { const [x, y, z] = edge((i / 18) * Math.PI); return new THREE.Vector3(x, y - (i % 18 ? 0 : 0.6), z - 0.1); }));
  const lipShape = bend(new THREE.TubeGeometry(lipLine, 90, 0.8, 12), p => { const k = (hills(p.x / 1.3 + 3, p.y / 1.3, 55, 2) - 0.42) * 2.2; const d = Math.hypot(p.x - CAVE.x, p.y - floor) + 0.1; p.x += ((p.x - CAVE.x) / d) * k; p.y += ((p.y - floor) / d) * k; p.z += k * 0.5; });
  const lipMesh = new THREE.Mesh(tint(lipShape, () => c.copy(PALE).lerp(MID, 0.7)), icePaint);
  lipMesh.castShadow = lipMesh.receiveShadow = true;
  all.add(lipMesh);

  // Snow lies over the hall, where the land itself has a notch.
  const roof = put(all, new THREE.SphereGeometry(1, 30, 12, 0, Math.PI * 2, 0, Math.PI * 0.6), snowPaint, { x: CAVE.x, y: top(CAVE.x) + land.at(CAVE.x, iceWall(CAVE.x) + 5) - 1, z: iceWall(CAVE.x) - 6, s: [15, 4, 12] });
  roof.castShadow = false;

  // Long icicles under the lip, shorter ones over the cave.
  const spike = new THREE.ConeGeometry(1, 1, 7).rotateX(Math.PI).translate(0, -0.5, 0);
  tint(spike, (_x, y) => c.copy(PALE).lerp(MID, clamp(-y * 1.1)));
  const spikes: Parameters<typeof many>[2] = [];
  const lip = (x: number, v: number) => { const i = clamp(Math.round(((x - WALL.from) / (WALL.to - WALL.from)) * wide), 0, wide); const k = Math.round(v * tall) * (wide + 1) + i; return [pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]]; };
  for (let i = 0; i < 190; i++) {
    const x = mix(WALL.from + 16, WALL.to - 16, (i + roll() * 0.9) / 190);
    const v = 0.8 + roll() * 0.13;
    const [px, py, pz] = lip(x, v);
    const long = (1.5 + roll() * roll() * 8.5) * mix(0.4, 1.1, noise(x / 8, 1, 57));
    spikes.push({ x: px, y: py + 0.35, z: pz - 0.25, rx: (roll() - 0.5) * 0.1, rz: (roll() - 0.5) * 0.1, ry: roll() * 6, s: [0.16 + long * 0.085, long, 0.16 + long * 0.085] });
  }
  for (let i = 0; i < 26; i++) {
    const a = mix(0.45, 2.69, (i + roll() * 0.7) / 26);
    const long = 0.6 + roll() * roll() * 3.4;
    const [ex, ey, ez] = edge(a);
    spikes.push({ x: ex, y: ey - 0.5, z: ez - 0.3 + roll() * 0.7, s: [0.12 + long * 0.09, long, 0.12 + long * 0.09] });
  }
  all.add(many(spike, icePaint, spikes));

  // Soft cushions of snow on top.
  const cushion = new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55);
  all.add(many(cushion, snowPaint, columns.filter(k => k.x > WALL.from + 14 && k.x < WALL.to - 14).map(k => { const [x, y, z] = lip(k.x, 1); return { x, y: y - 0.5, z: z - 0.6, ry: roll() * 6, s: [k.w * 0.98, 1.5 + k.w * 0.16, 3.4 + roll()] as [number, number, number] }; })));

  // What has broken off: big blocks that stand in the way, smaller ones between them, and splinters.
  const block = bend(new RoundedBoxGeometry(1.5, 1.3, 1.4, 2, 0.1), p => { const t = p.y / 1.3 + 0.5; p.x *= 1 - 0.28 * t + 0.1 * p.z; p.z *= 0.86 + 0.24 * t; p.y *= 1 + 0.22 * p.x; });
  tint(block, (x, y, z) => c.copy(MID).lerp(PALE, clamp(0.25 + y * 0.5 + noise(x * 3 + 5, z * 3 + 5, 9) * 0.3)));
  const lying: Parameters<typeof many>[2] = land.boulders.filter(b => b.kind === 'ice').map(b => ({ x: b.x, y: land.at(b.x, b.z) + b.r * 0.5, z: b.z, rx: roll() * 0.7 - 0.35, ry: b.turn, rz: roll() * 0.7 - 0.35, s: [b.r * 1.25, b.r * (1 + roll() * 0.5), b.r * 1.2] }));
  for (let i = 0; i < 150; i++) {
    const x = mix(WALL.from + 8, WALL.to - 8, roll());
    const z = iceWall(x) + 6.5 + roll() * roll() * 22;
    if (Math.abs(x - CAVE.x) < 7 || (Math.abs(x - PLACES.ice.x) < 9 && z > iceWall(x) + 12)) continue;
    const s = 0.16 + roll() ** 4 * 1.15;
    lying.push({ x, y: land.at(x, z) + s * 0.4, z, rx: roll() * 3, ry: roll() * 6, rz: roll() * 3, s: [s, s * (0.8 + roll() * 0.9), s] });
  }
  all.add(many(block, icePaint, lying));
  return all;
}

/** Points that flash now and then, like frost in the sun. */
function makeGlitter(list: THREE.Vector3[], color: string, size: number): THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const roll = luck(91);
  const g = new THREE.BufferGeometry().setFromPoints(list);
  g.setAttribute('beat', new THREE.Float32BufferAttribute(list.flatMap(() => [roll() * 6.283, 0.5 + roll() * 1.3]), 2));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { color: { value: new THREE.Color(color) }, time: { value: 0 }, size: { value: size } },
    vertexShader: `attribute vec2 beat; varying float vOn; uniform float time; uniform float size;
      void main(){ vec4 p = modelViewMatrix * vec4(position, 1.0); float far = length(p.xyz);
      vOn = pow(max(0.0, sin(time * beat.y + beat.x + (cameraPosition.x + cameraPosition.z) * 0.35)), 26.0) * smoothstep(210.0, 60.0, far);
      gl_Position = projectionMatrix * p; gl_PointSize = vOn > 0.01 ? clamp(size * 900.0 / far, 3.0, 26.0) * (0.5 + 0.5 * vOn) : 0.0; }`,
    fragmentShader: `varying float vOn; uniform vec3 color; void main(){ vec2 q = abs(gl_PointCoord * 2.0 - 1.0); float star = max(0.0, 1.0 - (q.x + q.y + 7.0 * q.x * q.y)); gl_FragColor = vec4(color, star * star * vOn); }`,
  });
  const p = new THREE.Points(g, m);
  p.renderOrder = 4;
  return p;
}

// ---------- the other places ----------

/** An arch of stone over the way to the great-aunt. It has the paint of the ground, so that its layers go on into the rocks beside it. */
function makeArch(land: Land, ground: THREE.Material): THREE.Mesh {
  const { x, z } = PLACES.arch;
  const way = new THREE.Vector2(0.693, 0.721);
  const across = new THREE.Vector2(way.y, -way.x);
  const y0 = land.at(x, z);
  const long = 66;
  const round = 30;
  const pos: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= long; i++) {
    const a = mix(-0.16, Math.PI + 0.16, i / long);
    const middle = { u: Math.cos(a) * 17.5, y: Math.sin(a) * 18 };
    const out = new THREE.Vector2(Math.cos(a) / 17.5, Math.sin(a) / 18).normalize();
    const foot = smooth(0.55, 0, Math.sin(a));
    for (let j = 0; j <= round; j++) {
      const b = (j / round) * Math.PI * 2;
      // Flat below, and wider along the road than it is thick. Thin in the middle and heavy at its feet.
      const thick = mix(3.1, 6, foot) + 1.3 * noise(a * 3.1 + 2, 1, 5);
      const deep = mix(4.6, 7.4, foot) + 2 * noise(a * 2.3, 7, 6);
      const cos = Math.cos(b);
      const sin = Math.sin(b);
      const box = 1 / Math.pow(Math.abs(cos) ** 3.2 + Math.abs(sin) ** 3.2, 1 / 3.2);
      const k = box * (0.86 + 0.34 * hills(a * 4.2 + cos * 1.1, sin * 1.3 + 3, 8, 3));
      const u = middle.u + out.x * cos * thick * k;
      const y = middle.y + out.y * cos * thick * k;
      const d = sin * deep * k;
      pos.push(x + across.x * u + way.x * d, y0 - 1 + y, z + across.y * u + way.y * d);
      if (i < long && j < round) { const q = i * (round + 1) + j; index.push(q, q + round + 1, q + 1, q + 1, q + round + 1, q + round + 2); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('soil', new THREE.BufferAttribute(new Uint8Array((pos.length / 3) * 4), 4, true));
  g.setIndex(index);
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, ground);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** A shelf of hard rock that sticks out from the top of the ridge. There a bench will stand. */
function makeBalcony(land: Land, ground: THREE.Material): THREE.Mesh {
  const { x, z } = PLACES.bench;
  const y = land.at(x, z);
  const g = new THREE.CylinderGeometry(1, 0.62, 1, 46, 8);
  bend(g, p => {
    const a = Math.atan2(p.x, p.z);
    const d = Math.hypot(p.x, p.z);
    // It points towards the town and the evening sun. On the other side it stays inside the hill.
    const out = 0.5 - 0.5 * (Math.sin(a) * 0.8 + Math.cos(a) * 0.6);
    const k = mix(4.6, 10.6, out) * (1 + 0.3 * (hills(Math.sin(a) * 1.6 + 3, Math.cos(a) * 1.6 + p.y * 1.3, 63, 3) - 0.5)) * d * (1 - 0.16 * Math.max(0, Math.sin(p.y * 14)));
    // Its top lies as the land does, or whoever walks there wades through it.
    const low = clamp(land.at(x + Math.sin(a) * k, z + Math.cos(a) * k) - y, -1.5, 0) * (p.y + 0.5);
    p.set(Math.sin(a) * k, (p.y - 0.5) * 3.4 - 0.1 + low - (d > 0.95 && p.y > 0.49 ? 0.22 : 0), Math.cos(a) * k);
  });
  g.setAttribute('soil', new THREE.BufferAttribute(new Uint8Array(g.attributes.position.count * 4), 4, true));
  const mesh = new THREE.Mesh(g, ground);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** Black splinters that stand round the crater of the iron star like a broken crown, and some that flew far. */
function makeCrown(land: Land): THREE.InstancedMesh {
  const roll = luck(17);
  const g = new THREE.IcosahedronGeometry(1, 0);
  const list: Parameters<typeof many>[2] = [];
  const c = (k: number) => new THREE.Color().setHSL(0.99, 0.16, 0.055 + k * 0.07);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * 6.283 + roll() * 0.16;
    // Open towards the town, because something heavy has to come out there.
    if (Math.cos(a - 0.785) > 0.72) continue;
    const r = 26 + roll() * 6;
    const [x, z] = [PLACES.iron.x + Math.cos(a) * r, PLACES.iron.z + Math.sin(a) * r];
    // Every third one is as tall as a house, and all lean away from the blow.
    const s = i % 3 ? 0.8 + roll() * 1.1 : 2.1 + roll() * 1.1;
    const lean = 0.42 + roll() * 0.25;
    list.push({ x, y: land.at(x, z) + s * 0.8, z, rx: Math.sin(a) * lean, ry: 0, rz: -Math.cos(a) * lean, s: [s * 0.62, s * (1.6 + roll() * 0.8), s * 0.62], c: c(roll()) });
  }
  for (let i = 0; i < 70; i++) {
    const a = roll() * 6.283;
    const r = 30 + roll() * roll() * 90;
    const [x, z] = [PLACES.iron.x + Math.cos(a) * r, PLACES.iron.z + Math.sin(a) * r];
    if (land.soil(x, z).dark < 0.3) continue;
    const s = 0.2 + roll() * 0.5;
    list.push({ x, y: land.at(x, z) + s * 0.2, z, rx: roll() * 3, ry: roll() * 6, rz: roll() * 3, s, c: c(roll()) });
  }
  return many(g, new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.42, metalness: 0.25, flatShading: true }), list);
}

/** White towers on the shore of the Mirror, where springs of salt once stood in the lake. */
function makeSalt(land: Land): THREE.InstancedMesh {
  const roll = luck(23);
  // A stalk that wind and water have gnawed at, and a wide cap like a cauliflower.
  const g = new THREE.LatheGeometry([[0.62, -0.3], [0.56, 0.1], [0.4, 0.45], [0.33, 0.85], [0.36, 1.15], [0.55, 1.34], [0.86, 1.42], [1.02, 1.55], [1.05, 1.72], [0.96, 1.9], [0.74, 2.05], [0.42, 2.14], [0.2, 2.17], [0, 2.18]].map(([x, y]) => new THREE.Vector2(x, y)), 34);
  bend(g, p => { const a = Math.atan2(p.x, p.z); const cap = smooth(1.2, 1.5, p.y); const k = 0.82 + 0.4 * hills(Math.sin(a) * 1.3 + 4, Math.cos(a) * 1.3 + p.y * 0.7, 61, 2) + cap * (Math.abs(Math.sin(a * 3.5 + p.y)) * 0.16 - 0.06); p.x = p.x * k + p.y * 0.07; p.z *= k; p.y += cap * 0.16 * Math.sin(p.x * 4) * Math.sin(p.z * 4 + 1); });
  const c = new THREE.Color();
  const low = new THREE.Color('#d9b7a4');
  const white = new THREE.Color('#fffaf4');
  tint(g, (_x, y, _z, n) => c.copy(low).lerp(white, clamp(0.15 + y * 0.18 + n.y * 0.55)));
  return many(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, emissive: '#ffe9dc', emissiveIntensity: 0.1 }), land.boulders.filter(b => b.kind === 'salt').map(b => ({ x: b.x, y: land.at(b.x, b.z), z: b.z, ry: b.turn, s: [b.r, b.r * (0.75 + roll() * 0.7), b.r] })));
}

// ---------- Augusta Vane was here ----------

const CLOTH = { w: 3.9, h: 1.95, high: 5.6 };
/** All flags in two pieces: the poles, and the cloth with its words, which are painted on one picture. */
function makeFlags(land: Land): { group: THREE.Group; move: (time: number) => void } {
  const group = new THREE.Group();
  const [cw, ch, rows] = [512, 256, Math.ceil(FLAGS.length / 2)];
  const canvas = document.createElement('canvas');
  canvas.width = cw * 2;
  canvas.height = ch * rows;
  const x = canvas.getContext('2d')!;
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const write = () => {
    FLAGS.forEach((f, i) => {
      x.setTransform(1, 0, 0, 1, (i % 2) * cw, Math.floor(i / 2) * ch);
      x.fillStyle = COLOURS.violet;
      x.fillRect(0, 0, cw, ch);
      x.strokeStyle = COLOURS.gold;
      x.lineWidth = 9;
      x.strokeRect(17, 17, cw - 34, ch - 34);
      x.fillStyle = '#fff6e6';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fontKerning = 'none';
      // As large as it can be, on two lines if it is long.
      const words = f.says.split(' ');
      let best: { size: number; lines: string[] } = { size: 0, lines: [f.says] };
      for (let cut = 1; cut <= words.length; cut++) {
        const lines = [words.slice(0, cut).join(' '), words.slice(cut).join(' ')].filter(Boolean);
        x.font = "600 100px Fredoka, 'Nunito Sans', sans-serif";
        const size = Math.min(lines.length > 1 ? 84 : 92, (41000 / Math.max(...lines.map(l => x.measureText(l).width))));
        if (size > best.size) best = { size, lines };
      }
      x.font = `600 ${best.size}px Fredoka, 'Nunito Sans', sans-serif`;
      best.lines.forEach((l, k) => x.fillText(l, cw / 2, ch / 2 + 4 + (k - (best.lines.length - 1) / 2) * best.size * 1.06));
    });
    t.needsUpdate = true;
  };
  write();
  void document.fonts?.load('600 60px Fredoka').then(write);
  const cloth: THREE.BufferGeometry[] = [];
  const poles = new THREE.Group();
  FLAGS.forEach((f, i) => {
    const pole = new THREE.Group();
    pole.position.set(f.x, land.at(f.x, f.z), f.z);
    pole.rotation.y = f.turn;
    put(pole, new THREE.CylinderGeometry(0.07, 0.09, CLOTH.high + 0.5, 10), paint(COLOURS.gold, { rough: 0.3, metal: 0.5 }), { y: CLOTH.high / 2 });
    put(pole, new THREE.SphereGeometry(0.2, 14, 10), paint(COLOURS.gold, { rough: 0.3, metal: 0.5 }), { y: CLOTH.high + 0.35 });
    put(pole, new THREE.ConeGeometry(0.55, 0.5, 14), paint(COLOURS.stone, { rough: 0.9 }), { y: 0.12 });
    poles.add(pole);
    for (const side of [0, 1]) {
      const g = new THREE.PlaneGeometry(CLOTH.w, CLOTH.h, 10, 2);
      const uv = g.attributes.uv as THREE.BufferAttribute;
      const p = g.attributes.position as THREE.BufferAttribute;
      const free = new Float32Array(p.count);
      for (let k = 0; k < p.count; k++) {
        free[k] = p.getX(k) / CLOTH.w + 0.5;
        uv.setXY(k, ((side ? 1 - uv.getX(k) : uv.getX(k)) + (i % 2)) / 2, 1 - (Math.floor(i / 2) + 1 - uv.getY(k)) / rows);
      }
      g.setAttribute('free', new THREE.BufferAttribute(free, 1));
      if (side) { const q = g.index!; for (let k = 0; k < q.count; k += 3) { const a = q.getX(k); q.setX(k, q.getX(k + 1)); q.setX(k + 1, a); } (g.attributes.normal as THREE.BufferAttribute).array.fill(0); for (let k = 0; k < p.count; k++) (g.attributes.normal as THREE.BufferAttribute).setZ(k, -1); }
      g.translate(CLOTH.w / 2, CLOTH.high - CLOTH.h / 2 - 0.1, side ? -0.012 : 0.012).rotateY(f.turn).translate(f.x, land.at(f.x, f.z), f.z);
      cloth.push(g);
    }
  });
  glue(poles);
  group.add(poles);
  const wind = { value: 0 };
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.12 });
  const wave = (s: THREE.WebGLProgramParametersWithUniforms) => {
    s.uniforms.wind = wind;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float free; uniform float wind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float w = wind * 3.1 + position.x * 0.5;
        transformed += vec3(normal.x, 0.0, normal.z) * sign(normal.x + normal.z) * (sin(w - free * 5.0) * 0.17 + sin(w * 1.7 - free * 9.0) * 0.05) * free;
        transformed.y -= free * free * 0.16;`);
  };
  m.onBeforeCompile = wave;
  const mesh = new THREE.Mesh(mergeGeometries(cloth), m);
  mesh.castShadow = true;
  group.add(mesh);
  return { group, move: time => { wind.value = time; } };
}

/** Miss Vane, as she sees herself: marble and gold, twice as large as life, and pointing at the next thing that is hers. Its foot is at 0. */
/** Without its plinth, which is a little too large, one sees what she stands on. */
export function makeStatue(plinth = true): Model {
  const g = new THREE.Group() as Model;
  const marble = paint('#f4ede6', { rough: 0.34 });
  const shade = paint('#e3d8d2', { rough: 0.4 });
  const gold = paint(COLOURS.gold, { rough: 0.26, metal: 0.55 });
  const can = (a: number, b: number, h: number, n = 30) => new THREE.CylinderGeometry(a, b, h, n);
  const ball = (r: number, n = 24) => new THREE.SphereGeometry(r, n, Math.round(n * 0.7));
  const pill = (r: number, l: number) => new THREE.CapsuleGeometry(r, l, 6, 16);
  if (plinth) {
    put(g, can(1.55, 1.7, 0.35), marble, { y: 0.18 });
    put(g, can(1.3, 1.36, 0.9), marble, { y: 0.8 });
    put(g, can(1.48, 1.48, 0.14), gold, { y: 1.3 });
    for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283; put(g, ball(0.085, 10), gold, { x: Math.sin(a) * 1.35, z: Math.cos(a) * 1.35, y: 0.8 }); }
  } else for (const s of [-1, 1]) {
    // Boots up to the knee, with heels and a buckle.
    const leg = new THREE.Group();
    leg.position.set(s * 0.42, 1.75, -0.12);
    leg.rotation.set(s * 0.16, s * 0.3, s * 0.13);
    put(leg, can(0.33, 0.24, 1.25, 20), marble, { y: -0.45 });
    put(leg, new THREE.TorusGeometry(0.3, 0.06, 8, 24), gold, { y: -0.35, rx: Math.PI / 2 });
    put(leg, ball(0.34, 20), marble, { y: -1.12, z: 0.08, s: [0.86, 0.82, 1] });
    put(leg, pill(0.27, 0.5), marble, { y: -1.22, z: 0.42, rx: Math.PI / 2 - 0.1, s: [1, 1, 0.86] });
    put(leg, new THREE.BoxGeometry(0.5, 0.12, 0.95), gold, { y: -1.46, z: 0.42, rx: 0.04 });
    put(leg, can(0.17, 0.12, 0.42, 14), gold, { y: -1.4, z: -0.2 });
    put(leg, ball(0.09, 10), gold, { y: -1.05, z: 0.68 });
    g.add(leg);
  }
  // A long coat that opens in front, and boots with heels.
  const coat = new THREE.LatheGeometry([[0.98, 0], [1.02, 0.08], [0.86, 0.5], [0.62, 1.2], [0.44, 1.75], [0.42, 1.95], [0.56, 2.4], [0.6, 2.7], [0.42, 2.95], [0.2, 3.02]].map(([x, y]) => new THREE.Vector2(x, y)), 40);
  bend(coat, p => { const a = Math.atan2(p.x, p.z); const low = smooth(1.5, 0, p.y); const k = 1 + Math.sin(a * 7) * 0.07 * low; p.x *= k; p.z = p.z * k * 0.86 - low * 0.18; });
  put(g, coat, marble, { y: 1.4 });
  if (!plinth) put(g, can(0.94, 0.94, 0.05), shade, { y: 1.5, z: -0.17, s: [1, 1, 0.84] });
  put(g, new THREE.TorusGeometry(0.44, 0.07, 10, 30), gold, { y: 3.3, rx: Math.PI / 2, s: [1, 0.88, 1] });
  put(g, new THREE.TorusGeometry(0.98, 0.055, 10, 40), gold, { y: 1.44, z: -0.18, rx: Math.PI / 2, s: [1, 0.86, 1] });
  for (let i = 0; i < 4; i++) put(g, ball(0.065, 10), gold, { y: 3.55 + i * 0.2, z: 0.45 + Math.sin(i * 1.2) * 0.06 });
  // A collar like a queen in an old play.
  put(g, new THREE.CylinderGeometry(0.62, 0.3, 0.42, 30, 1, true, Math.PI * 0.32, Math.PI * 1.36), new THREE.MeshStandardMaterial({ color: '#f4ede6', roughness: 0.34, side: THREE.DoubleSide }), { y: 4.42, rx: -0.12 });
  const head = new THREE.Group();
  head.position.set(0, 4.88, 0.04);
  head.rotation.set(-0.28, 0.24, 0);
  put(head, can(0.15, 0.19, 0.4), marble, { y: -0.4 });
  put(head, ball(0.4, 28), marble, { s: [0.92, 1.06, 0.95] });
  put(head, ball(0.075, 12), marble, { z: 0.4, y: -0.02, s: [0.8, 1.2, 1] });
  put(head, new THREE.TorusGeometry(0.1, 0.028, 8, 14, Math.PI), gold, { z: 0.355, y: -0.13, rz: Math.PI, rx: 0.2 });
  for (const s of [-1, 1]) {
    put(head, ball(0.05, 10), shade, { x: s * 0.15, y: 0.08, z: 0.345 });
    put(head, new THREE.TorusGeometry(0.085, 0.018, 6, 12, Math.PI), shade, { x: s * 0.15, y: 0.15, z: 0.345, rz: s * 0.12 });
    put(head, ball(0.06, 10), gold, { x: s * 0.37, y: -0.13, z: 0.04 });
    put(head, can(0.005, 0.045, 0.16, 8), gold, { x: s * 0.37, y: -0.25, z: 0.04 });
  }
  // Hair, and a great deal of it.
  put(head, ball(0.5, 28), marble, { y: 0.16, z: -0.12, s: [1.06, 1, 0.98] });
  for (const [x, y, z, r] of [[-0.42, 0.02, -0.1, 0.24], [0.42, 0.02, -0.1, 0.24], [-0.3, 0.4, 0.1, 0.26], [0.02, 0.5, 0.14, 0.27], [0.32, 0.38, 0.08, 0.25], [-0.34, -0.2, -0.24, 0.24], [0.34, -0.2, -0.24, 0.24], [0, -0.16, -0.42, 0.3], [0, 0.56, -0.18, 0.3]]) put(head, ball(r, 16), marble, { x, y, z });
  put(head, new THREE.TorusGeometry(0.47, 0.05, 8, 30), gold, { y: 0.28, z: -0.05, rx: Math.PI / 2 - 0.34 });
  g.add(head);
  // One arm to the stars, and the other on her hip.
  const arm = new THREE.Group();
  arm.position.set(0.52, 4.02, 0.05);
  arm.rotation.set(0.22, 0, -0.42);
  put(arm, pill(0.17, 0.75), marble, { y: 0.45 });
  put(arm, pill(0.14, 0.75), marble, { y: 1.28 });
  put(arm, new THREE.TorusGeometry(0.17, 0.055, 8, 20), gold, { y: 1.68, rx: Math.PI / 2 });
  put(arm, ball(0.17, 14), marble, { y: 1.86 });
  put(arm, pill(0.055, 0.34), gold, { y: 2.14 });
  g.add(arm);
  const hip = new THREE.Group();
  hip.position.set(-0.5, 4, 0.02);
  put(hip, pill(0.17, 0.62), marble, { x: -0.3, y: -0.28, rz: -0.85 });
  put(hip, pill(0.14, 0.6), marble, { x: -0.3, y: -0.78, rz: 0.85 });
  put(hip, ball(0.15, 12), marble, { x: -0.02, y: -1.04, z: 0.1 });
  g.add(hip);
  glue(g);
  return g;
}

// ---------- the great-aunt ----------

/**
 * Biscuit's great-aunt, who fell asleep on her hill ninety days after she came, forty years before anybody else.
 * userData.dusty(x): how much dust lies on her panels, 0 to 1. userData.awake(x): 0 asleep with her head down, 1 awake. Then call move() in every moment.
 * userData.look(turn): she turns her head this far and keeps it there, null: she looks round. userData.parts: for whoever wants to wipe her clean.
 */
export function makeAunt(): Model {
  const g = new THREE.Group() as Model;
  const shell = paint('#e9dcc2', { rough: 0.7 });
  const teal = paint('#5f9a98', { rough: 0.65 });
  const gold = paint('#d9a441', { rough: 0.4, metal: 0.45 });
  const dark = paint('#3b3038', { rough: 0.7 });
  const steel = paint('#aaa09a', { rough: 0.5, metal: 0.4 });
  const box = (w: number, h: number, d: number, r = 0.08) => new RoundedBoxGeometry(w, h, d, 2, r);
  const can = (a: number, b: number, h: number, n = 20) => new THREE.CylinderGeometry(a, b, h, n);
  const body = new THREE.Group();
  put(body, box(1.3, 0.55, 1.7), gold, { y: 1 });
  put(body, box(1.36, 0.14, 1.76, 0.05), shell, { y: 1.28 });
  // Three panels like the wings of a moth, blue under the dust.
  const cells = new THREE.MeshStandardMaterial({ color: '#27497c', roughness: 0.3, metalness: 0.3 });
  const wings: [number, number, number, number, number][] = [[0, -0.15, 1.5, 1.9, 0], [-1.3, -0.25, 1.1, 1.5, 0.1], [1.3, -0.25, 1.1, 1.5, -0.1], [0, -1.55, 1.3, 0.9, 0]];
  const dust = new THREE.MeshStandardMaterial({ color: '#c2764f', roughness: 1, transparent: true, opacity: 0.94 });
  const dusts: THREE.Mesh[] = [];
  for (const [x, z, w, d, rz] of wings) {
    put(body, box(w, 0.07, d, 0.03), shell, { x, z, y: 1.42, rz });
    put(body, box(w - 0.12, 0.05, d - 0.12, 0.02), cells, { x, z, y: 1.45, rz });
    for (let k = -1; k <= 1; k++) put(body, new THREE.BoxGeometry(0.025, 0.052, d - 0.12), steel, { x: x + (k * w) / 4, z, y: 1.455 + (k * w * rz) / 4, rz, shadow: false });
    const m = put(body, bend(new THREE.BoxGeometry(w - 0.02, 0.07, d - 0.02, 8, 1, 8), p => { if (p.y > 0) p.y += noise(p.x * 3 + 9, p.z * 3 + 9, 4) * 0.09; }), dust, { x, z, y: 1.49, rz });
    m.castShadow = false;
    dusts.push(m);
  }
  // Six wheels on bent legs.
  for (const s of [-1, 1]) {
    put(body, can(0.05, 0.05, 1.05, 10), steel, { x: s * 0.82, y: 0.85, z: 0.5, rx: Math.PI / 2 - 0.35 });
    put(body, can(0.05, 0.05, 1.2, 10), steel, { x: s * 0.82, y: 0.72, z: -0.45, rx: Math.PI / 2 + 0.3 });
    for (const z of [0.98, 0, -0.98]) {
      put(body, can(0.34, 0.34, 0.3, 22), dark, { x: s * 0.98, y: 0.34, z, rz: Math.PI / 2 });
      put(body, can(0.2, 0.2, 0.32, 16), teal, { x: s * 0.98, y: 0.34, z, rz: Math.PI / 2 });
    }
  }
  // An antenna like a plate, and a thin one that can be seen from far away.
  put(body, can(0.03, 0.03, 0.6, 8), steel, { x: -0.45, y: 1.75, z: -0.9 });
  put(body, new THREE.SphereGeometry(0.34, 20, 8, 0, 6.283, 0, 0.9), shell, { x: -0.45, y: 2.2, z: -0.95, rx: 2.5 });
  put(body, can(0.018, 0.03, 3.2, 8), steel, { x: 0.52, y: 2.9, z: -0.95 });
  put(body, new THREE.SphereGeometry(0.09, 12, 8), paint(COLOURS.orange, { rough: 0.5 }), { x: 0.52, y: 4.52, z: -0.95 });
  g.add(body);
  // A long neck with two eyes that do not quite match.
  const neck = new THREE.Group();
  neck.position.set(0.1, 1.4, 0.72);
  put(neck, can(0.07, 0.1, 1.15, 14), shell, { y: 0.55 });
  put(neck, new THREE.TorusGeometry(0.1, 0.035, 8, 16), teal, { y: 0.25, rx: Math.PI / 2 });
  const head = new THREE.Group();
  head.position.y = 1.18;
  put(head, box(0.78, 0.3, 0.3, 0.12), shell, { y: 0.06 });
  const eyes = new THREE.MeshStandardMaterial({ color: '#4b3a34', emissive: '#ffcf7a', emissiveIntensity: 0, roughness: 0.2 });
  for (const [x, r] of [[-0.21, 0.145], [0.2, 0.12]]) {
    put(head, can(r + 0.035, r + 0.035, 0.12, 20), teal, { x, y: 0.06, z: 0.17, rx: Math.PI / 2 });
    put(head, can(r, r, 0.14, 20), eyes, { x, y: 0.06, z: 0.175, rx: Math.PI / 2 });
  }
  neck.add(head);
  g.add(neck);
  glue(body, dusts);
  glue(head);
  let awake = 0;
  let to = 0;
  let looks: number | null = null;
  let yaw = 0;
  g.userData.look = (x: number | null) => { looks = x; };
  g.userData.parts = { dusts, cells, head, neck, body, eyes };
  g.userData.dusty = (x: number) => { dust.opacity = 0.94 * smooth(0, 0.25, x); for (const d of dusts) { d.visible = x > 0.01; d.scale.y = 0.3 + x; } };
  g.userData.awake = (x: number) => { to = x; };
  g.userData.move = (time, dt) => {
    awake += (to - awake) * Math.min(1, dt * 1.4);
    eyes.emissiveIntensity = awake * (2.2 - (Math.sin(time * 0.9) > 0.985 ? 2 : 0));
    neck.rotation.x = 0.5 * (1 - awake);
    yaw += ((looks ?? Math.sin(time * 0.5) * 0.5 * awake) - yaw) * Math.min(1, dt * 2.6);
    head.rotation.set(0.45 * (1 - awake), yaw, 0.1 * (1 - awake) + Math.sin(time * 0.37) * 0.1 * awake);
  };
  g.userData.move(0, 0);
  return g;
}

// ---------- all of them ----------

export class Places {
  group = new THREE.Group();
  aunt = makeAunt();
  /** Vane's present, once somebody has thrown it out of a ship. */
  statue: Model | null = null;
  private crown: THREE.InstancedMesh;
  private glitter: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>[];
  private flags: ReturnType<typeof makeFlags>;

  /** "ground" is the paint of the land, for everything that is made of the same stone. "lowSky" is the colour of the fog, which changes with the hour. */
  constructor(land: Land, ground: THREE.Material, lowSky: THREE.Color) {
    sky.value = lowSky;
    this.crown = makeCrown(land);
    this.flags = makeFlags(land);
    const { x, z } = PLACES.aunt;
    this.aunt.position.set(x, land.at(x, z), z);
    this.aunt.rotation.y = -2.6;
    // Sand has blown against her wheels on one side.
    const rings = new THREE.PlaneGeometry(10, 10, 24, 24).rotateX(-Math.PI / 2);
    bend(rings, p => { const u = p.x / 4.6; const v = p.z / 4.6; const d = Math.hypot(u, v) + 0.35 * (noise(p.x / 1.6 + 5, p.z / 1.6 + 5, 3) - 0.5); p.y = land.at(x + 0.8 + p.x, z + 0.9 + p.z) - 0.12 + 0.62 * (1 - smooth(0.05, 0.85, d)); });
    rings.setAttribute('soil', new THREE.BufferAttribute(new Uint8Array(rings.attributes.position.count * 4).map((_, i) => (i % 4 === 2 ? land.soil(x, z).dune * 255 : 0)), 4, true));
    const sand = new THREE.Mesh(rings, ground);
    sand.receiveShadow = true;
    sand.position.set(x + 0.8, 0, z + 0.9);
    const roll = luck(67);
    const frost = Array.from({ length: 420 }, () => { const a = mix(-46, 134, roll()); const b = iceWall(a) + 6 + roll() * roll() * 30; return new THREE.Vector3(a, land.at(a, b) + 0.15 + roll() ** 6 * 26, b); });
    const salt = Array.from({ length: 500 }, () => { const a = PLACES.mirror.x + (roll() * 2 - 1) * 98; const b = PLACES.mirror.z + (roll() * 2 - 1) * 63; return new THREE.Vector3(a, land.at(a, b) + 0.06, b); });
    this.glitter = [makeGlitter(frost, '#dff6ff', 0.9), makeGlitter(salt, '#fff4de', 0.55)];
    this.group.add(makeIce(land), makeArch(land, ground), makeBalcony(land, ground), makeSalt(land), this.crown, this.flags.group, this.aunt, sand, ...this.glitter);
    this.starFell(false);
  }
  /** The iron star has fallen: its crater is black, and splinters stand round it. "heat" from 1 to 0 while the ground cools down. */
  starFell(yes: boolean, heat = 0.35) { fallen.value = yes ? 1 : 0; hot.value = yes ? heat : 0; this.crown.visible = yes; }
  /** The statue stands on its head between the dunes, up to the ears in sand. */
  presentLies(land: Land) {
    if (this.statue) return;
    const { x, z } = PLACES.present;
    this.statue = makeStatue();
    this.statue.position.set(x, land.at(x, z) + 5.1, z);
    this.statue.rotation.set(2.9, 0.5, 0.18);
    this.group.add(this.statue);
  }
  move(dt: number, time: number) {
    for (const g of this.glitter) g.material.uniforms.time.value = time;
    this.flags.move(time);
    this.aunt.userData.move!(time, dt);
  }
}
