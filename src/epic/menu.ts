// The pages with buttons: the first one, the pause, and what a mission has brought.
import crew from './data/crew.json';
import { FINES } from './engine';
import type { Game } from './game';
import { clock } from './hud';
import type { Phase } from './missions/fall';

export interface Goes { title(): void; fall(from?: Phase): void; night(): void }
const WHY: Record<string, string> = {
  burnt: 'The hull did not hold. Outside the rings the air is too hot, and every piece of the Amity that hits you tears something open.',
  fast: 'You were too fast. Turn the ship a little earlier, and hold the space bar until you fall slower than 5 metres a second.',
  side: 'You slid sideways over the ground, and the legs broke. Let go of the keys close to the ground: then the ship stops drifting by itself.',
  slope: 'The ground was too steep, and the ship fell over. The plain around the beacon is level.',
  canyon: 'You came down in the canyon. Lean towards the beacon early. High up, a little is enough.',
};
const settings = (g: Game, back: () => void) => {
  const k = g.kept;
  const again = () => settings(g, back);
  g.hud.page('<h2>Settings</h2>', [
    { text: `Sound: ${Math.round(k.sound * 100)}%`, go: () => { const s = Math.round(k.sound * 5) / 5; g.save({ sound: s >= 1 ? 0 : Math.round((s + 0.2) * 10) / 10 }); g.sound.setVolume(g.kept.sound); again(); } },
    { text: `Picture: ${k.fine < 0 ? `the game decides (now ${FINES[g.engine.fine].name.toLowerCase()})` : FINES[k.fine].name}`, small: 'Choose a simpler one if the game does not run smoothly', go: () => { g.save({ fine: k.fine >= FINES.length - 1 ? -1 : k.fine + 1 }); g.engine.auto = g.kept.fine < 0; g.engine.setFine(g.kept.fine < 0 ? 2 : g.kept.fine); again(); } },
    { text: `Mouse: ${k.mouse === 0.5 ? 'slow' : k.mouse === 1 ? 'normal' : 'fast'}`, go: () => { g.save({ mouse: k.mouse === 0.5 ? 1 : k.mouse === 1 ? 1.8 : 0.5 }); again(); } },
    { text: `Pictures in a second: ${k.numbers ? 'shown' : 'hidden'}`, small: 'A small number in the corner that says how smoothly it runs', go: () => { g.save({ numbers: !k.numbers }); again(); } },
    { text: 'Back', main: true, go: back },
  ]);
};
export const menu = {
  title(g: Game, go: Goes) {
    const k = g.kept;
    const page = () => menu.title(g, go);
    g.hud.page('<div class="label">Missed Window</div><h1>The First<br>Fleet</h1><p>Two ships fall towards Mars, with twelve people in each. You command one of them.</p>', [
      k.down ? { text: k.night ? 'Play the first night again' : 'Go on: the first night', small: 'The reactor is two kilometres away, and the batteries will not last', main: true, go: () => go.night() } : { text: 'Begin', small: 'The fall, and the first night. About twenty minutes', main: true, go: () => go.fall() },
      ...(k.down ? [{ text: 'The fall', small: 'Play the landing again from the beginning', go: () => go.fall() }] : []),
      { text: 'Settings', go: () => settings(g, page) },
    ], 'title');
  },
  pause(g: Game, go: Goes, again: () => void, resume: () => void) {
    g.hud.page('<h2>Pause</h2>', [
      { text: 'Go on', main: true, go: resume },
      { text: 'Start this part again', go: again },
      { text: 'Settings', go: () => settings(g, () => menu.pause(g, go, again, resume)) },
      { text: 'To the first page', go: () => go.title() },
    ]);
  },
  lost(g: Game, go: Goes, why: string, from: Phase) {
    g.hud.page(`<h2>The Resolute is lost</h2><p>${WHY[why] ?? WHY.fast}</p>`, [
      ...(from === 'descent' ? [{ text: 'Try the landing again', main: true, go: () => go.fall('descent') }, { text: 'Again from the fire', go: () => go.fall('fire') }] : [{ text: 'Try again', main: true, go: () => go.fall('fire') }]),
      { text: 'To the first page', go: () => go.title() },
    ]);
  },
  landed(g: Game, go: Goes) {
    const d = g.kept.down!;
    const far = Math.round(Math.hypot(d.x - 200, d.z + 500));
    g.hud.page(`<div class="label">The fall</div><h2>The Resolute is down</h2><div class="rows"><div>Touched the ground at<b>${d.touch.toFixed(1)} m/s${d.hard ? ', too hard' : ''}</b></div><div>From the beacon<b>${far} m</b></div><div>Hull<b>${Math.round(d.hull * 100)}%</b></div><div>Alive<b>12 of 24</b></div></div><p>${d.hard ? 'The hard landing has broken a battery. The night will be shorter.' : d.hull < 0.7 ? 'The hull has holes. It will lose its heat more quickly tonight.' : 'The ship is whole, and the night is coming.'}</p>`, [
      { text: 'Go on: the first night', main: true, go: () => go.night() },
      { text: 'Fly the landing again', go: () => go.fall('descent') },
      { text: 'To the first page', go: () => go.title() },
    ]);
  },
  morning(g: Game, go: Goes) {
    const n = g.kept.night!;
    const all = crew.resolute;
    const alive = all.length - n.dead.length + 1 + (n.park ? 1 : 0);
    const row = (name: string, job: string, gone: boolean) => `<div class="${gone ? 'gone' : ''}"><b>${name}</b><small>${gone ? 'died in the first night' : job}</small></div>`;
    g.hud.page(`<div class="label">The first night</div><h2>${alive} of 24 are alive</h2><p>${n.dead.length ? 'The reactor runs, and the ship is warm again. It was too late for some of them.' : 'The reactor runs, and the ship is warm.'} ${n.park ? 'Yuna Park is the only one who is left of the Amity.' : 'Nobody is left of the Amity.'}</p><div class="list"><div><b>You</b><small>commander</small></div>${all.map(p => row(p.name, p.job, n.dead.includes(p.id))).join('')}${row('Yuna Park', 'flight engineer, Amity', !n.park)}</div>${n.dead.length ? '' : `<div class="rows"><div>Warmth that was left<b>${clock(n.warm)}</b></div></div>`}`, [
      { text: n.dead.length ? 'Live with it' : 'Go on', small: 'This is as far as the story goes for now. The next mission is the water', main: true, go: () => go.title() },
      { text: 'Play the night again', go: () => go.night() },
      { text: 'Again from the fall', go: () => go.fall() },
    ]);
  },
  frozen(g: Game, go: Goes) {
    g.hud.page('<h2>It is quiet on the Resolute</h2><p>Nobody is left whom the reactor could keep warm. Going to the reactor first saves the most time, and the quickest way home is a straight line at a steady speed.</p>', [
      { text: 'Play the night again', main: true, go: () => go.night() },
      { text: 'To the first page', go: () => go.title() },
    ]);
  },
};
