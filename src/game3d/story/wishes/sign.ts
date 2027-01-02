// A wooden board that somebody has painted with too much paint and a good intention.
import * as THREE from 'three';
import type { Play } from '../../play';
import { COLOURS, glue, paint, put } from '../../scene/models';
import { box, can } from '../../scene/shapes';
import { leave } from './left';

const boards = new Map<string, THREE.Group>();
export function makeSign(text: string): THREE.Group {
  const old = boards.get(text);
  if (old) return old;
  const c = document.createElement('canvas');
  [c.width, c.height] = [512, 288];
  const x = c.getContext('2d')!;
  x.fillStyle = '#f7ead6';
  x.fillRect(0, 0, 512, 288);
  x.strokeStyle = '#e4572e';
  x.lineWidth = 12;
  x.strokeRect(14, 14, 484, 260);
  x.fillStyle = '#3a2b38';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  // As big as it can be: try it in one line, in two, in three.
  let best = { size: 0, lines: [text] };
  const all = text.split(' ');
  for (let n = 1; n <= 5; n++) {
    const lines: string[] = [];
    let l = '';
    for (const w of all) { if (l && (l + w).length > text.length / n + 2 && lines.length < n - 1) { lines.push(l); l = w; } else l = l ? `${l} ${w}` : w; }
    lines.push(l);
    x.font = "700 100px Fredoka, 'Nunito Sans', sans-serif";
    const size = Math.min(92, (440 / Math.max(...lines.map(s => x.measureText(s).width))) * 100, 232 / lines.length / 1.1);
    if (size > best.size) best = { size, lines };
  }
  x.font = `700 ${best.size}px Fredoka, 'Nunito Sans', sans-serif`;
  best.lines.forEach((s, i) => x.fillText(s, 256, 148 + (i - (best.lines.length - 1) / 2) * best.size * 1.08));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  const g = new THREE.Group();
  const wood = paint('#a5693f', { rough: 0.85 });
  for (const s of [-0.62, 0.62]) put(g, can(0.05, 0.06, 1.7, 8), wood, { x: s, y: 0.72 });
  const board = new THREE.Group();
  board.position.y = 1.25;
  board.rotation.z = 0.035;
  put(board, box(1.84, 1.06, 0.09, 0.05), wood, {});
  for (const s of [-0.62, 0.62]) put(board, can(0.04, 0.04, 0.05, 8), paint(COLOURS.dark), { x: s, y: 0.47, z: 0.06, rx: Math.PI / 2 });
  g.add(board);
  glue(g);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.72, 0.96), new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 }));
  face.position.set(0, 1.25, 0.052);
  face.rotation.z = 0.035;
  g.add(face);
  boards.set(text, g);
  return g;
}
/** Puts a sign there. It looks at where "turn" points. */
export function sign(p: Play, text: string, x: number, z: number, turn: number) {
  const g = makeSign(text);
  g.position.set(x, p.world.land.at(x, z), z);
  g.rotation.y = turn;
  return leave(p, { model: g, wall: { x, z, r: 0.95, high: 1.8, top: (a, b) => (Math.hypot(a - x, b - z) < 0.5 ? 1.7 : 0) } });
}
