// The page of the first fleet: it opens the land, shows the first page, and moves everything from one mission to the next.
import { LIGHTS } from './air';
import { Game, type Mission } from './game';
import { menu, type Goes } from './menu';
import { Fall, type Phase } from './missions/fall';
import { FirstNight } from './missions/night';
import { Dark } from './missions/dark';
import { Water } from './missions/water';
import { mix } from './noise';
import { startOf as darkOf, type Part as Dim } from './rules/dark';
import type { Power } from './rules/power';
import { startOf, type Part } from './rules/water';
import { Ship } from './ship';
import * as THREE from 'three';

const canvas = document.createElement('canvas');
canvas.style.cssText = 'width:100vw;height:100vh;display:block;position:fixed;inset:0;outline:none';
canvas.tabIndex = 0;
document.body.append(canvas);
const wait = document.createElement('div');
wait.className = 'wait';
document.body.append(wait);
const testing = location.hash.includes('test');

/** Behind the first page: both ships, and the planet. */
class Waiting implements Mission {
  private group = new THREE.Group();
  private t = 0;
  constructor(private g: Game) {
    const e = g.engine;
    e.land = false;
    g.space.mesh.visible = true;
    e.air.set(LIGHTS.space, e.lit.evening);
    for (const [n, name, x, y, z] of [['01', 'RESOLUTE', -9, -20, 20], ['04', 'AMITY', -84, -44, 96]] as const) {
      const s = new Ship(n, name, { legs: false, dust: 0.05 });
      s.group.position.set(x, y, z);
      s.group.rotation.set(0.5, 2.75, 0.5);
      this.group.add(s.group);
    }
    e.scene.add(this.group);
    g.hud.show(false);
    g.blink(true);
    g.teller.run(g.clear(1.5));
    g.sound.play('space', 0.35);
  }
  step(dt: number) { this.t += dt; }
  show() {
    const { g, t } = this;
    const c = g.engine.camera;
    g.space.at.set(0.35, 1.22, -0.15);
    g.space.spin(0.5 + t * 0.002);
    c.position.set(mix(18, 30, 1 - 1 / (1 + t * 0.02)), 13 + Math.sin(t * 0.05) * 3, -62);
    c.lookAt(14, -4, 30);
    c.fov = 46; c.near = 1;
    c.updateProjectionMatrix();
    g.engine.air.follow(new THREE.Vector3(-20, 0, 40), 90);
  }
  leave() { this.g.engine.scene.remove(this.group); this.g.space.mesh.visible = false; this.g.engine.land = true; }
}

async function begin() {
  const g = new Game(canvas);
  wait.textContent = 'Mars is loading';
  const f = await fetch('/epic/world.bin');
  if (!f.ok || !f.body) throw new Error('The land is not there');
  const all = Number(f.headers.get('content-length')) || 5.9e6;
  let got = 0;
  const counted = f.body.pipeThrough(new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({ transform(c, to) { got += c.length; wait.textContent = `Mars is loading ${Math.min(99, Math.round((got / all) * 100))}%`; to.enqueue(c); } }));
  g.open(await new Response(counted.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  g.engine.auto = g.kept.fine < 0;
  if (g.kept.fine >= 0) g.engine.setFine(g.kept.fine);
  g.sound.volume = g.kept.sound;

  /** What "start this part again" does. */
  let again = () => {};
  const go: Goes = {
    title() { g.keys.free(); g.begin(() => new Waiting(g)); menu.title(g, go); again = () => go.title(); },
    fall(from: Phase = 'space') {
      g.sound.wake();
      again = () => go.fall(from);
      g.begin(() => { const m = new Fall(g, from); m.onDone = () => { g.hud.show(false); menu.landed(g, go); }; m.onLost = (why, at) => { g.hud.show(false); menu.lost(g, go, why, at); }; return m; });
      canvas.focus();
    },
    water(from) {
      g.sound.wake();
      again = () => go.water(from);
      g.begin(() => { const m = new Water(g, from); m.onDone = () => { g.keys.free(); g.hud.show(false); menu.drunk(g, go); }; m.onLost = (why, state) => { g.keys.free(); g.hud.show(false); menu.fallen(g, go, why, state); }; return m; });
      canvas.focus();
      g.keys.grab();
    },
    dark(from) {
      g.sound.wake();
      again = () => go.dark(from);
      g.begin(() => { const m = new Dark(g, from); m.onDone = () => { g.keys.free(); g.hud.show(false); menu.light(g, go); }; m.onLost = (why, state) => { g.keys.free(); g.hud.show(false); menu.dimmed(g, go, why, state); }; return m; });
      canvas.focus();
      g.keys.grab();
    },
    night() {
      g.sound.wake();
      again = () => go.night();
      g.begin(() => { const m = new FirstNight(g); m.onDone = () => { g.keys.free(); g.hud.show(false); menu.morning(g, go); }; m.onLost = () => { g.keys.free(); g.hud.show(false); menu.frozen(g, go); }; return m; });
      canvas.focus();
      g.keys.grab();
    },
  };
  // Some browsers report the escape key twice when it also sets the mouse free.
  let turned = -1e9;
  const pause = (on: boolean) => {
    if (g.mission instanceof Waiting || (on && g.hud.open)) return;
    g.paused = on;
    turned = performance.now();
    g.sound.sleep(on);
    if (on) { g.keys.free(); menu.pause(g, go, () => { g.sound.sleep(false); again(); }, () => pause(false)); } else { g.hud.close(); canvas.focus(); if (g.mission?.mouse) g.keys.grab(); }
  };
  addEventListener('keydown', e => { if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat && performance.now() - turned > 250) pause(!g.paused); });
  g.keys.onPause = () => pause(true);
  addEventListener('blur', () => { if (!testing) pause(true); });
  addEventListener('pointerdown', () => g.sound.wake());
  canvas.addEventListener('click', () => { if (g.mission?.mouse && !g.paused && !g.hud.open && !g.keys.locked) g.keys.grab(); });

  const speed = document.createElement('div');
  speed.style.cssText = 'position:fixed;left:8px;bottom:6px;color:#efe9df;font:11px monospace;opacity:.7;pointer-events:none';
  document.body.append(speed);
  let last = performance.now();
  let n = 0;
  const loop = (now: number) => {
    requestAnimationFrame(loop);
    const ms = now - last;
    last = now;
    if (document.hidden) return;
    g.step(ms);
    g.draw();
    if (!g.paused && g.engine.ready) g.engine.measure(ms);
    if (n++ % 20 === 0) speed.textContent = g.kept.numbers ? `${Math.round(1000 / g.engine.pace)} pictures a second, ${g.engine.renderer.domElement.width} x ${g.engine.renderer.domElement.height}, ${Math.round(g.engine.renderer.info.render.triangles / 1000)}k triangles` : '';
  };
  go.title();
  wait.style.opacity = '0';
  setTimeout(() => wait.remove(), 1000);
  /** A test can begin in the middle. */
  const from = (part: Part, litres = 0) => { go.water(); const m = g.mission as Water; go.water(startOf(m.p, m.e.cast, part, litres)); };
  const storm = (part: Dim, power: Partial<Power> = {}) => { go.dark(); const m = g.mission as Dark; go.dark(darkOf(m.p, { ...m.e, power: { ...m.e.power, store: 100, room: 100, ...power } }, part)); };
  if (testing) Object.assign(window, { game: g, go, from, storm, tick: async (ms = 50, times = 1) => { for (let i = 0; i < times; i++) { g.step(ms); if (!g.engine.ready) { await new Promise(r => setTimeout(r, 4)); } } } });
  else requestAnimationFrame(loop);
}
begin().catch(e => { console.error(e); wait.textContent = 'Mars could not be loaded. Please open the page again.'; });
