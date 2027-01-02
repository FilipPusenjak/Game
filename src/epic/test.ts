// The look test: a few still pictures of the new Mars. "window.take(name)" builds one of them.
import * as THREE from 'three';
import { Air, U } from './air';
import { Lens } from './lens';
import { Relief } from './relief';
import { Stones, Terrain } from './terrain';
import { SHOTS, scout } from './shots';

export interface Set { scene: THREE.Scene; camera: THREE.PerspectiveCamera; lens: Lens; air: Air; relief: Relief; terrain: Terrain; stones: Stones; renderer: THREE.WebGLRenderer; y: (x: number, z: number) => number }

const canvas = document.createElement('canvas');
document.body.style.cssText = 'margin:0;background:#000;overflow:hidden';
canvas.style.cssText = 'width:100vw;height:100vh;display:block';
document.body.append(canvas);

async function begin() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, depth: false, preserveDrawingBuffer: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NoToneMapping;
  const sharp = window.devicePixelRatio;
  renderer.setPixelRatio(sharp);
  renderer.setSize(innerWidth, innerHeight, false);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#fff', 1, 2);
  const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.25, 90000);
  let relief: Relief;
  const ready = await fetch('/relief.bin').then(r => r.ok && r.headers.get('content-type') !== 'text/html' ? r.arrayBuffer() : null).catch(() => null);
  if (ready && ready.byteLength === 1024 * 1024 * 8) relief = Relief.from(new Float32Array(ready, 0, 1024 * 1024), new Float32Array(ready, 1024 * 1024 * 4));
  else relief = new Relief();
  const air = new Air(relief, scene, renderer);
  const lens = new Lens(renderer);
  lens.size(canvas.width, canvas.height);
  const terrain = new Terrain(relief);
  const stones = new Stones(relief);
  scene.add(terrain.group, stones.group);
  const set: Set = { scene, camera, lens, air, relief, terrain, stones, renderer, y: (x, z) => relief.height(x, z, 0.1) };
  (window as never as { take: unknown }).take = async (name: string) => {
    const t = performance.now();
    U.uHigh.value = 0; lens.open = 0; lens.glow = 0.05; lens.light = 1; camera.near = 0.25;
    if (name.startsWith('at')) { const [, x, z, turn, light, back, up, fov] = name.split('_'); scout(set, +x, +z, +turn, light ?? 'late', +(back ?? 7), +(up ?? 2.4), +(fov ?? 50)); } else await SHOTS[name](set);
    lens.light = air.light.light * (lens.light || 1);
    const t2 = performance.now();
    lens.draw(scene, camera, 1);
    renderer.getContext().finish();
    return `built ${Math.round(t2 - t)} ms, drawn ${Math.round(performance.now() - t2)} ms, ${renderer.info.render.triangles} triangles`;
  };
}
void begin();
