// Everybody who walks about: on a stage with their names, and a day in the life of a town.
import * as THREE from 'three';
import { Look } from '../modes/look';
import { Orbit } from '../modes/orbit';
import type { Play } from '../play';
import type { Stands } from '../rules/town';
import looks from '../data/looks.json';
import { POSES } from '../scene/poses';
import { Flock } from '../scene/hens';
import { Somebody } from '../scene/people';
import { clean, putTown } from '../story/title';
import { CREW, type World } from '../world';

const NEW = Object.keys(looks).filter(id => !CREW.includes(id) && id !== 'vane' && id !== 'pilot');

/** A name that hangs in the air. */
export function label(text: string, size = 0.5): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 56;
  const x = c.getContext('2d')!;
  x.font = '600 34px Nunito, sans-serif';
  x.textAlign = 'center';
  x.fillStyle = 'rgba(58,34,48,.82)';
  x.beginPath();
  x.roundRect(128 - x.measureText(text).width / 2 - 14, 4, x.measureText(text).width + 28, 48, 22);
  x.fill();
  x.fillStyle = '#fff6e8';
  x.fillText(text, 128, 40);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, fog: false, depthWrite: false }));
  s.scale.set(size * 4.57, size, 1);
  return s;
}
const sign = (w: World, text: string, x: number, z: number, up = 3.1, size = 0.42) => { const s = label(text, size); s.position.copy(w.ground(x, z, up)); w.scene.add(s); return s; };

function stage(p: Play, hour: number, far: number, pitch = 0.12, step?: (dt: number) => void) {
  p.title = false;
  clean(p);
  p.world.ship.visible = p.world.target.visible = false;
  p.world.hour(hour);
  p.light();
  return new Look(p, new Orbit(0, pitch, far, { x: 0, z: 0 }, 1.3), true, step);
}
/** Somebody stands at a place and stays there. */
function stands(w: World, id: string, x: number, z: number, what: Partial<Somebody> = {}) {
  const s = w.person(id);
  s.put(x, z, 0);
  s.free = false;
  Object.assign(s, what);
  return s;
}

export const tryouts = {
  /** All of them with their names: the crew with and without helmets, those who come later, and the children. */
  *people(p: Play) {
    const w = p.world;
    const mode = stage(p, 13, 20);
    const row = (ids: string[], z: number, helmet: boolean) => ids.forEach((id, i) => {
      const x = (i - (ids.length - 1) / 2) * 2.1;
      const who = helmet ? w.person(id) : new Somebody(id);
      if (!helmet) { w.people.set(`${id} bare`, who); w.scene.add(who.model); }
      who.put(x, z, 0);
      who.free = false;
      who.helmet = helmet;
      sign(w, id, x, z, 3.5);
    });
    row([...CREW, 'percival', 'biscuit', 'vane'], 0, true);
    row([...CREW, 'vane'], -7, false);
    row(NEW.slice(0, 12), -14, false);
    row(NEW.slice(12), -21, false);
    row(NEW.slice(0, 12), -28, true);
    yield* p.play(mode);
  },
  /** Does one know them at once, 25 m away, from the front, from the side and from behind? */
  *known(p: Play) {
    const w = p.world;
    const mode = stage(p, 14, 25, 0.42);
    for (let t = 0; t < 3; t++) ['rosa', 'uma', 'tom', 'percival', 'biscuit', 'ben', 'olga', 'jun'].forEach((id, i) => {
      const s = new Somebody(id);
      w.people.set(`${id} ${t}`, s);
      w.scene.add(s.model);
      s.put((i - 3.5) * 2.6, 5 - t * 5, t * 1.57);
      s.free = false;
    });
    yield* p.play(mode);
  },
  /** Walking, carrying and running, again and again from one side to the other. */
  *walks(p: Play) {
    const w = p.world;
    const mode = stage(p, 14, 16, 0.2);
    const all: [string, Partial<Somebody>][] = [['rosa', {}], ['uma', { hurry: true }], ['tom', { holds: 'box' }], ['nadia', {}], ['pip', { hurry: true }], ['lotte', {}], ['vane', { holds: 'suitcase' }], ['percival', {}], ['biscuit', {}], ['jun', { holds: 'orange' }]];
    all.forEach(([id, what], i) => {
      const s = stands(w, id, -14 - (i % 3) * 2, 3 - i * 2.2, what);
      const go = (x: number) => () => s.go(x, s.z, go(-x));
      go(14)();
    });
    yield* p.play(mode);
  },
  /** Every pose once. */
  *poses(p: Play) {
    const w = p.world;
    const mode = stage(p, 13, 24);
    const names = Object.keys(POSES);
    const robots: Record<string, string> = { hurt: 'biscuit', proud: 'biscuit', off: 'percival', wake: 'percival', plug: 'percival', lies: 'percival' };
    names.forEach((pose, i) => {
      const id = robots[pose] ?? ['uma', 'rosa', 'tom', 'noor', 'jun', 'ada', 'ben', 'olga'][i % 8];
      const s = new Somebody(id);
      w.people.set(`pose ${pose}`, s);
      w.scene.add(s.model);
      const [x, z] = [(i % 9) * 2.4 - 9.6, -Math.floor(i / 9) * 9];
      s.put(x, z, 0);
      s.free = false;
      s.helmet = i % 2 === 0;
      if (pose === 'sit' || pose === 'eat' || pose === 'tell') { s.sit(x, z, 0); s.do(pose); } else s.do(pose);
      sign(w, pose || 'stands', x, z, 3.5);
    });
    yield* p.play(mode);
  },
  /** Everything that one can hold. */
  *holds(p: Play) {
    const w = p.world;
    const mode = stage(p, 13, 20);
    (['lamp', 'bigLamp', 'orange', 'blue', 'broom', 'bowl', 'suitcase', 'box', 'violin', 'accordion', 'drum', 'trumpet', 'baby'] as const).forEach((h, i) => {
      const x = (i - 6) * 2.2;
      const s = stands(w, [...CREW, 'ilse', 'femi', 'bo', 'kai', 'amir'][i], x, 0, { holds: h, helmet: i % 2 === 0 });
      if (i >= 8 && i < 12) s.do('play');
      sign(w, h, x, 0, 3.6);
    });
    const v = stands(w, 'vane', -3, -5, { holds: 'suitcase' });
    sign(w, 'vane', v.x, v.z, 3.6);
    const q = stands(w, 'percival', 1, -5, {});
    q.do('sweep');
    const z = new Somebody('percival');
    w.people.set('percival sleeps', z);
    w.scene.add(z.model);
    z.put(-9, -5, 0.3);
    z.free = false;
    z.do('plug');
    z.cable = w.ground(-15, -7, 1.1);
    const s = stands(w, 'salma', 5, -5, { pregnant: 1, helmet: false });
    sign(w, 'salma', s.x, s.z, 3.6);
    yield* p.play(mode);
  },
  /** Thirty-six people on an ordinary day. */
  *crowdTown(p: Play) {
    const w = p.world;
    p.title = false;
    clean(p);
    putTown(p, CROWDED);
    w.landShip(-92, 34);
    w.target.visible = false;
    const ids = [...CREW, ...NEW, 'biscuit', 'percival'];
    ids.forEach((id, i) => {
      const a = i * 2.4;
      const s = w.person(id);
      s.put(Math.cos(a) * (5 + i * 0.9) + 6, Math.sin(a) * (5 + i * 0.9) + 6, a);
      s.free = true;
    });
    w.hour(15);
    p.light();
    yield* p.play(new Look(p, new Orbit(0.6, 0.5, 52, { x: 4, z: 8 }, 2), true));
  },
  /** The signs as one sees them from 150 m away. */
  *signs(p: Play) {
    const w = p.world;
    p.title = false;
    clean(p);
    putTown(p, CROWDED);
    w.target.visible = false;
    stands(w, 'rosa', 18, 30, { holds: 'orange' });
    stands(w, 'ben', -14, 28, { holds: 'blue' });
    stands(w, 'tom', 4, 30, { holds: 'bigLamp' });
    stands(w, 'uma', 8, 31, { holds: 'lamp' });
    w.hour(13);
    p.light();
    yield* p.play(new Look(p, new Orbit(0, 0.1, 150, { x: 0, z: 20 }, 3), true));
  },
  /** Hens in a yard, and a child who cannot leave them alone. */
  *hens(p: Play) {
    const w = p.world;
    let run = 0;
    const mode = stage(p, 15, 13, 0.3, dt => {
      const t = w.time % 14;
      if (!kid.walking && t > 4 && run++ % 2 === 0) { const h = flock.hens[run % 12]; kid.hurry = true; kid.go(h.x, h.z, () => kid.do('laugh', 2)); }
      old.do(t > 5 ? 'laugh' : 'wave');
      flock.move(dt, w.time, [{ x: kid.x, z: kid.z, speed: kid.pace }]);
    });
    const flock = new Flock({ x: 0, z: 0, r: 8, at: (x, z) => w.land.at(x, z) }, 12);
    w.scene.add(flock.group);
    const kid = stands(w, 'pip', 6, 5);
    const old = stands(w, 'nadia', -6.5, 3);
    old.face(0, 0);
    yield* p.play(mode);
  },
  /** Supper: a round table, soup, and everybody talks. */
  *supper(p: Play) {
    const w = p.world;
    const mode = stage(p, 15, 12, 0.35);
    const wood = new THREE.MeshStandardMaterial({ color: '#c98d5f', roughness: 0.6 });
    const table = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.16, 40), wood);
    table.position.copy(w.ground(0, 0, 1.05));
    table.castShadow = table.receiveShadow = true;
    w.scene.add(table);
    [...CREW, 'pip', 'lotte'].forEach((id, i, all) => {
      const a = (i / all.length) * Math.PI * 2;
      const s = w.person(id);
      const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.36, 0.6, 20), wood);
      stool.position.copy(w.ground(Math.sin(a) * 2.95, Math.cos(a) * 2.95, 0.3));
      stool.castShadow = true;
      w.scene.add(stool);
      s.helmet = false;
      s.sit(Math.sin(a) * 2.95, Math.cos(a) * 2.95, a + Math.PI, 0.6);
      if (i % 3 === 0) s.do('eat');
    });
    yield* p.play(mode);
  },
};
/** About twenty buildings, as on a good day in the middle of the chapter. */
const CROWDED: Stands[] = ([
  ['iceWorks', -2, -1], ['iceWorks', -3, -1], ['greenhouse', -1, -1], ['greenhouse', -1, 0], ['home', 0, 0], ['home', -1, 1], ['home', 1, 0], ['home', 0, 2], ['home', 1, 2],
  ['solarField', 2, -2], ['solarField', 3, -2], ['solarField', 2, -3], ['radioMast', 1, -2], ['greenhouse', 2, 1], ['home', 3, 1], ['home', 2, 2], ['home', -2, 2], ['greenhouse', -2, 1], ['home', 0, -1], ['home', -1, 3],
] as [string, number, number][]).map(([id, i, j], n) => ({ id, i, j, n }));
