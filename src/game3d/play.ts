// The director. It holds the world, the way of playing that is on now, whoever speaks, the curtain and the camera.
// What happens when is told in "story", how things fly, drive and stand is decided in "rules".
import { ding as sound } from './music';
import { Talk, Teller, type Choice, type Line, type Scene, type Wait } from './flow';
import { Hands } from './keys';
import { hum } from './sound';
import { lampsAt } from './scene/models';
import { Film, type Mode, type Shot } from './modes/mode';
import { again, begin, frontPage, goOn } from './story/main';
import { openTitle } from './story/title';
import { chatOf, fill, nameOf } from './story/words';
import type { Page, View } from './view';
import { Building } from './modes/building';
import { bestStars } from './save';
import type { Somebody } from './scene/people';
import story from './data/story.json';
import { V, World } from './world';
import type { Game } from './rules/game';


export class Play {
  world: World;
  hands: Hands;
  talk = new Talk();
  /** the scene that is being told */
  teller = new Teller();
  /** smaller things that happen beside it */
  private beside: Teller[] = [];
  mode: Mode<unknown>;
  paused = false;
  title = true;
  page: Page | null = null;
  private turned: string | null = null;
  private listeners = new Set<() => void>();
  private view!: View;
  private sinceView = 0;
  /** the chapter that is being played, or null on the first page */
  game: Game | null = null;
  /** false while a moment is played again for fun: then nothing is written down */
  keeps = true;
  /** the words on the small button that ends what one is doing, or null if there is none */
  leave: string | null = null;
  /** takes away what the scene that is played now has put into the world, if somebody leaves in the middle of it */
  tidy: (() => void) | null = null;
  /** one blue wish at a time */
  busyWish = false;
  /** the robot that plays the whole chapter to test it */
  robot = false;
  /** big words in the middle of the picture for a few seconds, such as "Five months later" */
  /** big words over the picture. low: in its lower part, so that one sees what happens in the middle */
  caption: { big: string; small: string; low?: boolean } | null = null;
  /** a scene that may be skipped goes by many times as fast */
  hurry: 'no' | 'may' | 'yes' = 'no';
  best = bestStars();
  private fade = { now: 1, to: 0, speed: 1.6 };
  private eye = V(60, 50, 60);
  private aim = V(0, 0, 0);
  private wide = 46;
  private jump = true;

  constructor(canvas: HTMLCanvasElement) {
    this.world = new World(canvas);
    this.hands = new Hands(canvas);
    this.mode = new Film(this, () => {});
    this.hands.onPress = code => this.press(code);
    this.hands.onClick = (x, y) => this.click(x, y);
    this.hands.onDrag = (dx, dy) => { if (!this.paused) this.mode.drag(dx, dy); };
    this.hands.onWheel = dy => { if (!this.paused) this.mode.wheel(dy); };
    window.addEventListener('resize', () => this.world.stage.resize());
    openTitle(this);
    this.look();
  }

  // ---------- what the screen needs ----------

  subscribe = (f: () => void) => { this.listeners.add(f); return () => { this.listeners.delete(f); }; };
  getView = () => this.view;
  get stage() { return this.world.stage; }
  look() {
    const { talk, mode } = this;
    const line = talk.line;
    this.view = {
      title: this.title,
      front: this.title ? frontPage(this) : null,
      paused: this.paused,
      say: line ? { who: line[0], name: fill(this.game, nameOf(line[0])), text: line[1], shown: Math.floor(talk.shown), waits: talk.queue.length > 0 } : null,
      choices: talk.choices,
      page: this.page,
      goal: talk.busy || this.page ? null : mode.goal(),
      card: this.page ? null : mode.card(),
      marks: this.page || this.title ? [] : mode.lamps(),
      hint: this.page || this.title ? null : mode.hint(),
      best: this.best,
      leave: this.page || talk.busy ? null : this.leave,
      caption: this.caption,
      skip: this.hurry === 'may',
      simple: this.stage.finery < 2,
    };
    this.listeners.forEach(f => f());
  }

  // ---------- steps for the story ----------

  /** Begins to tell something new. Whatever was told before is forgotten. */
  tell<R>(scene: Scene<R>, then: ((r: R) => void) | null = null) {
    this.talk.clear();
    this.beside = [];
    this.page = null;
    this.caption = null;
    this.hurry = 'no';
    this.leave = null;
    this.busyWish = false;
    this.teller.start(scene, then);
  }
  /** Something small that happens while the story goes on. */
  aside(scene: Scene) {
    const t = new Teller();
    t.start(scene);
    this.beside.push(t);
  }
  later(seconds: number, what: () => void) {
    this.aside((function* () { yield seconds; what(); })());
  }
  /** Changes the way of playing at once. */
  enter<M extends Mode<unknown>>(mode: M): M {
    this.mode.end();
    this.mode = mode;
    mode.t = 0;
    this.talk.forget();
    this.hands.clear();
    mode.begin();
    this.look();
    return mode;
  }
  /** Lets the player play until it is over, and tells how it went. */
  *play<R>(mode: Mode<R>): Scene<R> {
    this.enter(mode);
    yield () => mode.answer !== null;
    return mode.answer!;
  }
  *say(lines: Line[]): Scene {
    this.talk.say(lines);
    this.look();
    yield () => this.talk.queue.length === 0;
  }
  *ask(choices: Choice[]): Scene<string> {
    this.talk.ask(choices);
    this.look();
    yield () => this.talk.picked !== null;
    sound('choose');
    return this.talk.picked!;
  }
  /** Something to look at that one may skip. */
  *may(scene: Scene): Scene {
    this.hurry = 'may';
    yield* scene;
    this.hurry = 'no';
  }
  skip = () => { if (this.hurry === 'may') this.hurry = 'yes'; };
  *words(big: string, small = '', seconds = 2.6): Scene {
    this.caption = { big, small };
    yield seconds;
    this.caption = null;
  }
  /** Ends the way of playing that is on now with this answer. */
  nudge(answer: unknown) { if (this.mode.answer === null) this.mode.answer = answer; }
  /** A page in the middle of the screen. Tells which button was pressed. */
  *show(page: Page): Scene<string> {
    this.page = page;
    this.turned = null;
    this.hands.clear();
    this.look();
    yield () => this.turned !== null;
    this.page = null;
    this.look();
    return this.turned!;
  }
  turn = (id: string) => { this.turned = id; };
  /** what stands in the field of a page where one can type */
  typed = '';
  /** A page where one types a name. If one types nothing, it gets the name that was suggested. */
  *type(what: { title: string; text?: string; button: string; empty: string; low?: boolean }, most: number): Scene<string> {
    this.typed = '';
    yield* this.show({ title: what.title, text: what.text, low: what.low, input: { most, empty: what.empty }, buttons: [{ id: 'ok', label: what.button }] });
    return this.typed.replace(/\s+/g, ' ').trim().slice(0, most) || what.empty;
  }
  goAway = () => this.nudge('left');
  /** Somebody in the town says one of the things they say. */
  chat(who: Somebody) {
    const all = (this.game && chatOf(this.game, who.id)) || (story.chat as Record<string, string[]>)[who.id] || [];
    const n = ((who.model.userData.n as number) ?? -1) + 1;
    who.model.userData.n = n;
    who.face(this.eye.x, this.eye.z);
    if (!who.walking) who.do('wave', 2);
    if (all.length) this.talk.call([who.id, all[n % all.length]], 6);
    this.look();
  }
  /** The curtain falls, something changes behind it, and it opens again. */
  *cut(change: () => void, speed = 1.6): Scene {
    this.fade = { ...this.fade, to: 1, speed };
    yield () => this.fade.now >= 1;
    change();
    this.jump = true;
    this.fade.to = 0;
  }
  *dark(speed = 1.6): Scene {
    this.fade = { ...this.fade, to: 1, speed };
    yield () => this.fade.now >= 1;
  }
  light() { this.fade.to = 0; this.jump = true; }
  /** The camera is there at once instead of gliding. */
  cutTo() { this.jump = true; }

  // ---------- keys, mouse and buttons ----------

  /** Buttons on the first page: a new game, the one that is kept, or one of the big moments again. */
  start = (from: 'landing' | 'build' | 'drive') => this.tell(begin(this, from));
  goOn = () => this.tell(goOn(this));
  again = (id: string) => this.tell(again(this, id));
  togglePause = () => { if (this.title || this.page) return; this.paused = !this.paused; this.hands.clear(); this.look(); };
  toTitle = () => { this.paused = false; this.tell(this.cut(() => openTitle(this))); };
  choose = (id: string) => { this.talk.choose(id); this.look(); };
  next = () => { this.talk.next(); this.look(); };
  togglePilot = () => { this.mode.togglePilot(); this.look(); };

  private press(code: string) {
    if (code === 'Escape' || code === 'KeyP') {
      if (this.mode instanceof Building && this.mode.escape()) return;
      this.togglePause();
      return;
    }
    if (this.title && (code === 'Space' || code === 'Enter') && !(document.activeElement instanceof HTMLButtonElement)) { if (this.getView().front?.kept) this.goOn(); else this.start('landing'); return; }
    if (this.paused || this.title) return;
    if (this.page) {
      if ((code === 'Space' || code === 'Enter') && !(document.activeElement instanceof HTMLButtonElement)) this.turn(this.page.buttons[0].id);
      return;
    }
    if ((code === 'Space' || code === 'Enter') && this.talk.queue.length) { this.next(); return; }
    if (this.talk.choices) {
      const c = this.talk.choices[Number(code.replace('Digit', '')) - 1];
      if (c) this.choose(c.id);
      return;
    }
    this.mode.press(code);
  }
  private click(x: number, y: number) {
    if (this.paused || this.title || this.page) return;
    if (this.talk.queue.length) { this.next(); return; }
    if (!this.talk.choices) this.mode.click(x, y);
  }

  // ---------- every moment ----------

  /** Time passes in even steps, so that a rope or a jump is the same on a slow computer and on a fast one. */
  update(dt: number) {
    if (this.paused) { hum({}); return; }
    const n = Math.max(1, Math.ceil(dt * 60 - 0.05));
    for (let i = 0; i < n; i++) this.step(dt / n);
    for (let i = 0; i < 11 * n && this.hurry === 'yes'; i++) {
      this.step(dt / n);
      if (this.talk.queue.length) { this.talk.next(); this.talk.next(); }
    }
  }
  private step(dt: number) {
    const c = this.fade;
    if (c.now !== c.to) c.now = c.to > c.now ? Math.min(c.to, c.now + dt * c.speed) : Math.max(c.to, c.now - dt * c.speed);
    this.talk.move(dt);
    this.mode.t += dt;
    const noise = this.mode.move(dt);
    this.teller.move(dt);
    for (const t of [...this.beside]) t.move(dt);
    this.beside = this.beside.filter(t => t.busy);
    this.world.crowd.speaker = this.talk.line?.[0] ?? null;
    this.world.move(dt * this.mode.pace);
    this.camera(dt);
    hum({ fire: 0, motor: 0, turns: 0, ...noise, wind: Math.max(noise.wind ?? 0.05, this.world.weather * 0.9) });
    this.sinceView += dt;
    if (this.sinceView > 0.05) {
      this.sinceView = 0;
      this.look();
    }
  }

  private camera(dt: number) {
    const w = this.world;
    const shot: Shot = { eye: this.eye.clone(), aim: this.aim.clone(), speed: 3, wide: 46, model: 1, shadows: 95 };
    this.mode.shoot(shot, dt);
    const k = this.jump ? 1 : 1 - Math.exp(-shot.speed * dt);
    this.eye.lerp(shot.eye, k);
    this.aim.lerp(shot.aim, k);
    const floor = w.floor.at(this.eye.x, this.eye.z) + 1.1;
    if (this.eye.y < floor) this.eye.y = floor;
    this.wide += (shot.wide - this.wide) * (this.jump ? 1 : Math.min(1, dt * 3));
    this.jump = false;
    const cam = this.stage.camera;
    const q = w.shake * 0.5;
    cam.position.copy(this.eye).add(V(Math.sin(w.time * 61) * q, Math.sin(w.time * 73) * q, Math.sin(w.time * 67) * q));
    cam.lookAt(this.aim);
    if (Math.abs(cam.fov - this.wide) > 0.05) { cam.fov = this.wide; cam.updateProjectionMatrix(); }
    this.stage.model += (shot.model - this.stage.model) * Math.min(1, dt * 3);
    this.stage.light(shot.light ?? this.aim, shot.shadows, w.time);
    w.dims?.(this.stage);
    lampsAt(this.stage.lamps);
    this.stage.flash(w.flashes * 0.8);
    this.stage.black(this.fade.now * this.fade.now * (3 - 2 * this.fade.now));
  }

  /** Draws pictures for ever, as fast as the screen wants them. */
  run() {
    let last = performance.now();
    const frame = (now: number) => {
      requestAnimationFrame(frame);
      const dt = (now - last) / 1000;
      last = now;
      if (dt <= 0) return;
      if (this.stage.pace(dt)) this.look();
      this.update(Math.min(dt, 0.066));
      this.stage.draw();
    };
    requestAnimationFrame(frame);
  }
}
export type { Wait };
