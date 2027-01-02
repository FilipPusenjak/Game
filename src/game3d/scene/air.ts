// The air of Mars: one set of numbers and one small piece of shader that the sky, the fog, the shadows and everything
// shiny share. Far away hills therefore always have the colour of the sky behind them, and glass reflects that same sky.
import * as THREE from 'three';
import { spots } from './sand';
import { SHADE, SHADE_WORDS } from './shadeWords';

/** Ten times four numbers, the same array for every material. Stage fills it once for every picture. */
export const AIR = new Float32Array(40);
/* 0 where the sun is, storm     1 horizon, thickness        2 zenith, how fast it gets thinner higher up
   3 glow of the sun, its disc   4 halo at dusk, how much    5 horizon away from the sun, lamps
   6 where light comes from, finery   7 light from the ground, mist in low places
   8 shadow: width and depth of a metre, time, brightness of the shop window   9 the sun seen from above, glitter */

const WORDS = `
  uniform vec4 uAir[10];
  /** The sky without its sun. Below the horizon it stays as it is at the horizon. */
  vec3 airAt(vec3 d) {
    float side = 0.5 + 0.5 * dot(d.xz, uAir[9].xy);
    vec3 c = mix(uAir[5].rgb, uAir[1].rgb, smoothstep(0.1, 0.95, side));
    float h = clamp(d.y * 1.3, 0.0, 1.0);
    c = mix(c, uAir[2].rgb, 1.0 - (1.0 - h) * (1.0 - h) * (1.0 - h * 0.5));
    float s = max(dot(d, uAir[0].xyz), 0.0);
    float s4 = s * s * s * s; float s16 = s4 * s4 * s4 * s4;
    c += uAir[3].rgb * (s4 * s * 0.16 + s16 * 0.16 + s16 * s16 * s16 * 0.24) * uAir[3].w;
    // Fine dust lets blue light through only close to the sun.
    return mix(c, uAir[4].rgb * (1.0 + s16 * s4 * 0.5), uAir[4].w * (s16 * 0.5 + s4 * 0.36 + s * s * 0.08));
  }
  float airThick(vec3 to) {
    float far = length(to);
    float x = to.y * uAir[2].w;
    // How much dust lies between the eye and that place, when it gets thinner higher up.
    float low = exp(-max(cameraPosition.y + 17.0, 0.0) * uAir[2].w) * (abs(x) < 0.001 ? 1.0 : (1.0 - exp(-x)) / x);
    float t = far * uAir[1].w;
    return 1.0 - exp(-t * t * (0.55 + 0.9 * low) - far * uAir[7].w * low);
  }`;

const SHINE = `
  /** What a shiny thing reflects: sky, sun, the red ground, and a tall window, as in a shop for toys. */
  vec3 airShine(vec3 r, float rough) {
    float w = 0.05 + rough * 0.95;
    vec3 c = mix(uAir[7].rgb, airAt(normalize(vec3(r.x, max(r.y, 0.0) * (1.0 - rough * 0.5) + 0.02, r.z))), smoothstep(-w, w, r.y));
    float s = max(dot(r, uAir[6].xyz), 0.0);
    c += uAir[3].rgb * pow(s, mix(42.0, 3.0, rough)) * mix(1.1, 0.16, rough) * uAir[8].w;
    vec3 side = vec3(uAir[9].y, 0.0, -uAir[9].x);
    vec3 pane = normalize(side * 0.62 + vec3(uAir[9].x * 0.25, 0.62, uAir[9].y * 0.25));
    vec3 along = normalize(cross(vec3(0.0, 1.0, 0.0), pane));
    vec2 q = abs(vec2(dot(r, along), dot(r, cross(pane, along))));
    float e = 0.02 + rough * 0.42;
    float in_ = smoothstep(e, -e, q.x - 0.2) * smoothstep(e, -e, q.y - 0.3) * smoothstep(0.0, 0.2, dot(r, pane)) * mix(1.0, smoothstep(0.0, 0.03, q.x - 0.01), 1.0 - smoothstep(0.1, 0.3, rough));
    return c + mix(uAir[1].rgb, vec3(1.0), 0.6) * in_ * uAir[8].w * (2.6 - 2.4 * rough);
  }`;

const SOFT = `
  vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
  float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
  #ifdef USE_FOG
  if ( uAir[6].w > 1.5 ) {
    // Four looks tell how far away the thing is that throws the shadow. The farther, the softer its edge.
    float away = 0.0; float reach = 0.7; float dark = 0.0;
    for ( int i = 0; i < 4; i ++ ) {
      vec2 at = vogelDiskSample( i, 4, phi ) * reach * 0.045 * uAir[8].x;
      float hit = 1.0 - texture( shadowMap, vec3( shadowCoord.xy + at, shadowCoord.z - reach * uAir[8].y ) );
      away = max( away, reach * hit ); dark += hit;
      reach *= 2.8;
    }
    float radius = max( texelSize.x * 1.25, away * 0.045 * uAir[8].x );
    // In full light and in full shadow a few looks are enough. Only the edge needs more.
    int looks = dark < 0.01 || dark > 3.99 ? 4 : 10;
    shadow = 0.0;
    for ( int i = 0; i < looks; i ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, looks, phi ) * radius, shadowCoord.z ) );
    shadow /= float( looks );
  } else
  #endif
  {
    shadow = 0.0;
    for ( int i = 0; i < 5; i ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, 5, phi ) * shadowRadius * texelSize, shadowCoord.z ) );
    shadow *= 0.2;
  }`;

/** Teaches all materials of three.js about this air, once. Whatever has fog gets it, also shaders that include the fog of three.js. */
function teach() {
  const c = THREE.ShaderChunk as Record<string, string>;
  c.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vAir;\n#endif';
  c.fog_vertex = '#ifdef USE_FOG\n vAir = mvPosition.xyz * mat3(viewMatrix);\n#endif';
  c.fog_pars_fragment = `#ifdef USE_FOG\n varying vec3 vAir;\n${WORDS}\n${SHADE_WORDS}\n#endif`;
  c.fog_fragment = `#ifdef USE_FOG
    vec3 airFar = airAt(normalize(vAir));
    if (uShade[0].w > 0.001) {
      // A piece of night stands in the land (see shade.ts). Whatever has no light of its own gets dark in it, and so does the air.
      float away = length(vAir);
      vec2 way = min(nightWay(vAir / away), away);
      float part = (way.y - way.x) * uShade[0].w;
      #ifndef LIT
        gl_FragColor.rgb *= mix(vec3(1.0), vec3(0.10, 0.15, 0.32), nightAt(cameraPosition + vAir));
      #endif
      // Eyes that are used to the dark see hardly any red: what has no lamp on it turns blue.
      float dim = dot(gl_FragColor.rgb, vec3(0.45, 0.40, 0.15));
      gl_FragColor.rgb = mix(gl_FragColor.rgb, dim * vec3(0.62, 1.0, 2.3), 0.72 * nightAt(cameraPosition + vAir) * exp(-dim * 9.0));
      float column = 1.0 - (1.0 - uShade[1].w) * 0.88 * nightThick(part);
      airFar = mix(airFar, uShade[2].rgb, part / away) * column;
      gl_FragColor.rgb *= column;
    }
    gl_FragColor.rgb = mix(gl_FragColor.rgb, airFar, airThick(vAir));
  #endif`;
  // The sun does not shine into it, and only a little blue light comes down from its sky. At its edge the last light is red.
  c.lights_pars_begin = '#define LIT\n' + c.lights_pars_begin
    .replace('light.color = directionalLight.color;', `light.color = directionalLight.color;
      #ifdef USE_FOG
        { float n = nightAt(cameraPosition + vAir); light.color *= mix(1.0, 1.75, uShade[1].w) * vec3(1.0 - n * n * n, 1.0 - n, 1.0 - sqrt(n)) + vec3(0.012, 0.018, 0.04) * n; }
      #endif`)
    .replace('vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );', `vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
      #ifdef USE_FOG
        irradiance *= mix(vec3(1.0), vec3(0.17, 0.28, 0.62), nightAt(cameraPosition + vAir));
      #endif`);
  // three.js lets its hemisphere light shine on glossy things as a plain two-coloured room. Ours is the real sky.
  const old = 'vec3 getIndirectLightRadiance( const in vec3 lookupVec, const in vec3 lookupNormal, const in float roughness ) {';
  c.lights_pars_begin = c.lights_pars_begin.replace(old, `#ifdef USE_FOG\n${SHINE}\n#endif\n${old}
    #ifdef USE_FOG
      #ifdef MATTE
        if (MATTE) return mix(uAir[7].rgb, uAir[1].rgb, 0.5) * mix(vec3(1.0), vec3(0.05, 0.09, 0.22), nightAt(cameraPosition + vAir));
      #endif
      return airShine(normalize(mix(lookupVec, lookupNormal, pow4(roughness)) * mat3(viewMatrix)), roughness) * mix(vec3(1.0), vec3(0.05, 0.09, 0.22), nightAt(cameraPosition + vAir));
    #endif`);
  c.shadowmap_pars_fragment = c.shadowmap_pars_fragment.replace(/\/\/ Hardware PCF with LinearFilter gives us 4-tap filtering per sample\s+\/\/ 5 samples[\s\S]*?\) \* 0\.2;/, SOFT);
  Object.assign(THREE.UniformsLib.fog, { uAir: { value: AIR }, uShade: { value: SHADE } });
  for (const s of Object.values(THREE.ShaderLib)) if ('fogColor' in s.uniforms) Object.assign(s.uniforms, { uAir: { value: AIR }, uShade: { value: SHADE } });
}
teach();

const SKY = {
  vertexShader: 'varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
  fragmentShader: `
    varying vec3 vDir; uniform sampler2D map; uniform vec3 earth; uniform float earthLight; uniform vec3 phobos; uniform vec3 deimos; uniform float stars; uniform float clouds; uniform float moons;
    ${WORDS}
    ${SHADE_WORDS}
    float noise(vec2 p) { return texture2D(map, p).r; }
    void main(){
      vec3 d = normalize(vDir);
      vec3 c = airAt(d);
      vec3 sun = uAir[0].xyz;
      float s = dot(d, sun);
      float time = uAir[8].z;
      float storm = uAir[0].w;
      float left = skyLeft(d);
      float starry = max(stars, (1.0 - left) * uShade[1].w);
      c = mix(mix(vec3(0.030, 0.050, 0.135), vec3(0.005, 0.009, 0.034), clamp(d.y * 1.5, 0.0, 1.0)), c, left);
      if (starry > 0.01 && d.y > -0.05) {
        // The Milky Way: a soft river of light with dark dust in it.
        vec3 pole = normalize(vec3(0.62, 0.42, -0.66));
        vec3 a = normalize(cross(pole, vec3(0.0, 1.0, 0.0)));
        vec2 q = vec2(atan(dot(d, cross(pole, a)), dot(d, a)) * 0.6366, dot(d, pole));
        float n = noise(q * vec2(0.45, 0.36)) * 0.6 + noise(q * vec2(1.3, 1.0) + 0.37) * 0.4;
        float fine = noise(q * vec2(3.1, 2.5));
        float w = q.y * 3.6 + (n - 0.5) * 1.1;
        float river = exp(-w * w * 2.2);
        float heart = exp(-dot(q - vec2(0.55, 0.0), q - vec2(0.55, 0.0)) * vec2(1.0).x * 5.0);
        float dust = smoothstep(0.36, 0.74, n * 0.65 + fine * 0.35) * exp(-q.y * q.y * 46.0);
        vec3 light = mix(vec3(0.11, 0.12, 0.23), vec3(0.32, 0.23, 0.23), heart) * river * (0.35 + 0.75 * fine + 0.5 * heart) * (1.0 - 0.8 * dust);
        c += light * starry * smoothstep(-0.02, 0.3, d.y);
      }
      if (clouds > 0.01 && d.y > 0.0) {
        // Ice clouds, thin and very high, combed by the wind.
        vec2 p = d.xz / (d.y + 0.16);
        p = vec2(p.x * 0.83 + p.y * 0.56, p.y * 0.83 - p.x * 0.56) + vec2(time * 0.0011, 0.0);
        float bend = noise(p * 0.045) - 0.5;
        float comb = noise(vec2(p.x * 0.05, p.y * 0.42 + bend * 0.5)) * 0.55 + noise(vec2(p.x * 0.13 + 0.4, p.y * 1.05 + bend * 0.9)) * 0.3 + noise(vec2(p.x * 0.3, p.y * 2.3)) * 0.15;
        float where = smoothstep(0.38, 0.78, noise(p * 0.03 + 0.21));
        float veil = smoothstep(0.42, 0.86, comb) * where * smoothstep(0.02, 0.2, d.y) * smoothstep(1.0, 0.45, d.y);
        float near = max(s, 0.0);
        vec3 lit = mix(uAir[1].rgb, uAir[3].rgb, 0.35 + 0.5 * near * near) * (1.12 + 0.9 * near * near * near * near * near * near);
        c = mix(c, lit, veil * clouds * 0.42);
      }
      float disc = uAir[3].w;
      // A soft edge, and light that gets a little weaker towards it.
      float in_ = smoothstep(0.99972, 0.99983, s);
      c = mix(c, uAir[3].rgb * mix(1.0, 9.0 + 5.0 * smoothstep(0.9998, 1.0, s), 1.0 - storm), in_ * max(disc, 0.5 * storm) * smoothstep(-0.12, -0.02, sun.y));
      c += uAir[3].rgb * (exp((s - 1.0) * 420.0) * 0.45 + exp((s - 1.0) * 60.0) * 0.16) * disc * (1.0 - storm) * (1.0 - uShade[1].w);
      if (uShade[1].w > 0.001 && s > 0.9) {
        // The moon stands in front of the sun. Whoever comes near the edge of the night sees the first beam of sun behind it.
        float in2 = uShade[1].w;
        vec3 a = normalize(cross(vec3(0.0, 1.0, 0.0), sun)); vec3 b = cross(sun, a);
        vec2 o = (cameraPosition.xz - uShade[0].xy) / uShade[0].z;
        vec2 q = vec2(dot(d, a), dot(d, b)) / 0.066;
        vec2 m = q + vec2(dot(o, a.xz), dot(o, normalize(sun.xz)) * 0.6) * 0.36;
        float t = atan(m.y, m.x);
        float big = 1.0 + 0.05 * sin(t * 3.0 + 1.0) + 0.045 * sin(t * 5.0) + 0.02 * sin(t * 9.0 + 2.0);
        m = vec2(m.x * 0.95 + m.y * 0.1, m.y * 1.1 - m.x * 0.06) / big;
        float r = length(m); float rs = length(q);
        float rays = 0.55 + 0.9 * noise(vec2(t * 0.35 + 0.3, 0.2)) * noise(vec2(t * 1.3, 0.71));
        vec3 glow = vec3(1.0, 0.80, 0.58) * (exp(-max(r - 1.0, 0.0) * 9.0) * 2.4 + exp(-max(r - 1.0, 0.0) * 1.9) * 0.5 * rays) + vec3(0.5, 0.62, 1.0) * exp(-max(r - 1.0, 0.0) * 0.55) * 0.085;
        glow += vec3(1.0, 0.93, 0.82) * 26.0 * smoothstep(0.93, 0.86, rs);
        vec3 pits = vec3(0.010, 0.012, 0.022) * (0.6 + noise(m * 0.16 + 0.3));
        c = mix(c, mix(c + glow, pits, smoothstep(1.0, 0.965, r)), in2);
      }
      float moons_ = moons * (1.0 - uShade[0].w);
      if (moons_ > 0.01) {
        float m = dot(d, phobos);
        if (m > 0.9996) {
          // A potato of a moon, lit by the same sun.
          vec3 a = normalize(cross(vec3(0.0, 1.0, 0.0), phobos)); vec3 b = cross(phobos, a);
          vec2 q = vec2(dot(d, a), dot(d, b)) / 0.0172; q = vec2(q.x * 0.82 + q.y * 0.2, q.y * 1.14 - q.x * 0.12);
          float t = atan(q.y, q.x);
          float r = length(q) * (1.0 + 0.07 * sin(t * 3.0 + 1.0) + 0.05 * sin(t * 5.0));
          vec3 n = vec3(q, sqrt(max(0.0, 1.0 - r * r)));
          vec3 to = vec3(dot(sun, a), dot(sun, b), -dot(sun, phobos));
          float pits = smoothstep(0.34, 0.2, length(q - vec2(0.36, 0.1))) + smoothstep(0.2, 0.1, length(q + vec2(0.3, 0.34))) + smoothstep(0.16, 0.08, length(q - vec2(-0.25, 0.42)));
          float l = (0.07 + max(0.0, dot(n, normalize(to + vec3(0.0, 0.3, 0.55))))) * (1.0 - 0.32 * pits) * (0.8 + 0.4 * noise(q * 0.11));
          float on = smoothstep(1.06, 0.94, r);
          c = mix(c, mix(c * 0.86, vec3(0.0), stars) + vec3(0.95, 0.84, 0.72) * l * mix(0.45, 0.85, stars), on * moons_);
        }
        float k = 1.0 - dot(d, deimos);
        c += vec3(1.0, 0.92, 0.8) * (exp(-k * 260000.0) * 3.0 + exp(-k * 24000.0) * 0.16) * moons_ * (0.2 + 0.8 * stars);
      }
      if (earthLight > 0.01) {
        // Everybody they ever knew, as one small blue light with a smaller one beside it.
        float k = 1.0 - dot(d, earth);
        vec3 moon = normalize(earth + normalize(cross(vec3(0.0, 1.0, 0.0), earth)) * 0.012 + vec3(0.0, 0.006, 0.0));
        float m = 1.0 - dot(d, moon);
        float beat = 0.94 + 0.06 * sin(time * 1.7);
        c += (vec3(0.66, 0.88, 1.0) * exp(-k * 420000.0) * 7.0 + vec3(0.26, 0.55, 1.0) * (exp(-k * 40000.0) * 0.5 + exp(-k * 2600.0) * 0.08) * beat + vec3(0.9, 0.9, 0.86) * exp(-m * 1300000.0) * 0.9) * earthLight;
      }
      gl_FragColor = vec4(c, 1.0);
    }`,
};

const STARS = {
  vertexShader: `
    attribute vec3 tint; attribute float size; uniform float stars; uniform float dots; uniform float time; varying vec3 vTint;
    ${SHADE_WORDS}
    void main(){
      vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0);
      gl_Position = p.xyww;
      float low = smoothstep(0.02, 0.3, position.y);
      // Stars near the horizon twinkle more.
      float blink = 1.0 - (0.14 + 0.3 * (1.0 - low)) * (0.5 + 0.5 * sin(time * (1.3 + size) + position.x * 400.0));
      gl_PointSize = size * dots;
      float starry = max(stars, (1.0 - skyLeft(normalize(position))) * uShade[1].w);
      vTint = tint * starry * blink * low;
      if (starry < 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    }`,
  fragmentShader: `
    varying vec3 vTint;
    void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; float r = dot(q, q); float a = exp(-r * 4.5) - 0.011; if (a < 0.004) discard; gl_FragColor = vec4(vTint * a, 1.0); }`,
};

/** About two thousand stars: a few bright ones, many faint ones, and more of them along the Milky Way. */
function makeStars(roll: () => number): THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const n = 2300;
  const pos = new Float32Array(n * 3);
  const tint = new Float32Array(n * 3);
  const size = new Float32Array(n);
  const pole = new THREE.Vector3(0.62, 0.42, -0.66).normalize();
  const v = new THREE.Vector3();
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    do {
      const y = roll() * 1.02;
      const a = roll() * 6.2832;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      v.set(Math.cos(a) * r, y, Math.sin(a) * r).normalize();
    } while (i % 2 && Math.abs(v.dot(pole)) > 0.28 * roll());
    v.toArray(pos, i * 3);
    // Ten times fewer stars for every step brighter, like in the real sky.
    const bright = Math.min(1, 0.06 / (roll() + 0.025));
    size[i] = 1.7 + 5 * Math.sqrt(bright) * (i % 2 ? 0.5 : 1);
    const warm = roll();
    c.set(warm < 0.16 ? '#ffc08a' : warm < 0.34 ? '#ffe6c4' : warm < 0.72 ? '#f4f4ff' : '#a9c4ff').multiplyScalar(0.75 + bright * 3.2);
    c.toArray(tint, i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('tint', new THREE.BufferAttribute(tint, 3));
  g.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const p = new THREE.Points(g, new THREE.ShaderMaterial({ ...STARS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, uniforms: { uShade: { value: SHADE }, stars: { value: 0 }, dots: { value: 1 }, time: { value: 0 } } }));
  p.frustumCulled = false;
  p.renderOrder = -9;
  return p;
}

export interface SkyNow { stars: number; clouds: number; moons: number; earth: number; time: number; dots: number }
export class Sky {
  group = new THREE.Group();
  earthDir = new THREE.Vector3(-0.72, 0.2, 0.42).normalize();
  private dome: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;

  constructor(roll: () => number) {
    const off = { value: 0 };
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), new THREE.ShaderMaterial({
      ...SKY, side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { uAir: { value: AIR }, uShade: { value: SHADE }, map: { value: spots() }, earth: { value: this.earthDir }, earthLight: { ...off }, phobos: { value: new THREE.Vector3() }, deimos: { value: new THREE.Vector3(0.5, 0.62, 0.6).normalize() }, stars: { ...off }, clouds: { ...off }, moons: { ...off } },
    }));
    this.dome.frustumCulled = false;
    // Painted after everything solid, so that nothing is painted twice.
    this.dome.renderOrder = 50;
    this.points = makeStars(roll);
    this.group.add(this.dome, this.points);
  }

  set({ stars, clouds, moons, earth, time, dots }: SkyNow) {
    const u = this.dome.material.uniforms;
    u.stars.value = stars;
    u.clouds.value = clouds;
    u.moons.value = moons;
    u.earthLight.value = earth;
    // Phobos is so close that it overtakes the day: it rises in the west and crosses the sky while one looks on.
    const a = 2.5 - ((time * 0.006) % 2.2);
    u.phobos.value.set(-Math.cos(a) * 0.86, Math.sin(a) * 0.62 + 0.1, 0.34).normalize();
    const s = this.points.material.uniforms;
    s.stars.value = stars;
    s.dots.value = dots;
    s.time.value = time;
    this.points.visible = stars > 0.01 || SHADE[3] > 0;
  }
}
