// Things that a wish puts into the land: for as long as it is played, or for ever. Everything goes away again when a new town is set up.
import * as THREE from 'three';
import type { Play } from '../../play';
import type { Wall } from '../../rules/walk';
import type { Pool } from '../../scene/glow';
import { solid } from '../../scene/solid';

export interface Thing3D {
  model?: THREE.Object3D;
  /** how far from its middle one can bump into it. 0: one walks through */
  solid?: number;
  wall?: Wall;
  glow?: Pool[];
  move?: (dt: number, time: number) => void;
  /** whatever else has to be put back */
  undo?: () => void;
}
const here = new Set<() => void>();

/** Puts it there. What comes back takes it away again. */
export function leave(p: Play, t: Thing3D): () => void {
  const w = p.world;
  const stop = t.move && w.also(t.move);
  if (t.model) w.scene.add(t.model);
  const m = t.model;
  const wall = t.wall ?? (m && t.solid ? solid(m, t.solid) : null);
  if (wall) w.solids.add(wall);
  t.glow?.forEach(g => w.glow.add(g));
  const gone = () => {
    if (!here.delete(gone)) return;
    stop?.();
    if (m) w.scene.remove(m);
    if (wall) w.solids.delete(wall);
    t.glow?.forEach(g => w.glow.drop(g));
    t.undo?.();
  };
  here.add(gone);
  return gone;
}
/** For everything that ends at the next curtain, whatever happens. */
export function takeAway() { for (const f of [...here]) f(); }
