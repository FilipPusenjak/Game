// The display: thin, pale and quiet. Only what is dangerous has a colour.
import * as THREE from 'three';
import { WORDS, type Line } from './script';

const CSS = `
.hud, .hud * { box-sizing: border-box; }
.hud { position: fixed; inset: 0; pointer-events: none; color: #efe9df; font: 400 15px/1.45 "Avenir Next", "Segoe UI", "Helvetica Neue", Arial, sans-serif; text-shadow: 0 1px 3px rgba(0,0,0,.75); user-select: none; -webkit-font-smoothing: antialiased; transition: opacity .5s; }
.hud.off { opacity: 0; }
.hud::before { content: ''; position: absolute; inset: 0; background: radial-gradient(ellipse 470px 560px at 100% 0, rgba(10,6,4,.66), rgba(10,6,4,.4) 45%, rgba(10,6,4,0)), radial-gradient(ellipse 520px 250px at 0 0, rgba(10,6,4,.42), rgba(10,6,4,0)), radial-gradient(ellipse 460px 260px at 0 100%, rgba(10,6,4,.4), rgba(10,6,4,0)); }
.hud small, .label { font-size: 11px; letter-spacing: .16em; text-transform: uppercase; opacity: .72; }
.radio { position: absolute; left: 50%; bottom: 7.5vh; transform: translateX(-50%); width: min(700px, 56vw); text-align: center; font-size: clamp(15px, 1.55vw, 21px); line-height: 1.4; }
.radio span, .radio { text-shadow: 0 1px 3px rgba(0,0,0,.8), 0 0 14px rgba(0,0,0,.65); }
.radio b { display: block; font-weight: 600; font-size: 11px; letter-spacing: .2em; text-transform: uppercase; color: #ffb68a; margin-bottom: 3px; }
.radio b.mute { color: #b9c4cf; }
.task { position: absolute; left: 30px; top: 26px; max-width: 330px; }
.task p { margin: 3px 0 0; font-size: 17px; line-height: 1.35; }
.ask { position: absolute; left: 50%; bottom: 23vh; transform: translateX(-50%); display: flex; flex-direction: column; align-items: center; gap: 9px; font-size: 16px; white-space: nowrap; }
.ask:has(.aside) { left: 73%; }
.ask > div:first-child { padding: 7px 14px 7px 8px; border-radius: 7px; background: rgba(10,7,5,.46); }
.ask kbd, .keys kbd { font-family: inherit; font-weight: 600; font-size: 12.5px; line-height: 1; display: inline-block; min-width: 26px; text-align: center; padding: 6px 8px; margin: 0 4px 0 0; border: 1px solid rgba(239,233,223,.65); border-radius: 4px; background: rgba(10,9,8,.45); }
.bar { width: 190px; height: 3px; background: rgba(239,233,223,.22); } .bar i { display: block; height: 100%; background: #efe9df; }
.keys { position: absolute; left: 30px; bottom: 30px; font-size: 13.5px; display: flex; flex-direction: column; gap: 7px; line-height: 1.25; opacity: .86; transition: opacity .8s; }
.keys.off { opacity: 0; }
.side { position: absolute; right: 30px; top: 26px; text-align: right; min-width: 170px; }
.side div { margin-bottom: 14px; } .side span { display: block; font-size: 27px; line-height: 1.15; font-weight: 300; font-variant-numeric: tabular-nums; }
.side .warn, .warn { color: #ff8a4f; } .side .bad, .bad { color: #ff5b40; }
.side .bar { margin: 6px 0 0 auto; width: 150px; }
.board:not(:empty) ~ .radio { left: 41%; width: 46vw; }
.board { position: absolute; right: 30px; top: 26px; width: min(350px, 31vw); font-size: 14.5px; line-height: 1.3; } .board:empty { display: none; }
.board .top { display: flex; gap: 22px; margin-bottom: 8px; } .board .top span { display: block; font-size: 23px; font-weight: 300; line-height: 1.2; font-variant-numeric: tabular-nums; } .board .bar { width: 100%; margin: 4px 0 12px; height: 5px; position: relative; } .board .bar u { position: absolute; top: -3px; bottom: -3px; width: 2px; background: #ff8a4f; }
.board .row { display: grid; grid-template-columns: 16px 1fr auto; column-gap: 10px; padding: 7px 11px; border: 1px solid transparent; border-radius: 4px; background: rgba(10,7,5,.42); margin-bottom: 3px; } .board .row em { grid-column: 2 / 4; font-style: normal; font-size: 12.5px; opacity: .74; } .board .row > i { width: 9px; height: 9px; border-radius: 50%; margin-top: 5px; border: 1.5px solid rgba(239,233,223,.55); }
.board .row.lit > i { background: #ffd28c; border-color: #ffd28c; box-shadow: 0 0 9px #ffb45a; } .board .row.off { opacity: .8; } .board .row.off b { opacity: .7; } .board .row b { font-weight: 500; } .board .row.now { border-color: #ff8a4f; background: rgba(46,22,10,.62); opacity: 1; } .board .row.lost { opacity: .45; } .board .row em.bad, .board .row em.warn { opacity: 1; }
.board .says { margin-top: 11px; padding: 0 2px; } .board .says kbd { font-family: inherit; font-weight: 600; font-size: 12.5px; padding: 5px 8px; border: 1px solid rgba(239,233,223,.65); border-radius: 4px; margin-right: 6px; background: rgba(10,9,8,.45); } .board .says p { margin: 0 0 12px; }
.cap { position: absolute; left: 0; right: 0; top: 40vh; text-align: center; letter-spacing: .34em; text-transform: uppercase; font-weight: 300; font-size: clamp(20px, 2.7vw, 38px); opacity: 0; transition: opacity 1.2s; }
.cap em { display: block; font-style: normal; font-size: 13px; letter-spacing: .26em; margin-top: 12px; opacity: .78; } .cap.on { opacity: 1; }
.alarm { position: absolute; left: 50%; top: 15vh; transform: translateX(-50%); color: #ff5a38; font-weight: 600; letter-spacing: .2em; text-transform: uppercase; font-size: 16px; white-space: nowrap; }
.mark { position: absolute; left: 0; top: 0; will-change: transform; } .mark div { transform: translate(-50%, -50%); text-align: center; font-size: 12px; white-space: nowrap; letter-spacing: .05em; }
.mark i { display: block; width: 11px; height: 11px; margin: 0 auto 5px; border: 1.5px solid #efe9df; transform: rotate(45deg); background: rgba(0,0,0,.25); } .mark.hot i { border-color: #ff8a4f; } .mark.edge i { background: #efe9df; }
.hud svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.card { position: fixed; inset: 0; display: flex; align-items: center; justify-content: center; background: radial-gradient(ellipse at center, rgba(8,6,5,.74), rgba(8,6,5,.93)); color: #efe9df; font: 400 16px/1.5 "Avenir Next", "Segoe UI", "Helvetica Neue", Arial, sans-serif; -webkit-font-smoothing: antialiased; overflow: auto; }
.card.title { background: linear-gradient(90deg, rgba(5,4,4,.82) 0%, rgba(5,4,4,.45) 42%, rgba(5,4,4,0) 70%); justify-content: flex-start; }
.card > div { width: min(620px, 100%); padding: 32px; margin: auto; } .card.title > div { margin: auto 0; padding-left: 7vw; }
.card h1 { font-weight: 300; letter-spacing: .2em; text-transform: uppercase; font-size: clamp(28px, 4vw, 54px); line-height: 1.15; margin: 0 0 8px; } .card h2 { font-weight: 300; letter-spacing: .16em; text-transform: uppercase; font-size: 27px; margin: 0 0 16px; }
.card p { margin: 0 0 14px; max-width: 54ch; } .card .label { margin-bottom: 20px; }
.card button { display: block; width: 100%; max-width: 420px; text-align: left; margin: 0 0 9px; padding: 13px 18px; color: inherit; font: inherit; background: rgba(239,233,223,.07); border: 1px solid rgba(239,233,223,.3); border-radius: 3px; cursor: pointer; transition: background .15s, border-color .15s; }
.card button:hover, .card button:focus-visible { background: rgba(239,233,223,.18); border-color: #efe9df; outline: none; } .card button small { display: block; opacity: .68; font-size: 13px; } .card button.main { border-color: #ff8a4f; }
.card button[disabled] { opacity: .4; cursor: default; }
.list { columns: 3; column-gap: 22px; margin: 0 0 20px; font-size: 14.5px; } .list div { break-inside: avoid; padding: 2px 0; } .list .gone { opacity: .5; } .list .gone b { text-decoration: line-through; font-weight: 400; } .list small { display: block; opacity: .62; font-size: 12px; margin-top: -3px; }
.rows { margin: 0 0 20px; max-width: 460px; } .rows div { display: flex; justify-content: space-between; gap: 20px; border-bottom: 1px solid rgba(239,233,223,.16); padding: 6px 0; } .rows b { font-weight: 500; text-align: right; }
.wait { position: fixed; inset: 0; background: #000; color: #efe9df; display: flex; align-items: center; justify-content: center; letter-spacing: .3em; text-transform: uppercase; font: 300 13px "Avenir Next", "Segoe UI", "Helvetica Neue", Arial, sans-serif; transition: opacity 1s; }
@media (max-height: 760px) { .board { top: 16px; font-size: 13.5px; } .board .row { padding: 4px 10px; } .board .row em { font-size: 11.5px; } .board .top { margin-bottom: 4px; } .board .bar { margin-bottom: 8px; } .board .says { margin-top: 7px; } .board .says p { margin-bottom: 8px; } }
@media (max-height: 640px) { .board .row:not(.now) em:not(.bad):not(.warn) { display: none; } }
@media (max-height: 620px) { .radio { bottom: 4vh; } .ask { bottom: 20vh; } .keys { font-size: 12px; bottom: 16px; } }
`;
export interface Mark { at: THREE.Vector3; label?: string; hot?: boolean; /** stays at the edge of the picture when it is behind somebody */ always?: boolean }

export class Hud {
  root = document.createElement('div');
  svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  private parts = new Map<string, HTMLElement>();
  private was = new Map<string, string>();
  private marks = new Map<string, HTMLElement>();
  private wanted = new Map<string, Mark>();
  private v = new THREE.Vector3();
  constructor() {
    const s = document.createElement('style');
    s.textContent = CSS;
    document.head.append(s);
    this.root.className = 'hud off';
    this.root.append(this.svg);
    for (const k of ['task', 'side', 'board', 'keys', 'ask', 'radio', 'cap', 'alarm']) { const e = document.createElement('div'); e.className = k; this.parts.set(k, e); this.root.append(e); }
    this.parts.get('radio')!.setAttribute('role', 'status');
    document.body.append(this.root);
  }
  show(on: boolean) { this.root.classList.toggle('off', !on); }
  /** Writes something down, but only if it has changed. */
  put(k: string, html: string) { if (this.was.get(k) === html) return; this.was.set(k, html); this.parts.get(k)!.innerHTML = html; }
  task(text?: string) { this.put('task', text ? `<small>${WORDS.text.now}</small><p>${text}</p>` : ''); }
  /** What a key does here. "aside" leaves the middle of the picture free. */
  ask(key?: string, text?: string, part?: number, aside = false) { this.put('ask', key ? `<div class="${aside ? 'aside' : ''}"><kbd>${key}</kbd>${text}</div>${part === undefined ? '' : `<div class="bar"><i style="width:${Math.round(part * 100)}%"></i></div>`}` : ''); }
  keys(list?: [string, string][]) { this.parts.get('keys')!.classList.toggle('off', !list); if (list) this.put('keys', list.map(([k, t]) => `<div>${k.split(' ').map(x => `<kbd>${x}</kbd>`).join('')} ${t}</div>`).join('')); }
  radio(l?: Line) { this.put('radio', l ? `<b class="${l.who === 'none' ? 'mute' : ''}">${l.who === 'none' ? '' : WORDS.names[l.who] ?? l.who}</b>${l.text}` : ''); }
  alarm(text?: string) { this.put('alarm', text ?? ''); }
  caption(text?: string, small = '') { const c = this.parts.get('cap')!; if (text) this.put('cap', `${text}<em>${small}</em>`); c.classList.toggle('on', !!text); }
  /** Numbers on the right: name, value, how bad it is, and a bar. */
  side(list: [string, string, ('warn' | 'bad' | '')?, number?][]) { this.put('side', list.map(([n, v, c, b]) => `<div class="${c ?? ''}"><small>${n}</small><span>${v}</span>${b === undefined ? '' : `<div class="bar"><i style="width:${Math.round(b * 100)}%${c ? ';background:currentColor' : ''}"></i></div>`}</div>`).join('')); }
  /** The switch box, as one reads it. Without words it is gone. */
  board(html = '') { this.put('board', html); }
  mark(k: string, m: Mark) { this.wanted.set(k, m); }
  /** Where a place in the world is on the glass, in points. z below 0: behind the camera. */
  at(p: THREE.Vector3, camera: THREE.PerspectiveCamera): [number, number, number] {
    this.v.copy(p).applyMatrix4(camera.matrixWorldInverse);
    const z = -this.v.z;
    this.v.applyMatrix4(camera.projectionMatrix);
    return [(this.v.x * 0.5 + 0.5) * innerWidth, (0.5 - this.v.y * 0.5) * innerHeight, z];
  }
  draw(camera: THREE.PerspectiveCamera) {
    for (const [k, e] of this.marks) if (!this.wanted.has(k)) { e.remove(); this.marks.delete(k); }
    const taken: [number, number][] = [];
    for (const [k, m] of this.wanted) {
      let e = this.marks.get(k);
      if (!e) { e = document.createElement('div'); e.innerHTML = '<div><i></i><span></span></div>'; this.marks.set(k, e); this.root.append(e); }
      let [x, y, z] = this.at(m.at, camera);
      const [w, h, b] = [innerWidth, innerHeight, 74];
      let edge = false;
      if (z < 0) { x = w - x; y = h; }
      if (z < 0 || x < b || x > w - b || y < b || y > h - 150) { edge = true; if (z < 0) x = x > w / 2 ? w - b : b; x = Math.min(w - b, Math.max(b, x)); y = Math.min(h - 170, Math.max(b + 90, z < 0 ? h * 0.5 : y)); }
      // Not across the words in the two upper corners.
      y = Math.max(y, b + 90 * Math.min(1, Math.max(0, Math.max(450 - x, x - w + 290) / 90)));
      // Two signs at the edge would lie on top of each other.
      if (edge && m.always) { while (taken.some(([a, c]) => Math.abs(a - x) < 110 && Math.abs(c - y) < 46)) y += 48; taken.push([x, y]); }
      e.style.display = edge && !m.always ? 'none' : '';
      e.className = `mark${m.hot ? ' hot' : ''}${edge ? ' edge' : ''}`;
      e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      const t = e.querySelector('span')!;
      if (t.textContent !== (m.label ?? '')) t.textContent = m.label ?? '';
    }
    this.wanted.clear();
  }
  /** Lines over the picture. */
  lines(html: string) { if (this.was.get('svg') !== html) { this.was.set('svg', html); this.svg.innerHTML = html; } }
  clear() { this.task(); this.ask(); this.keys(); this.radio(); this.alarm(); this.caption(); this.side([]); this.board(); this.lines(''); this.wanted.clear(); }

  private card?: HTMLElement;
  /** A page with buttons. The first button is ready for the Enter key. */
  page(html: string, buttons: { text: string; small?: string; main?: boolean; off?: boolean; go: () => void }[], kind = ''): void {
    this.close();
    const c = document.createElement('div');
    c.className = `card ${kind}`;
    c.innerHTML = `<div>${html}<div class="go"></div></div>`;
    for (const b of buttons) { const e = document.createElement('button'); e.innerHTML = `${b.text}${b.small ? `<small>${b.small}</small>` : ''}`; if (b.main) e.className = 'main'; e.disabled = !!b.off; e.onclick = () => b.go(); c.querySelector('.go')!.append(e); }
    document.body.append(c);
    this.card = c;
    (c.querySelector('button.main') as HTMLButtonElement | null)?.focus({ preventScroll: true });
  }
  close() { this.card?.remove(); this.card = undefined; }
  get open() { return !!this.card; }
}
export const clock = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
