// What the ground is made of: sand with ripples of the wind, pebbles, layered rock and old blue ice.
// All pictures here are worked out when the game starts, and fit together at their edges.
import * as THREE from 'three';
import { HALF, ICE, type Land } from '../rules/land';
import { clamp, luck, mix, smooth } from '../rules/noise';

/** Soft random hills that repeat after 1. */
function lap(cells: number, seed: number): (u: number, v: number) => number {
  const roll = luck(seed * 7919 + cells);
  const at = Float32Array.from({ length: cells * cells }, roll);
  return (u, v) => {
    const x = (u - Math.floor(u)) * cells;
    const z = (v - Math.floor(v)) * cells;
    const i = Math.floor(x) % cells;
    const j = Math.floor(z) % cells;
    const fx = x - Math.floor(x);
    const fz = z - Math.floor(z);
    const a = fx * fx * (3 - 2 * fx);
    const b = fz * fz * (3 - 2 * fz);
    const i2 = (i + 1) % cells;
    const j2 = (j + 1) % cells;
    return mix(mix(at[j * cells + i], at[j * cells + i2], a), mix(at[j2 * cells + i], at[j2 * cells + i2], a), b);
  };
}

function picture(w: number, h: number, data: Uint8Array, repeat = true): THREE.DataTexture {
  const t = new THREE.DataTexture(data, w, h);
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
const byte = (x: number) => Math.round(255 * clamp(x));

/** Turns heights into the way the ground leans, as red and green. What stands in blue is the height, and alpha is free. */
function leaning(n: number, height: Float32Array, strong: number, alpha: (k: number) => number): THREE.DataTexture {
  const d = new Uint8Array(n * n * 4);
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
    const k = z * n + x;
    const dx = height[z * n + ((x + 1) % n)] - height[z * n + ((x + n - 1) % n)];
    const dz = height[((z + 1) % n) * n + x] - height[((z + n - 1) % n) * n + x];
    d.set([byte(0.5 + dx * strong), byte(0.5 + dz * strong), byte(height[k]), byte(alpha(k))], k * 4);
  }
  return picture(n, n, d);
}

let soft: THREE.DataTexture | null = null;
/** Red: large soft spots. Green: fine grain. Blue: spots of middle size. Alpha: how far the next crack is. */
export function spots(): THREE.DataTexture {
  if (soft) return soft;
  const n = 256;
  const d = new Uint8Array(n * n * 4);
  const [a, b, c, e, f, g, h] = [lap(7, 3), lap(17, 5), lap(41, 7), lap(60, 9), lap(110, 13), lap(24, 21), lap(53, 33)];
  const cells = 9;
  const roll = luck(61);
  const seeds = Array.from({ length: cells * cells }, () => [roll() * 0.86 + 0.07, roll() * 0.86 + 0.07]);
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
    const u = x / n;
    const v = z / n;
    const big = a(u, v) * 0.5 + b(u, v) * 0.32 + c(u, v) * 0.18;
    // Ice breaks into plates. A crack runs where two of them are equally near.
    const px = (u + (b(u, v) - 0.5) * 0.014) * cells;
    const pz = (v + (g(u, v) - 0.5) * 0.014) * cells;
    let first = 9;
    let second = 9;
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
      const ci = Math.floor(px) + i;
      const cj = Math.floor(pz) + j;
      const s = seeds[((cj % cells) + cells) % cells * cells + ((ci % cells) + cells) % cells];
      const l = Math.hypot(ci + s[0] - px, cj + s[1] - pz);
      if (l < first) { second = first; first = l; } else if (l < second) second = l;
    }
    d.set([byte((big - 0.5) * 1.9 + 0.5), byte(e(u, v) * 0.6 + f(u, v) * 0.4), byte(g(u, v) * 0.7 + h(u, v) * 0.3), byte((second - first) * 2.4)], (z * n + x) * 4);
  }
  soft = picture(n, n, d);
  return soft;
}

/** Ripples that the wind has made. Two rows of waves which do not quite agree, so that they fork and end like real ones. */
function ripples(): THREE.DataTexture {
  const n = 512;
  const h = new Float32Array(n * n);
  const [a, b, c, e] = [lap(3, 41), lap(5, 43), lap(9, 47), lap(26, 51)];
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
    const u = x / n;
    const v = z / n;
    const bend = (a(u, v) - 0.5) * 1.9 + (c(u, v) - 0.5) * 0.55;
    const one = Math.sin(6.2832 * (14 * v + u + bend));
    const two = Math.sin(6.2832 * (13 * v - u + bend * 0.7 + (b(u, v) - 0.5) * 1.6));
    const wave = 0.5 + 0.5 * clamp(one * 0.72 + two * 0.5, -1, 1);
    // Round below, sharp on top.
    h[z * n + x] = clamp(Math.pow(wave, 1.45) * (0.62 + 0.5 * b(v, u)) + (e(u, v) - 0.5) * 0.05);
  }
  return leaning(n, h, 2.2, k => h[k]);
}

/** Small round stones, some of them half under the sand. Alpha is where there is a stone at all. */
function pebbles(): THREE.DataTexture {
  const n = 256;
  const h = new Float32Array(n * n);
  const on = new Float32Array(n * n);
  const roll = luck(83);
  for (let i = 0; i < 420; i++) {
    const r = 1.8 + 6.5 * roll() ** 4;
    const [cx, cz] = [roll() * n, roll() * n];
    const shade = 0.5 + roll() * 0.5;
    const flat = 0.75 + roll() * 0.5;
    for (let z = Math.floor(cz - r - 1); z <= cz + r + 1; z++) for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
      const l = Math.hypot((x - cx) * flat, z - cz) / r;
      if (l >= 1) continue;
      const k = ((z + n) % n) * n + ((x + n) % n);
      const up = Math.sqrt(1 - l * l) * (r / 9);
      if (up > h[k]) { h[k] = up; on[k] = shade; }
    }
  }
  return leaning(n, h, 1.5, k => on[k]);
}

/** Rock in layers, from below to above. The first picture is colour and how far a layer stands out, the second how its edges catch light, sand and shadow. */
function layers(): [THREE.DataTexture, THREE.DataTexture] {
  const n = 1024;
  const roll = luck(207);
  const colours = ['#8a3822', '#a84e2f', '#964027', '#b65e3a', '#7c3020', '#b15433', '#c67a50', '#9c4329', '#d1916a', '#a54a2d'].map(c => new THREE.Color(c));
  const out = new Float32Array(n);
  const which = new Uint8Array(n);
  const shade = new Float32Array(n);
  for (let y = 0, last = 0; y < n;) {
    const thick = Math.min(n - y, Math.round(6 + 70 * roll() ** 2));
    let c = Math.floor(roll() * colours.length);
    if (c === last) c = (c + 1) % colours.length;
    last = c;
    const stands = 0.15 + 0.85 * roll();
    for (let i = 0; i < thick; i++) {
      out[y + i] = stands - 0.22 * (i / thick) ** 3;
      which[y + i] = c;
      shade[y + i] = 0.9 + 0.2 * roll() - 0.16 * (1 - i / thick);
    }
    y += thick;
  }
  const a = new Uint8Array(n * 4);
  const b = new Uint8Array(n * 4);
  const at = (y: number) => out[(y + n) % n];
  for (let y = 0; y < n; y++) {
    const c = colours[which[y]];
    a.set([byte(Math.sqrt(c.r * shade[y])), byte(Math.sqrt(c.g * shade[y])), byte(Math.sqrt(c.b * shade[y])), byte(at(y))], y * 4);
    // Above an edge the rock steps back, and sand lies there. Below an edge it is dark.
    const tread = clamp(at(y - 3) - at(y + 3));
    const under = clamp(at(y + 5) - at(y - 2));
    b.set([byte(0.5 + (at(y - 2) - at(y + 2)) * 0.7), byte(tread * 1.6), byte(under * 1.5), 255], y * 4);
  }
  return [picture(1, n, a), picture(1, n, b)];
}

/** How the land lies, seen from above. Red: how much of the sky a place sees. Green: hollow or hill, 0.5 is neither. Blue: the same, seen from farther away. */
function lie(land: Land): THREE.DataTexture {
  const n = Math.round(HALF / 2) + 1;
  const step = (HALF * 2) / (n - 1);
  const h = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h[j * n + i] = land.at(i * step - HALF, j * step - HALF);
  const at = (i: number, j: number) => h[clamp(j, 0, n - 1) * n + clamp(i, 0, n - 1)];
  const d = new Uint8Array(n * n * 4);
  const ways = Array.from({ length: 8 }, (_, k) => [Math.cos(k * 0.7854 + 0.2), Math.sin(k * 0.7854 + 0.2)]);
  const mean = (i: number, j: number, r: number) => ways.reduce((s, [x, z]) => s + at(Math.round(i + x * r), Math.round(j + z * r)), 0) / 8;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const me = at(i, j);
    let open = 0;
    for (const [x, z] of ways) {
      let steep = 0;
      for (const r of [1.5, 3, 5, 9, 15]) steep = Math.max(steep, (at(Math.round(i + x * r), Math.round(j + z * r)) - me) / (r * step));
      open += 1 / Math.sqrt(1 + steep * steep);
    }
    d.set([byte((open / 8) ** 1.5), byte(0.5 + (mean(i, j, 2) - me) * 0.28), byte(0.5 + (mean(i, j, 9) - me) * 0.07), 255], (j * n + i) * 4);
  }
  const t = picture(n, n, d, false);
  t.anisotropy = 1;
  return t;
}

const more = Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -1e4, -1e4));
/** Another patch of old ice, for example in a crater far out: which one (0 to 5), its middle, and half its width and depth. Without a size it goes away. */
export function iceAt(k: number, x = 0, z = 0, wide = -1e4, deep = wide) { more[k]?.set(x, z, wide, deep); }

/** The ground. With a land it also knows where its hollows are. */
export function groundPaint(sunDir: THREE.Vector3, land?: Land): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.95, metalness: 0 });
  const [rock, edge] = layers();
  const uniforms: Record<string, THREE.IUniform> = {
    uSun: { value: sunDir }, uSpots: { value: spots() }, uRipple: { value: ripples() }, uPebble: { value: pebbles() }, uRock: { value: rock }, uEdge: { value: edge },
    uLie: { value: land ? lie(land) : picture(1, 1, new Uint8Array([255, 128, 128, 255])) },
    uMore: { value: more },
    uIce: { value: new THREE.Vector4((ICE.x0 + ICE.x1) / 2, (ICE.z0 + ICE.z1) / 2, (ICE.x1 - ICE.x0) / 2 - 0.5, (ICE.z1 - ICE.z0) / 2 - 0.5) },
  };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vWn;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.0)).xyz; vWn = normal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        #define MATTE gIce < 0.02
        varying vec3 vW; varying vec3 vWn; uniform sampler2D uSpots; uniform sampler2D uRipple; uniform sampler2D uPebble; uniform sampler2D uRock; uniform sampler2D uEdge; uniform sampler2D uLie; uniform vec4 uIce; uniform vec4 uMore[6]; uniform vec3 uSun;
        float gIce; float gRock; float gSand; float gOpen; float gCrack; vec3 gN; vec2 gDx; vec2 gDy;
        vec4 look(sampler2D t, vec2 uv, float k) { return textureGrad(t, uv, gDx * k, gDy * k); }
        vec3 hash3(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
        // One grain in every small square is a mirror. It flashes when it happens to lie right between the eye and the sun.
        float glints(vec2 p, vec3 h) {
          vec2 id = floor(p); vec3 r = hash3(id);
          float near = smoothstep(0.34, 0.1, length(fract(p) - 0.5 - (r.xy - 0.5) * 0.5));
          vec3 n = normalize(vec3(r.x - 0.5, 0.85 + r.z * 0.4, r.y - 0.5));
          return near * smoothstep(0.9978, 0.9998, dot(n, h)) * r.z * 1.6;
        }`)
      .replace('#include <color_fragment>', `
        float fine = uAir[6].w;
        vec3 up = normalize(vWn);
        float steep = 1.0 - up.y;
        gDx = dFdx(vW.xz); gDy = dFdy(vW.xz);
        vec2 yd = vec2(dFdx(vW.y), dFdy(vW.y));
        vec4 wide = texture2D(uSpots, vW.xz / 210.0);
        vec4 mid = texture2D(uSpots, vW.xz / 47.0 + 0.3);
        vec4 near = texture2D(uSpots, vW.xz / 9.0);
        float here = step(max(abs(vW.x), abs(vW.z)), ${HALF.toFixed(1)});
        vec3 lies = mix(vec3(0.9, 0.5, 0.5), texture2D(uLie, vW.xz / ${(HALF * 2).toFixed(1)} + 0.5).rgb, here);
        gOpen = lies.r;
        float hollow = (lies.g - 0.5) * 2.0;
        float deep = (lies.b - 0.5) * 2.0;
        // The wind comes from one side, and bends a little round every hill.
        vec2 w = vec2(vW.x * 0.906 + vW.z * 0.423, vW.z * 0.906 - vW.x * 0.423) + up.xz * 5.0;
        vec4 comb = texture2D(uSpots, vec2(w.x / 190.0, w.y / 74.0 + (mid.r - 0.5) * 0.05) + 0.1);
        float swept = comb.r * 0.7 + texture2D(uSpots, vec2(w.x / 41.0, w.y / 15.0) + 0.4).r * 0.3;
        gRock = smoothstep(0.13, 0.27, steep + (mid.r - 0.5) * 0.09 + (near.r - 0.5) * 0.05 - max(hollow, 0.0) * 0.05);
        vec2 away = abs(vW.xz - uIce.xy) - uIce.zw;
        float shore = max(away.x, away.y);
        for (int i = 0; i < 6; i++) { vec2 q = abs(vW.xz - uMore[i].xy) - uMore[i].zw; shore = min(shore, max(q.x, q.y)); }
        gIce = smoothstep(2.2, -1.2, shore + (mid.r - 0.5) * 9.0 + (near.r - 0.5) * 3.4);
        gSand = (1.0 - gRock) * (1.0 - gIce);
        gN = up;

        // Sand: deep red where it lies low, pale dust on what the wind can reach.
        float pale = clamp(0.47 + (swept - 0.5) * 0.62 + (wide.r - 0.5) * 0.42 + (mid.b - 0.5) * 0.22 - hollow * 0.55 - deep * 0.55 + clamp(vW.y * 0.013, -0.2, 0.22), 0.0, 1.0);
        vec3 sand = mix(vec3(0.40, 0.105, 0.05), vec3(0.67, 0.235, 0.115), smoothstep(0.0, 0.55, pale));
        sand = mix(sand, vec3(0.86, 0.44, 0.265), smoothstep(0.5, 1.0, pale) * 0.9);
        sand *= 0.76 + 0.24 * near.g + 0.14 * mid.g + 0.12 * near.r;
        float calm = smoothstep(0.34, 0.16, steep * 2.0);
        if (fine > 0.5 && gSand > 0.01) {
          // Small ripples near by, and slow long waves that one sees from above.
          float patches = smoothstep(0.42, 0.72, mid.b * 0.45 + swept * 0.35 + wide.b * 0.35 + hollow * 0.3);
          float waves = smoothstep(0.45, 0.8, mid.r * 0.5 + wide.r * 0.6);
          vec4 small = look(uRipple, w / 10.5, 0.0952);
          vec4 big = look(uRipple, w / 71.0 + vec2(0.3, 0.7), 0.0141);
          vec2 lean = (small.rg - 0.5) * (0.08 + 0.72 * patches) * calm + (big.rg - 0.5) * 0.36 * waves * calm;
          lean = vec2(lean.x * 0.906 - lean.y * 0.423, lean.y * 0.906 + lean.x * 0.423);
          gN.xz -= lean * gSand * 1.25;
          sand *= 1.0 + ((small.b - 0.45) * 0.3 * (0.12 + patches) + (big.b - 0.45) * 0.16 * waves) * calm;
          float stony = fine < 1.5 ? 0.0 : smoothstep(0.56, 0.72, mid.g * 0.5 + texture2D(uSpots, vW.xz / 31.0 + 0.7).b * 0.6) * gSand * smoothstep(85.0, 35.0, length(vAir));
          if (stony > 0.01) {
            vec4 p = look(uPebble, vW.xz / 4.6, 0.2174);
            float on = smoothstep(0.25, 0.45, p.a) * stony;
            gN.xz -= (p.rg - 0.5) * 2.6 * stony;
            sand = mix(sand * (1.0 - 0.1 * stony), mix(sand, vec3(dot(sand, vec3(0.5, 0.4, 0.1))), 0.25) * mix(0.72, 1.42, smoothstep(0.5, 1.0, p.a)), on);
          }
        }

        vec3 ground = sand;
        if (gRock > 0.005) {
          // On a wall the picture is laid on from the side, otherwise it would be pulled into long threads.
          float east = smoothstep(0.35, 0.65, up.x * up.x / max(0.0001, up.x * up.x + up.z * up.z));
          float along = mix(vW.x, vW.z + 31.0, east);
          vec2 ad = mix(vec2(gDx.x, gDy.x), vec2(gDx.y, gDy.y), east);
          vec4 rough = textureGrad(uSpots, vec2(along, vW.y * 1.4) / 8.0, vec2(ad.x, yd.x * 1.4) / 8.0, vec2(ad.y, yd.y * 1.4) / 8.0);
          vec4 blocks = textureGrad(uSpots, vec2(along, vW.y * 0.34) / 30.0 + 0.2, vec2(ad.x, yd.x * 0.34) / 30.0, vec2(ad.y, yd.y * 0.34) / 30.0);
          // Layers lie level. They only sag a little over a long way, and water has gnawed at their edges.
          float y = (vW.y + (wide.r - 0.5) * 7.0 + (mid.r - 0.5) * 0.7 + (blocks.b - 0.5) * 0.42) / 39.0;
          vec2 dy = yd / 39.0;
          vec4 r = textureGrad(uRock, vec2(0.5, y), vec2(0.0, dy.x), vec2(0.0, dy.y));
          vec4 e = textureGrad(uEdge, vec2(0.5, y), vec2(0.0, dy.x), vec2(0.0, dy.y));
          vec3 rock = r.rgb * r.rgb * (0.78 + 0.42 * rough.g) * (0.86 + 0.28 * blocks.r);
          // Upright cracks, as in a wall of old bricks.
          float gap = smoothstep(0.1, 0.02, blocks.a) * smoothstep(0.2, 0.5, r.a);
          rock *= (1.0 - 0.55 * e.b) * (1.0 - 0.42 * gap);
          float shelf = max(smoothstep(0.1, 0.5, e.g), smoothstep(0.62, 0.8, up.y + (rough.r - 0.5) * 0.3) * 0.75);
          rock = mix(rock, sand * 1.06, shelf * (0.35 + 0.5 * smoothstep(0.3, 0.6, rough.b)));
          ground = mix(ground, rock, gRock);
          vec3 side = normalize(vec3(up.z, 0.0, -up.x) + vec3(0.0001));
          gN.y += ((e.r - 0.5) * 2.3 + (rough.r - 0.5) * 0.5) * gRock;
          gN += side * (blocks.r - 0.5) * 0.9 * gRock * fine * 0.5;
        }
        gCrack = 0.0;
        if (gIce > 0.005) {
          vec3 eye = normalize(cameraPosition - vW);
          // The second layer of cracks lies deeper, so it moves behind the first one.
          vec2 down = vW.xz - eye.xz / max(eye.y, 0.25) * 1.3;
          float c1 = smoothstep(0.06, 0.012, look(uSpots, vW.xz / 41.0 + 0.1, 0.0244).a + (near.r - 0.5) * 0.02);
          float c2 = smoothstep(0.13, 0.02, look(uSpots, down / 27.0 + 0.55, 0.037).a) * 0.5;
          float veil = look(uSpots, down / 52.0, 0.0192).r;
          // Deep in the middle, white with frost at the rim.
          float rim = smoothstep(-9.0, 1.0, shore + (mid.r - 0.5) * 9.0);
          float snow = clamp(smoothstep(0.56, 0.95, mid.g * 0.5 + swept * 0.55) * 0.55 + rim * 0.75, 0.0, 1.0);
          gCrack = max(c1, c2);
          vec3 ice = mix(vec3(0.09, 0.34, 0.47), vec3(0.24, 0.58, 0.69), veil);
          ice = mix(ice, vec3(0.74, 0.92, 0.96), max(c1 * 0.75, c2 * 0.5));
          ice = mix(ice, vec3(0.78, 0.88, 0.91), snow * 0.8);
          ground = mix(ground, ice, gIce * (1.0 - 0.25 * smoothstep(0.75, 0.4, gIce)));
          gCrack *= 1.0 - snow * 0.7;
          gN.xz += (vec2(near.r, near.b) - 0.5) * 0.10 * gIce;
        }
        diffuseColor.rgb = ground;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.94, 0.17 + 0.3 * near.g, gIce * 0.95);')
      .replace('#include <normal_fragment_maps>', `
        {
          // A bump on the dark side of a hill never catches the sun.
          float lit = dot(up, uSun);
          vec3 n = normalize(gN);
          n -= uSun * max(0.0, dot(n, uSun) - max(lit, 0.0)) * (1.0 - smoothstep(0.0, 0.25, lit));
          normal = normalize((viewMatrix * vec4(normalize(n), 0.0)).xyz) * (gl_FrontFacing ? 1.0 : -1.0);
        }`)
      .replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>
        // Little sky reaches the floor of a canyon, and what does is red from the walls.
        irradiance *= mix(vec3(1.5, 1.0, 0.82), vec3(1.0), gOpen);
        radiance *= gOpen;
        #if NUM_DIR_LIGHTS > 0
        {
          vec3 to = normalize(cameraPosition - vW);
          float against = max(0.0, -dot(to, uSun));
          float thin = 1.0 - max(0.0, dot(to, normalize(mix(up, gN, 0.5))));
          // Towards the sun every crest has a thin bright edge.
          reflectedLight.directDiffuse += directLight.color * diffuseColor.rgb * against * against * thin * thin * thin * 0.5 * gSand;
          float far = length(vAir);
          if (fine > 1.5 && far < 70.0 && gRock < 0.9) {
            vec3 h = normalize(to + uSun);
            float big = log2(max(far, 7.0) * 0.0036);
            float cell = exp2(floor(big));
            float f = fract(big);
            vec2 p = vW.xz + up.xz * 3.0;
            float g = glints(p / cell, h) * (1.0 - f) + glints(p / (cell * 2.0) + 17.0, h) * f;
            reflectedLight.directSpecular += directLight.color * (vec3(1.0, 0.86, 0.66) * gSand + vec3(0.8, 0.95, 1.0) * gIce * 1.3) * g * uAir[9].z * smoothstep(70.0, 14.0, far);
          }
        }
        #endif`)
      .replace('#include <emissivemap_fragment>', `
        // At night old ice gives back a little of the day.
        totalEmissiveRadiance += vec3(0.02, 0.24, 0.42) * gIce * (0.16 + 0.9 * gCrack) * uAir[5].w * (1.0 - uAir[0].w);`);
  };
  return m;
}

const pools: THREE.Mesh[] = [];
const poolPaints = new Map<string, THREE.ShaderMaterial>();
const shape = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
/**
 * Warm light that falls out of a window on to the ground. It follows the lamps of the stage by itself, and by day it is not even drawn.
 * Put it flat on the ground in front of a window: `const p = makePool('#ffb45e', 5); p.position.set(x, 0.06, z); building.add(p)`.
 * Scale x or z to make it long. It brightens what is there, so sand keeps its ripples.
 */
export function makePool(color: string, r: number): THREE.Mesh {
  const m = poolPaints.get(color) ?? new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { color: { value: new THREE.Color(color) } }]),
    vertexShader: 'varying vec2 vUv;\n#include <fog_pars_vertex>\nvoid main(){ vUv = uv * 2.0 - 1.0; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: `varying vec2 vUv; uniform vec3 color;
      #include <fog_pars_fragment>
      void main(){ float q = max(0.0, 1.0 - dot(vUv, vUv)); float lamps = uAir[5].w; gl_FragColor = vec4((color * 0.7 + 0.22) * vec3(0.9, 1.1, 0.8) * (q * (2.0 + 13.0 * q * q * q)) * lamps * lamps * lamps * (1.0 - 0.55 * uAir[0].w) * (1.0 - airThick(vAir)), 1.0); }`,
  });
  poolPaints.set(color, m);
  const p = new THREE.Mesh(shape, m);
  p.scale.set(r, 1, r);
  p.renderOrder = 1;
  p.castShadow = p.receiveShadow = false;
  p.layers.disableAll();
  pools.push(p);
  return p;
}
/** Stage calls this. Pools are switched with layers, so "visible" stays free for whoever owns them. */
export function poolsAt(lamps: number) {
  const on = smooth(0, 0.04, lamps) > 0;
  for (const p of pools) if (on) p.layers.set(0); else p.layers.disableAll();
}
