// The great-aunt: an old robot on a low hill, asleep for forty years under the dust on her panels.
import * as THREE from 'three';
import type { Line, Scene } from '../../flow';
import { Film } from '../../modes/mode';
import { Wiping, type Dusty } from '../../modes/wiping';
import { ding, tune } from '../../music';
import type { Play } from '../../play';
import { PLACES } from '../../rules/land';
import { luck, smooth } from '../../rules/noise';
import { crackle as broken } from '../../rules/crackle';
import { newPanel } from '../../rules/wipe';
import { paint } from '../../scene/models';
import { V } from '../../world';
import { roam } from '../roam';
import { lines, words } from '../words';
import type { Wish } from './index';
import { leave } from './left';
import { goalOf, home, ride, say, star } from './ride';
import { bootsUp, crackle, wakes } from './sounds';

const AT = PLACES.aunt;
interface Parts { dusts: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[]; cells: THREE.MeshStandardMaterial; head: THREE.Group; body: THREE.Group }
type Aunt = { dusty(x: number): void; awake(x: number): void; look(x: number | null): void; parts: Parts };
const her = (p: Play) => p.world.places.aunt.userData as unknown as Aunt;
const mine = words.wishes.aunt as unknown as { voice: Line[]; question: Line[]; hello: string };
const letters = words.aunt as { awake: Record<string, Line> };

/** A place beside her, as she sees it: x to her left, z in front of her. */
const near = (p: Play, x: number, y: number, z: number) => p.world.places.aunt.localToWorld(V(x, y, z));
function stand(p: Play) { return leave(p, { model: undefined, wall: { x: AT.x, z: AT.z, r: 1.9, high: 1.5 } }); }

function* wake(p: Play): Scene<boolean> {
  const w = p.world;
  const a = her(p);
  const hour = w.stage.hour;
  const solid = stand(p);
  // Her voice comes in pieces, and the nearer one is, the fewer of them are missing.
  let wait = 2;
  let n = 0;
  const roll = luck(41);
  const went = yield* ride(p, {
    goal: goalOf('aunt', 'go'), to: { x: AT.x, z: AT.z, r: 15, name: 'the voice' },
    more: (at, dt) => {
      if ((wait -= dt) > 0 || p.talk.busy || p.talk.line) return;
      const clear = 1 - smooth(70, 360, Math.hypot(at.x - AT.x, at.z - AT.z));
      const [who, text] = mine.voice[n++ % mine.voice.length];
      crackle(1 - clear);
      p.talk.call([who, broken(text, clear, roll)], 3.6);
      wait = 7.5;
    },
  });
  if (!went) { solid(); yield* home(p, hour); return false; }

  // Biscuit climbs down, too, and is in no hurry.
  w.passengers.biscuit.visible = false;
  const b = w.person('biscuit');
  const [from, to] = [near(p, 5.4, 0, 4.6), near(p, 2.3, 0, 1.7)];
  b.free = false;
  b.put(from.x, from.z, 0);
  b.speed = 1.5;
  b.go(to.x, to.z, () => b.face(AT.x, AT.z));
  say(p, 'aunt', 'near');
  yield* roam(p, { goal: goalOf('aunt', 'wipe'), alone: true, deeds: () => [{ id: 'dust', x: AT.x, z: AT.z, r: 4.6, high: 5.6, lamp: 'orange', says: words.labels.dust, last: true, go: function* () { /* the next scene */ } }] });

  // First her panels. The rover waits where it stands in nobody's way.
  const town = V(-AT.x, 0, -AT.z).normalize();
  const side = V(-town.z, 0, town.x);
  const aside = V(AT.x, 0, AT.z).addScaledVector(side, 15).addScaledVector(town, -3);
  w.r = { ...w.r, x: aside.x, z: aside.z, y: w.land.at(aside.x, aside.z), speed: 0, slide: 0, turn: Math.atan2(town.x, town.z) };
  w.pilot.visible = false;
  w.hour(Math.max(17.1, Math.min(17.6, hour)), 20);
  const { dusts, cells, body, head } = a.parts;
  const size = [[1.5, 1.9], [1.1, 1.5], [1.1, 1.5], [1.3, 0.9]];
  const on = dusts.map((mesh, i): Dusty => {
    const frame = new THREE.Group();
    frame.position.copy(mesh.position);
    frame.rotation.copy(mesh.rotation);
    body.add(frame);
    return { frame, mesh, panel: newPanel(size[i][0], size[i][1]), high: -0.03 };
  });
  let beeps = 0.2;
  say(p, 'aunt', 'wipe', 4);
  yield* p.play(new Wiping(p, {
    on, goal: goalOf('aunt', 'wipe'), enough: 0.9,
    shoot: (shot, _t, hand) => {
      shot.eye = near(p, 0.15, 4.15, -3.9);
      shot.aim = near(p, 0, 1.35, -0.35).lerp(hand, 0.08);
      shot.wide = 44; shot.model = 0.35; shot.shadows = 14; shot.speed = 2.6;
    },
    more: clean => {
      cells.emissive.set('#2f7bd0');
      cells.emissiveIntensity = clean * 0.22 * (0.8 + 0.2 * Math.sin(w.time * 6));
      if (clean > beeps) { wakes(clean); beeps += 0.11; }
    },
  }));

  // She shakes off the rest like a wet dog.
  a.dusty(0);
  on.forEach(d => d.frame.removeFromParent());
  bootsUp();
  let t = 0;
  const shakes = leave(p, {
    move: dt => { t += dt; const k = Math.max(0, 1 - t / 1.1); body.rotation.z = Math.sin(t * 38) * 0.06 * k; body.position.y = Math.abs(Math.sin(t * 19)) * 0.05 * k; },
    undo: () => { body.rotation.z = body.position.y = 0; },
  });
  for (let i = 0; i < 26; i++) { const q = near(p, (Math.random() - 0.5) * 3.6, 1.6, (Math.random() - 0.5) * 2.6 - 0.4); w.dust.puff({ at: q, speed: V((Math.random() - 0.5) * 3, 1.2, (Math.random() - 0.5) * 3), spread: 1, size: 0.5, grows: 2, life: 1.6, a: 0.7, color: '#d98a5f', drag: 1.5 }); }
  const caps = [[-0.21, 0.155], [0.2, 0.13]].map(([x, r]): Dusty => {
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(r, 26), paint('#c98257', { rough: 1 }));
    mesh.position.set(x, 0.06, 0.25);
    const frame = new THREE.Group();
    frame.position.copy(mesh.position);
    frame.rotation.x = Math.PI / 2;
    head.add(mesh, frame);
    return { frame, mesh, panel: newPanel(r * 2, r * 2), high: 0, round: true };
  });
  const lids = leave(p, { undo: () => caps.forEach(c => { c.frame.removeFromParent(); c.mesh.removeFromParent(); }) });
  a.awake(1);
  a.look(Math.PI);
  const face = (k: number) => (shot: import('../../modes/mode').Shot) => {
    shot.eye = near(p, -0.12 - k * 0.5, 2.72 + k * 0.15, -0.72 - k * 0.15);
    shot.aim = near(p, 0.1, 2.6, 0.7);
    shot.wide = 36 + k * 12; shot.model = 0.2; shot.shadows = 12; shot.speed = 2.4;
  };
  p.enter(new Film(p, face(1)));
  yield 2.3;
  shakes();
  // Then her eyes, face to face.
  say(p, 'aunt', 'eyes');
  yield* p.play(new Wiping(p, { on: caps, goal: goalOf('aunt', 'eyes'), enough: 0.82, r: 0.09, shoot: face(0) }));
  lids();
  ding('wakes');

  // She has one question.
  tune('quiet');
  const at = V(AT.x, w.land.at(AT.x, AT.z), AT.z);
  const pilot = at.clone().addScaledVector(side, -2.9).addScaledVector(town, -0.7);
  w.hour(18.5, 9);
  w.standUp(pilot.x, pilot.z, Math.atan2(at.x - pilot.x, at.z - pilot.z));
  const b2 = at.clone().addScaledVector(side, 2.7).addScaledVector(town, -0.9);
  b.put(b2.x, b2.z, 0);
  b.face(at.x + town.x * 2.4, at.z + town.z * 2.4);
  a.look(Math.atan2(to.x - AT.x, to.z - AT.z) + 2.6);
  p.enter(new Film(p, shot => {
    shot.eye = at.clone().addScaledVector(town, 6.4).addScaledVector(side, 2.2).add(V(0, 2.5, 0));
    shot.aim = at.clone().addScaledVector(side, 0.35).add(V(0, 1.75, 0));
    shot.wide = 40; shot.model = 0.4; shot.shadows = 20; shot.speed = 2;
  }));
  p.cutTo();
  yield 0.9;
  yield* p.say(lines(p, mine.question));
  // Biscuit says nothing. It only turns round.
  yield 1.3;
  const look = { x: 0, y: 12, z: 0 };
  b.sees = look;
  b.face(0, 0);
  yield 1.2;
  w.pilot.watch = look;
  w.me = { ...w.me, turn: Math.atan2(-pilot.x, -pilot.z) };
  w.hour(19, 7);
  a.look(Math.atan2(-AT.x, -AT.z) + 2.6);
  const back = at.clone().addScaledVector(town, -17).addScaledVector(side, 1.6);
  back.y = Math.max(at.y + 5.2, w.land.at(back.x, back.z) + 2);
  // The light of the town stands where one looks through the arch, and not behind one of its legs.
  const { arch } = PLACES;
  const hole = V(arch.x, w.land.at(arch.x, arch.z) + 4.5, arch.z);
  const glow = back.clone().lerp(hole, 2.9);
  const lamp = star(p, glow.x, glow.y, glow.z, '#ffb060', 80);
  p.enter(new Film(p, (shot, s) => {
    // Through the stone arch in front of her one sees the windows of the town.
    shot.eye = back;
    shot.aim = glow.clone().lerp(at, 0.35);
    shot.wide = 32 - 13 * smooth(0, 11, s); shot.model = 0.2; shot.shadows = 30; shot.speed = 2;
  }));
  p.cutTo();
  yield 3.4;
  yield* p.say(lines(p, words.wishes.aunt.end));
  yield 1.2;
  yield* home(p, hour, () => {
    solid();
    lamp();
    b.sees = null;
    b.speed = 3.4;
    w.pilot.watch = null;
  }, 'aunt');
  return true;
}

/** From now on she is awake, and at night one sees her light from the town. */
function showAunt(p: Play) {
  const a = her(p);
  a.dusty(0);
  a.awake(1);
  a.look(null);
  a.parts.cells.emissive.set('#2f7bd0');
  a.parts.cells.emissiveIntensity = 0.16;
  stand(p);
  const q = near(p, 0.1, 3.1, 0.7);
  star(p, q.x, q.y, q.z, '#ffd28a', 7);
}
/** What she says today. She counts the days, and is glad that there is one. */
const letter = (day: number): Line | null => {
  const k = Object.keys(letters.awake).map(Number).filter(d => d <= day).pop();
  return k === undefined ? null : letters.awake[k];
};
/** In the evenings she writes: a line for the table, on the days on which she has something to tell. */
export const auntWrites = (p: Play): Line[] => {
  const line = p.game?.wishes.includes('aunt') ? letters.awake[p.game.day] : undefined;
  return line ? [line] : [];
};
function* visit(p: Play): Scene<boolean> {
  her(p).look(null);
  const line = letter(p.game!.day);
  if (line) yield* p.say([line]);
  return false;
}

export const wish: Wish = {
  go: p => (p.game!.wishes.includes('aunt') ? visit(p) : wake(p)),
  at: p => (p.game!.wishes.includes('aunt') ? { x: AT.x, z: AT.z, r: 4.6, says: mine.hello } : null),
  again: true,
  always(p) {
    const a = her(p);
    a.dusty(1);
    a.awake(0);
    a.look(null);
    a.parts.cells.emissiveIntensity = 0;
  },
  stays: showAunt,
};
