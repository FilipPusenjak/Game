// What Jun has built beside the radio mast: two crates, an old screen, and a broom handle in a flower pot.
import * as THREE from 'three';
import { COLOURS, glue, paint, put } from './models';
import { ball, box, can } from './shapes';

export class SimDesk {
  group = new THREE.Group();
  private x: CanvasRenderingContext2D;
  private t: THREE.CanvasTexture;
  private light = new THREE.PointLight('#7dfff0', 7, 7, 1.6);
  private drawn = -1;
  constructor() {
    const c = document.createElement('canvas');
    c.width = 192;
    c.height = 144;
    this.x = c.getContext('2d')!;
    this.t = new THREE.CanvasTexture(c);
    this.t.colorSpace = THREE.SRGBColorSpace;
    const g = this.group;
    const wood = paint('#c98d57', { rough: 0.75 });
    const still = new THREE.Group();
    put(still, box(2.75, 0.16, 1.15, 0.06), wood, { y: 0.98 });
    for (const x of [-0.8, 0.8]) put(still, box(0.75, 0.9, 0.9, 0.06), paint(x < 0 ? COLOURS.orange : COLOURS.teal), { x, y: 0.47 });
    // The screen looks at whoever stands in front of it, which is +z.
    put(still, box(1.95, 1.55, 0.9, 0.18), paint(COLOURS.cream, { rough: 0.5 }), { x: -0.2, y: 1.89, z: -0.12, rx: -0.06 });
    put(still, box(0.5, 0.18, 0.5, 0.06), paint(COLOURS.dark), { x: -0.2, y: 1.12 });
    for (const [x, c2] of [[0.34, COLOURS.orange], [0.5, COLOURS.amber]] as [number, string][]) put(still, ball(0.045, 8), paint(c2, { glow: 1.4 }), { x, y: 1.22, z: 0.33 });
    for (const x of [-0.55, 0.15]) put(still, can(0.02, 0.02, 0.9, 5), paint(COLOURS.dark), { x, y: 3.0, z: -0.2, rz: x < -0.2 ? 0.45 : -0.45 });
    // The stick. The pot has lost its plant to science.
    put(still, can(0.24, 0.17, 0.32, 14), paint('#b4532f', { rough: 0.9 }), { x: 1, y: 1.22, z: 0.22 });
    put(still, can(0.035, 0.035, 0.95, 7), wood, { x: 1, y: 1.75, z: 0.26, rx: 0.12 });
    put(still, ball(0.1, 12), paint(COLOURS.orange, { rough: 0.35 }), { x: 1, y: 2.24, z: 0.32 });
    // A cup that will stand here tomorrow as well, and a stool.
    put(still, can(0.1, 0.085, 0.18, 12), paint('#fff6e6'), { x: -1.1, y: 1.15, z: 0.3 });
    put(still, box(0.8, 0.5, 0.8, 0.08), wood, { x: -1.15, y: 0.25, z: 1.35, ry: 0.2 });
    glue(still);
    const glass = put(new THREE.Group(), new THREE.PlaneGeometry(1.62, 1.21), new THREE.MeshBasicMaterial({ map: this.t, toneMapped: false }), { x: -0.2, y: 1.91, z: 0.345, rx: -0.06 });
    glass.castShadow = false;
    this.light.position.set(-0.2, 1.9, 1.1);
    g.add(still, glass, this.light);
  }
  /** On the screen a very small ship lands again and again. It is good at it. */
  move(time: number) {
    const n = Math.floor(time * 12);
    if (n === this.drawn) return;
    this.drawn = n;
    const { x } = this;
    x.fillStyle = '#06282b';
    x.fillRect(0, 0, 192, 144);
    x.strokeStyle = x.fillStyle = '#7dfff0';
    x.lineWidth = 3;
    x.beginPath();
    for (let i = 0; i <= 12; i++) x[i ? 'lineTo' : 'moveTo'](i * 16, 122 + Math.sin(i * 1.9) * (Math.abs(i - 6) < 2 ? 0 : 6));
    x.stroke();
    x.strokeRect(78, 118, 36, 5);
    const k = (time % 6) / 6;
    const down = Math.min(1, k * 1.35);
    const [sx, sy] = [96 + Math.sin(down * 5) * 34 * (1 - down), 16 + (1 - (1 - down) * (1 - down)) * 88];
    x.beginPath();
    x.moveTo(sx, sy - 14);
    x.lineTo(sx + 9, sy + 10);
    x.lineTo(sx - 9, sy + 10);
    x.closePath();
    x.stroke();
    if (down < 1 && n % 2) { x.beginPath(); x.moveTo(sx - 4, sy + 13); x.lineTo(sx, sy + 24); x.lineTo(sx + 4, sy + 13); x.stroke(); }
    x.globalAlpha = 0.12;
    for (let y = (n * 3) % 8; y < 144; y += 8) x.fillRect(0, y, 192, 2);
    x.globalAlpha = 1;
    this.t.needsUpdate = true;
  }
  remove() { this.group.removeFromParent(); this.t.dispose(); }
}
