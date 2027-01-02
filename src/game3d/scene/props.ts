// What one moment of the story puts into the world for a while. However the moment ends, also in the middle, it can be taken away again.
import * as THREE from 'three';
import type { World } from '../world';

const all = new WeakMap<World, Set<Props>>();

export class Props {
  group = new THREE.Group();
  private undo: (() => void)[] = [];
  constructor(private w: World) {
    w.scene.add(this.group);
    if (!all.has(w)) all.set(w, new Set());
    all.get(w)!.add(this);
  }
  add<T extends THREE.Object3D>(o: T, x = 0, y = 0, z = 0, turn = 0): T {
    o.position.set(x, y, z);
    o.rotation.y = turn;
    this.group.add(o);
    return o;
  }
  /** Called in every moment, for as long as this is here. */
  also(f: (dt: number, time: number) => void) { const stop = this.w.also(f); this.undo.push(stop); return stop; }
  /** What has to be put back in the end. */
  back(f: () => void) { this.undo.push(f); }
  remove() {
    this.undo.forEach(f => f());
    this.undo = [];
    this.group.removeFromParent();
    all.get(this.w)?.delete(this);
  }
}
/** Nothing of any moment is left. */
export function removeProps(w: World) { for (const p of [...(all.get(w) ?? [])]) p.remove(); }
