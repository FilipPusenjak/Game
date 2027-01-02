// The pages with buttons: the first one, the pause, and what a mission has brought.
import crew from './data/crew.json';
import { FINES } from './engine';
import type { Game } from './game';
import { clock } from './hud';
import { ahead, further } from './keep';
import type { Phase } from './missions/fall';
import type { Result, Why as Dims } from './missions/dark';
import type { Why } from './missions/water';
import type { Dark } from './rules/dark';
import { daysOf, type Water } from './rules/water';

export interface Goes { title(): void; fall(from?: Phase): void; night(): void; water(from?: Water): void; dark(from?: Dark): void }
const WHY: Record<string, string> = {
  burnt: 'The hull did not hold. Outside the rings the air is too hot, and every piece of the Amity that hits you tears something open.',
  fast: 'You were too fast. Turn the ship a little earlier, and hold the space bar until you fall slower than 5 metres a second.',
  side: 'You slid sideways over the ground, and the legs broke. Let go of the keys close to the ground: then the ship stops drifting by itself.',
  slope: 'The ground was too steep, and the ship fell over. The plain around the beacon is level.',
  canyon: 'You came down in the canyon. Lean towards the beacon early. High up, a little is enough.',
};
const FELL: Record<Why, [string, string]> = {
  rope: ['The rover is a wreck', 'It hit the wall too hard and too often. Slow down before every ledge, and when stones fall, move to the side.'],
  gully: ['The rover is a wreck', 'Loose stones carry it a long way after you brake. Be slow before the bends, and go round the rocks early.'],
  floor: ['The rover is a wreck', 'It hit too many rocks. There is time enough to drive round them.'],
  buried: ['The wall has come down on you', 'The sun does not wait. Be in the rover before the clock says zero, with one full tank if it has to be.'],
  race: ['The rover is a wreck', 'It hit too many rocks in front of the falling wall. Look far ahead, and steer a little at a time.'],
  up: ['The rover is a wreck', 'The way up is long, and the bolts are weak. Rest on the ledges, and drop a tank before the rope tears the winch out.'],
};
const DIMMED: Record<Dims, [string, string]> = {
  stalled: ['The rover has stopped', 'Dust eats the motors, and they last less than three minutes in it. Drive from lamp to lamp without stopping. R puts you back beside the last lamp.'],
  frozen: ['You did not come back', 'The heater of a suit lasts a little more than three minutes out there, and less if nobody had a warm bed. Walk steadily, and put one hand on the ground before a flash comes.'],
  dark: ['It is quiet on the Resolute', 'Air comes first. Push the reactor to 12 kilowatts, switch the air on, and only then push on for the rest. Let go of Space before the heat reaches the end.'],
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
      ...(k.water ? [{ text: k.dark ? 'Play the storm again' : 'Go on: the storm', small: 'Weeks without the sun, and not enough power. About fifteen minutes', main: true, go: () => go.dark() }] : []),
      ...(k.night ? [{ text: k.water ? 'Play the water again' : 'Go on: the water', small: 'Two kilometres down a canyon wall, to the ice. About fifteen minutes', main: !k.water, go: () => go.water() }] : []),
      k.down ? { text: k.night ? 'Play the first night again' : 'Go on: the first night', small: 'The reactor is two kilometres away, and the batteries will not last', main: !k.night, go: () => go.night() } : { text: 'Begin', small: 'The fall, and the first night. About twenty minutes', main: true, go: () => go.fall() },
      ...(k.night ? [] : [{ text: 'Skip ahead to the water', small: 'What comes before it counts as gone well. You can still play it later', go: () => { g.save(ahead(k)); go.water(); } }]),
      ...(k.water ? [] : [{ text: 'Skip ahead to the storm', small: k.night ? 'The water counts as gone well. You can still play it later' : 'What comes before it counts as gone well. You can still play it later', go: () => { g.save(further(k)); go.dark(); } }]),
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
    g.hud.page(`<div class="label">The first night</div><h2>${alive} of 24 ${alive === 1 ? 'is' : 'are'} alive</h2><p>${n.dead.length ? 'The reactor runs, and the ship is warm again. It was too late for some of them.' : 'The reactor runs, and the ship is warm.'} ${n.park ? 'Yuna Park is the only one who is left of the Amity.' : 'Nobody is left of the Amity.'}</p><div class="list"><div><b>You</b><small>commander</small></div>${all.map(p => row(p.name, p.job, n.dead.includes(p.id))).join('')}${row('Yuna Park', 'flight engineer, Amity', !n.park)}</div>${n.dead.length ? '' : `<div class="rows"><div>Warmth that was left<b>${clock(n.warm)}</b></div></div>`}`, [
      { text: n.dead.length ? 'Live with it' : 'Go on', small: 'The water. There is enough for nine days', main: true, go: () => go.water() },
      { text: 'Play the night again', go: () => go.night() },
      { text: 'Again from the fall', go: () => go.fall() },
    ]);
  },
  /** What the way to the water has brought. */
  drunk(g: Game, go: Goes) {
    const [n, w] = [g.kept.night!, g.kept.water!];
    const gone = [...n.dead, ...w.dead];
    const alive = crew.resolute.length - gone.length + 1 + (n.park ? 1 : 0);
    const row = (name: string, job: string, why: string) => `<div class="${why ? 'gone' : ''}"><b>${name}</b><small>${why || job}</small></div>`;
    g.hud.page(`<div class="label">The water</div><h2>${w.litres} litres</h2><div class="rows"><div>Water for everybody<b>${daysOf(w.litres, alive)} days more</b></div><div>Alive<b>${alive} of 24</b></div></div><p>${w.litres >= 1.95 * 400 ? 'Both tanks are full, and now everybody knows where the ice is.' : w.litres >= 0.95 * 400 ? 'It is not much, but everybody knows where the ice is now.' : 'It is very little. Somebody will have to go down again soon.'} ${w.dead.length ? `${crew.resolute.find(p => p.id === w.dead[0])?.name} did not come home.` : 'Everybody who went has come home.'}</p><div class="list"><div><b>You</b><small>commander</small></div>${crew.resolute.map(p => row(p.name, p.job, n.dead.includes(p.id) ? 'died in the first night' : w.dead.includes(p.id) ? 'died for the water' : '')).join('')}${n.park ? row('Yuna Park', 'flight engineer, Amity', '') : ''}</div>`, [
      { text: w.dead.length ? 'Live with it' : 'Go on', small: 'The storm. That brown line in the west is not hills', main: true, go: () => go.dark() },
      { text: 'Play the water again', go: () => go.water() },
      { text: 'To the first page', go: () => go.title() },
    ]);
  },
  fallen(g: Game, go: Goes, why: Why, from: Water) {
    const [head, text] = FELL[why];
    g.hud.page(`<h2>${head}</h2><p>${text}</p>`, [
      { text: 'Try again', small: { rope: 'From the edge', gully: 'From the foot of the wall', floor: 'From the floor of the canyon', drill: 'From the drilling', pump: 'From the first litre', race: 'From the falling wall', up: 'From the foot of the rope', done: '' }[from.part], main: true, go: () => go.water(from) },
      { text: 'Play the water from the beginning', go: () => go.water() },
      { text: 'To the first page', go: () => go.title() },
    ]);
  },
  /** What the storm has left. */
  light(g: Game, go: Goes) {
    const [n, w, d] = [g.kept.night!, g.kept.water!, g.kept.dark as Result];
    const gone = [...n.dead, ...w.dead, ...d.dead];
    const alive = crew.resolute.length - gone.filter(x => x !== 'park').length + 1 + (n.park && !gone.includes('park') ? 1 : 0);
    const row = (name: string, job: string, why: string) => `<div class="${why ? 'gone' : ''}"><b>${name}</b><small>${why || job}</small></div>`;
    const why = (id: string) => (n.dead.includes(id) ? 'died in the first night' : w.dead.includes(id) ? 'died for the water' : d.dead.includes(id) ? 'died in the storm' : '');
    g.hud.page(`<div class="label">The dark</div><h2>${alive} of 24 ${alive === 1 ? 'is' : 'are'} alive</h2><div class="rows"><div>The garden<b>${d.garden ? 'alive' : 'dead'}</b></div><div>Water<b>${d.litres} litres, ${daysOf(d.litres, alive)} days</b></div><div>Earth<b>${d.heard ? 'heard on day ten' : 'not heard'}</b></div></div><p>${d.garden ? 'There will be fresh food, and some of the air makes itself.' : 'There will be no fresh food until the next ships come.'} ${d.litres < w.litres ? 'The tank froze and split, and half of the water is gone.' : ''} ${d.heard ? 'Four ships are on their way, and they cannot turn round.' : 'Four new stars move across the sky. Those are ships, and nobody knew that they were coming.'}</p><div class="list"><div><b>You</b><small>commander</small></div>${crew.resolute.map(p => row(p.name, p.job, why(p.id))).join('')}${n.park ? row('Yuna Park', 'flight engineer, Amity', why('park')) : ''}</div>`, [
      { text: d.dead.length ? 'Live with it' : 'Go on', small: 'This is as far as the story goes for now. The next mission is the fleet', main: true, go: () => go.title() },
      { text: 'Play the storm again', go: () => go.dark() },
      { text: 'To the first page', go: () => go.title() },
    ]);
  },
  dimmed(g: Game, go: Goes, why: Dims, from: Dark) {
    const [head, text] = DIMMED[why];
    g.hud.page(`<h2>${head}</h2><p>${text}</p>`, [
      { text: 'Try again', small: { field: 'From the sails', race: 'From the moment the wall comes', box: 'From the switch box', line: 'From the door of the ship', lost: 'From the torn line', black: 'From the moment it went dark', days: '', sun: '', done: '' }[from.part], main: true, go: () => go.dark(from) },
      { text: 'Play the storm from the beginning', go: () => go.dark() },
      { text: 'To the first page', go: () => go.title() },
    ]);
  },
  frozen(g: Game, go: Goes) {
    g.hud.page('<h2>It is quiet on the Resolute</h2><p>Nobody is left whom the reactor could keep warm. Going to the reactor first saves the most time, and the quickest way home is a straight line at a steady speed.</p>', [
      { text: 'Play the night again', main: true, go: () => go.night() },
      { text: 'To the first page', go: () => go.title() },
    ]);
  },
};
