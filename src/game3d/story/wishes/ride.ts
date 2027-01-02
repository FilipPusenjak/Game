// What nearly every blue wish needs: getting there, and getting home again.
import * as THREE from 'three';
import type { Line, Scene } from '../../flow';
import { puffTexture } from '../../scene/dust';
import type { Play } from '../../play';
import { fulfil } from '../../rules/game';
import { backHome } from '../home';
import { getOut, roam, type Roam } from '../roam';
import { words } from '../words';
import { leave } from './left';

/** Goes there, on foot or in the rover. False: somebody would rather do something else. */
export function* ride(p: Play, o: Omit<Roam, 'alone'>): Scene<boolean> {
  const how = yield* roam(p, { alone: true, leave: 'Not now', ...o });
  p.leave = null;
  if (how === 'left') return false;
  p.world.r = { ...p.world.r, speed: 0, slide: 0 };
  if (!p.world.pilot.visible) getOut(p);
  return true;
}
/** Behind a curtain it is the same hour as before, and one stands near the pot again. "change" happens in the dark. "did" is the wish that is fulfilled now, so that what stays of it is already there when the curtain opens. */
export function* home(p: Play, hour: number, change: () => void = () => {}, did = ''): Scene {
  yield* p.dark();
  change();
  if (did) p.game = fulfil(p.game!, did);
  p.world.passengers.biscuit.visible = true;
  yield* backHome(p, hour);
}
/** A short call in the middle of something, once. */
export function say(p: Play, id: string, key: string, seconds = 4.5) {
  const line = (words.wishes[id].during as Record<string, Line> | undefined)?.[key];
  if (line) p.talk.once(`${id} ${key}`, line, seconds);
}
export const goalOf = (id: string, key: string) => words.wishes[id].goals[key];

/** A small light that one sees from far away when it gets dark. */
export function star(p: Play, x: number, y: number, z: number, color = '#ffc987', size = 5): () => void {
  const m = new THREE.SpriteMaterial({ map: puffTexture(), color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const s = new THREE.Sprite(m);
  s.position.set(x, y, z);
  s.scale.setScalar(size);
  return leave(p, { model: s, move: (_, time) => { m.opacity = p.stage.lamps * (0.85 + Math.sin(time * 2.3) * 0.06); } });
}
