// What stands at the end of the canyon: Percival's wreck, and a crack in the ground that breathes.
import * as THREE from 'three';
import { END } from '../rules/land';
import { V, type World } from '../world';
import { makeCrystal, makePillar, makeWreck } from './models';

export const WRECK = { x: END.x + 9, z: END.z - 7 };
export const CRACK = { x: END.x + 1, z: END.z + 7 };

/** Builds it, and returns the wreck, because somebody will want to take it away one day. */
export function makeCanyonEnd(w: World) {
  const wreck = makeWreck();
  wreck.position.copy(w.ground(WRECK.x, WRECK.z));
  wreck.rotation.y = -0.6;
  const vent = new THREE.PointLight('#ff9a4a', 0, 40, 1.5);
  vent.position.copy(w.ground(CRACK.x, CRACK.z, 1.4));
  // A crack that follows the ground, wide in the middle and thin at the ends.
  const edge: THREE.Vector3[] = [];
  for (let i = 0; i < 14; i++) {
    const k = i / 13 - 0.5;
    const wide = (0.25 - k * k) * 3.4 + 0.05;
    const [cx, cz] = [CRACK.x + k * 9, CRACK.z + Math.sin(i * 1.9) * 0.55 + k * 3];
    for (const side of [-1, 1]) edge.push(w.ground(cx, cz + side * wide, 0.09));
  }
  const split = new THREE.BufferGeometry().setFromPoints(edge);
  split.setIndex(Array.from({ length: 13 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3]).flat());
  const crack = new THREE.Mesh(split, new THREE.MeshBasicMaterial({ color: '#1c0907', side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  w.scene.add(wreck, vent, crack);
  // Eleven seconds here, eleven minutes in the story.
  w.also((dt, time) => {
    const breath = w.breathes ? Math.max(0, Math.sin((time / 11) * 6.283)) : 0;
    const eye = w.stage.camera.position;
    const near = Math.hypot(eye.x - END.x, eye.z - END.z) < 160;
    vent.intensity = near && w.breathes ? 8 + breath * 42 : 0;
    if (near && breath > 0.1 && Math.random() < breath * dt * 16) w.dust.puff({ at: vent.position.clone().setY(vent.position.y - 1), speed: V(0.4, 3.4 * breath, 0.2), spread: 1, size: 1.3, grows: 2.2, life: 3, color: '#ffe3cc', a: 0.3, drag: 0.35 });
  });
  return wreck;
}

/** A pillar of light that shows the way, until it is taken away. */
export function makeBeacon(w: World, x: number, z: number, color: string, r?: number, high?: number) {
  const g = makePillar(color, r, high);
  g.position.x = x;
  g.position.z = z;
  g.position.y += w.land.at(x, z);
  w.scene.add(g);
  const stop = w.also((_, time) => { (g.material as THREE.ShaderMaterial).uniforms.time.value = time; });
  return () => { stop(); w.scene.remove(g); g.geometry.dispose(); };
}

/** Blue crystals that one picks up by driving over them. */
export function makeCrystals(w: World, places: { x: number; z: number }[], taken: (n: number) => void) {
  const all = places.map(p => ({ ...p, g: makeCrystal(), here: true }));
  all.forEach(s => w.scene.add(s.g));
  const stop = w.also((_, time) => all.forEach(s => {
    s.g.position.set(s.x, w.land.at(s.x, s.z) + 0.25 + Math.sin(time * 2 + s.x) * 0.2, s.z);
    s.g.rotation.y = time * 0.8;
  }));
  return {
    all,
    near(x: number, z: number) {
      for (const s of all) if (s.here && Math.hypot(s.x - x, s.z - z) < 4.4) {
        s.here = s.g.visible = false;
        w.dust.puff({ at: w.ground(s.x, s.z, 1.5), n: 26, spread: 6, size: 0.8, grows: 0.3, life: 1, color: '#8fe3ff', a: 0.95, drag: 1.5 });
        taken(all.filter(a => !a.here).length);
      }
    },
    remove() { stop(); all.forEach(s => w.scene.remove(s.g)); },
  };
}
