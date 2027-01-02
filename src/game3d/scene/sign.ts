// The gate between the landing ring and the town. Whoever comes home reads the name of the town on it, and whoever goes out reads something else.
import * as THREE from 'three';
import type { World } from '../world';
import { Heap } from './clay';
import { Props } from './props';
import { box, can, cone } from './shapes';

/** One walks through it on the way from the ring to the town. So high that the camera behind the pilot passes under it too. */
export const GATE = { x: -64.5, z: 11, turn: -Math.PI / 2 - 0.12, wide: 6.4, high: 5.5 };
const [CW, CH] = [1280, 300];

function board(): { mesh: THREE.Mesh; write: (text: string) => void } {
  const c = document.createElement('canvas');
  c.width = CW;
  c.height = CH;
  const x = c.getContext('2d')!;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 6.6 * (CH / CW)), new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#ffe2bd', emissiveIntensity: 0.16, roughness: 0.7 }));
  mesh.receiveShadow = true;
  let text = '';
  const draw = () => {
    for (let i = 0; i < 3; i++) {
      x.fillStyle = ['#f7e6cc', '#fbf0e2', '#f3dfc2'][i];
      x.fillRect(0, (i * CH) / 3, CW, CH / 3 - 3);
      x.fillStyle = '#c9a57c';
      x.fillRect(0, ((i + 1) * CH) / 3 - 3, CW, 3);
    }
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.font = "600 200px Fredoka, 'Nunito Sans', sans-serif";
    const size = Math.min(210, (200 * (CW - 130)) / Math.max(1, x.measureText(text).width));
    x.font = `600 ${size}px Fredoka, 'Nunito Sans', sans-serif`;
    // By hand: every letter sits a little differently, and the paint has run in some places.
    let at = CW / 2 - x.measureText(text).width / 2;
    x.textAlign = 'left';
    [...text].forEach((l, i) => {
      const w = x.measureText(l).width;
      const k = Math.sin(i * 12.9 + l.charCodeAt(0)) * 43758.5;
      const r = k - Math.floor(k);
      x.save();
      x.translate(at + w / 2, CH / 2 + 8 + (r - 0.5) * size * 0.07);
      x.rotate((r - 0.5) * 0.09);
      x.fillStyle = '#cf4520';
      x.fillText(l, -w / 2, 0);
      if (l !== ' ' && r > 0.72) { x.beginPath(); x.roundRect(-w * 0.1, size * 0.1, size * 0.045, size * (0.28 + r * 0.16), size * 0.03); x.fill(); }
      x.restore();
      at += w;
    });
    t.needsUpdate = true;
  };
  void document.fonts?.load('600 60px Fredoka').then(draw);
  return { mesh, write: s => { if (s !== text || !text) { text = s; draw(); } } };
}

/** Puts the gate up. It stays until the next time that everything is put away. */
export function putSign(w: World, name: string) {
  const props = new Props(w);
  const g = new THREE.Group();
  const h = new Heap();
  const { wide, high } = GATE;
  for (const s of [-1, 1]) {
    h.put(can(0.17, 0.23, high + 2.5, 10), '#9a6238', { x: (s * wide) / 2, y: (high + 2.5) / 2, of: 'wood', uv: [5, 2] });
    h.put(cone(0.75, 0.5, 14), '#b4552f', { x: (s * wide) / 2, y: 0.12, rough: 1 });
    h.put(box(0.16, 1.9, 0.16, 0.04), '#9a6238', { x: s * (wide / 2 - 0.55), y: high - 0.5, rz: s * 0.75 });
    h.put(can(0.04, 0.26, 0.24, 12), '#3a2b38', { x: s * 2.1, y: high + 1.9, z: 0.5 }).put(can(0.03, 0.03, 0.7, 5), '#3a2b38', { x: s * 2.1, y: high + 2, z: 0.25, rx: 1.3 });
    h.put(can(0.14, 0.2, 0.06, 12), '#ffcf8a', { x: s * 2.1, y: high + 1.78, z: 0.5, of: 'bulb', n: 0.1, glow: 2.4 });
    h.shine('#ffbe74', 3.2, { x: s * 2.1, y: high + 1.6, z: 0.6 });
  }
  h.put(box(7, 1.85, 0.16, 0.06), '#c98d57', { y: high + 0.8, of: 'wood', uv: [0.4, 2] });
  const wood = h.mesh();
  g.add(wood);
  const front = board();
  front.mesh.position.set(0, high + 0.8, 0.13);
  const back = board();
  back.mesh.position.set(0, high + 0.8, -0.13);
  back.mesh.rotation.y = Math.PI;
  back.write('MARS');
  front.write(name);
  g.add(front.mesh, back.mesh);
  props.add(g, GATE.x, w.land.at(GATE.x, GATE.z), GATE.z, GATE.turn);
  const state = (wood.geometry as THREE.InstancedBufferGeometry).attributes.aState as THREE.BufferAttribute;
  const glow = [front, back].map(b => b.mesh.material as THREE.MeshStandardMaterial);
  props.also(() => {
    // Its lamps are lit when all other lamps are.
    const on = w.stage.lamps > 0.5 ? 1 : 0;
    const now = state.getX(0);
    if (Math.abs(now - on) < 0.01) return;
    state.setX(0, now + (on - now) * 0.08);
    state.needsUpdate = true;
    glow.forEach(m => { m.emissiveIntensity = 0.02 + 0.55 * now; });
  });
  for (const s of [-1, 1]) {
    const wall = { x: GATE.x + (Math.cos(GATE.turn) * s * wide) / 2, z: GATE.z - (Math.sin(GATE.turn) * s * wide) / 2, r: 0.34, high: high + 2, bulk: () => -99 };
    w.solids.add(wall);
    props.back(() => { w.solids.delete(wall); });
  }
  return { write: (s: string) => front.write(s || ' '), remove: () => props.remove() };
}
