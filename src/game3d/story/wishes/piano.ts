// The piano from ship two: three keys are missing, and the others have drifted apart on the way.
import * as THREE from 'three';
import { COLOURS, glue, paint, put, type Model } from '../../scene/models';
import { makeCargo } from '../../scene/parcel';
import { box, can } from '../../scene/shapes';
import { DEAD } from './sounds';

export const KEYS = 13;
export interface Piano extends Model { keys: THREE.Object3D[] }
/** Its keys look to +z. "sledge": on two runners, with a hook for the rope. */
export function makePiano(sledge: boolean): Piano {
  const g = new THREE.Group() as unknown as Piano;
  const body = new THREE.Group();
  const cargo = makeCargo('piano');
  cargo.position.y = sledge ? 0.2 : 0;
  // On the sledge the keys look backwards, to whoever comes behind it.
  cargo.rotation.y = sledge ? Math.PI : 0;
  body.add(cargo);
  const wood = paint('#a5693f', { rough: 0.85 });
  if (sledge) {
    for (const x of [-1.3, 1.3]) put(body, box(0.3, 0.2, 3, 0.08), wood, { x, y: 0.12, z: 0 });
    put(body, new THREE.TorusGeometry(0.22, 0.06, 8, 20), paint(COLOURS.steel, { metal: 0.5, rough: 0.35 }), { y: 0.55, z: 1.5, ry: Math.PI / 2 });
    put(body, box(2.9, 0.14, 0.26, 0.05), wood, { y: 0.28, z: 1.36 });
  }
  g.add(body);
  const white = paint('#fffaf0', { rough: 0.3 });
  const bed = put(new THREE.Group(), box(2.66, 0.05, 0.6, 0.01), paint('#2a1a24', { rough: 0.9 }), { y: 1.56, z: 0.52 });
  cargo.add(bed);
  g.keys = Array.from({ length: KEYS }, (_, i) => {
    // Each one turns round its far end.
    const k = new THREE.Group();
    k.position.set(-1.2 + i * 0.2, 1.6, 0.24);
    if (DEAD.includes(i)) put(k, can(0.02, 0.02, 0.2, 6), wood, { z: 0.14, y: -0.01, rx: 1.5 });
    else put(k, box(0.186, 0.07, 0.58, 0.02), white, { z: 0.29 });
    cargo.add(k);
    return k;
  });
  glue(body, g.keys);
  g.userData.ring = new THREE.Vector3(0, 0.55, 1.74);
  g.traverse(o => { if (o instanceof THREE.Mesh) o.castShadow = true; });
  return g;
}
/** A small round stool. */
export function makeStool() {
  const g = new THREE.Group();
  put(g, can(0.42, 0.42, 0.14, 20), paint(COLOURS.orange, { rough: 0.8 }), { y: 0.55 });
  put(g, can(0.1, 0.1, 0.5, 10), paint('#33202c'), { y: 0.26 });
  put(g, can(0.34, 0.38, 0.07, 16), paint('#33202c'), { y: 0.04 });
  glue(g);
  return g;
}
