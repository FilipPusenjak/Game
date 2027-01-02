// A room to listen in: 1 to 9 and 0 play the music, letters make the short sounds. With Shift a letter makes its second one.
import { ding, layers, tune, type NoiseName, type TuneName } from '../music';
import { Mode, type Shot } from '../modes/mode';
import { Orbit } from '../modes/orbit';
import type { Play } from '../play';
import type { Hum } from '../sound';
import { speak } from '../sound';
import { afternoon } from './first';

const TUNES: [string, TuneName | null][] = [
  ['1', 'title'], ['2', 'landing'], ['3', 'town'], ['4', 'night'], ['5', 'drive'], ['6', 'danger'], ['7', 'storm'], ['8', 'cave'], ['9', 'race'],
  ['shift 1', 'dark'], ['shift 2', 'birth'], ['shift 3', 'quiet'], ['shift 4', 'feast'], ['shift 5', 'home'], ['0', null],
];
const LETTERS: Record<string, [NoiseName, NoiseName?]> = {
  A: ['allIn'], B: ['bell', 'supper'], C: ['cry', 'crack'], D: ['door', 'dig'], E: ['hen', 'henCatch'], F: ['phone', 'fuse'], G: ['golden', 'glow'],
  H: ['hiss', 'hatch'], I: ['breathIn', 'breathOut'], J: ['jump', 'land'], K: ['knock', 'boost'], L: ['lampOn', 'lampOff'], M: ['morning', 'nothing'], N: ['lantern', 'spark'],
  O: ['rope', 'oops'], Q: ['plug', 'sleep'], R: ['present', 'paper'], S: ['step', 'stone'], T: ['patch', 'thump'], U: ['hook', 'unhook'], V: ['ship', 'slide'],
  W: ['win', 'sweep'], X: ['thunder', 'splash'], Y: ['yard', 'soup'], Z: ['drop', 'gate'],
};
const LASTING: [string, Hum][] = [
  ['silence', {}], ['ship', { fire: 1 }], ['rover', { motor: 1, turns: 0.6 }], ['rover with a load', { motor: 1, turns: 0.45, load: 1, rope: 0.8 }], ['wind', { wind: 0.35 }], ['storm', { wind: 1 }],
  ['helmet', { helmet: 1, wind: 0.3, tired: 0.5 }], ['leak', { leak: 1, helmet: 1 }], ['stones on the roof', { stones: 0.7 }], ['the long table', { people: 1, pot: 1 }], ['the ground breathes', { breath: 1 }],
];
const SPEAKERS: [string, string][] = [
  ['uma', 'Eight. And the pilot is in the ship.'], ['tom', 'Soup, everybody. Have you eaten?'], ['vane', 'Darling, I was here first.'], ['aunt', 'Who is there? I was only resting.'], ['pip', 'Did you see that? Did you?'],
  ['lotte', 'Is that the hen, or is it dinner?'], ['percival', 'Good evening. It is rather dusty.'], ['biscuit', 'I can feel my toes again.'], ['computer', 'Landing computer ready. Almost.'], ['bo', 'I can carry that.'],
  ['irma', 'In my day we had gravity.'], ['clem', '... Hm. No.'], ['young', 'Is it the ring with the lamps?'], ['child', 'More!'], ['hen', 'Bock.'],
];

class Listening extends Mode {
  private orbit = new Orbit(2.2, 0.35, 90, { x: 2, z: -4 }, 4);
  private board = document.createElement('pre');
  private playing = 'nothing';
  private last = '';
  private many = 1;
  private hums = 0;
  private who = -1;
  begin() {
    this.board.style.cssText = 'position:fixed;left:16px;top:60px;margin:0;padding:14px 18px;border-radius:14px;background:#fff8ecdd;color:#3a2a22;font:12px/1.55 ui-monospace,monospace;pointer-events:none;z-index:9';
    document.body.append(this.board);
    this.write();
  }
  end() { this.board.remove(); tune(null); layers(1); }
  private write() {
    const two = (a: [string, string][]) => a.map(([k, v]) => `${k.padEnd(8)}${v}`);
    const letters = Object.entries(LETTERS).map(([k, [a, b]]) => [k, b ? `${a}, ${b}` : a] as [string, string]);
    const left = [...two(TUNES.map(([k, v]) => [k, v ?? 'no music'])), '', `layers  ${Math.round(this.many * 100)}%  (up, down)`, `lasting ${LASTING[this.hums][0]}  (right, left)`, `speaks  ${this.who < 0 ? 'nobody' : SPEAKERS[this.who][0]}  (Enter)`];
    const right = two(letters);
    this.board.textContent = `Music: ${this.playing}   Sound: ${this.last}\n\n${right.map((r, i) => (left[i] ?? '').padEnd(36) + r).join('\n')}`;
  }
  move(): Hum {
    const [name, h] = LASTING[this.hums];
    // The ground needs a clock of its own: four seconds in, five seconds out, and a rest.
    const p = this.t % 11;
    return name === 'the ground breathes' ? { breath: p < 4 ? -Math.sin((p / 4) * Math.PI) * 0.8 : p < 9 ? Math.sin(((p - 4) / 5) * Math.PI) : 0 } : h;
  }
  shoot(shot: Shot) { this.orbit.shoot(shot, this.w); this.orbit.yaw += 0.0004; }
  press(code: string) {
    const shift = this.hands.is('ShiftLeft', 'ShiftRight');
    const digit = /^Digit(\d)$/.exec(code)?.[1];
    const key = /^Key([A-Z])$/.exec(code)?.[1];
    if (digit) {
      const t = TUNES.find(([k]) => k === (shift ? `shift ${digit}` : digit));
      if (t) { tune(t[1]); this.playing = t[1] ?? 'nothing'; }
    } else if (key && LETTERS[key]) {
      const name = LETTERS[key][shift ? 1 : 0] ?? LETTERS[key][0];
      ding(name);
      this.last = name;
    } else if (code === 'ArrowUp' || code === 'ArrowDown') {
      this.many = Math.min(1, Math.max(0, Math.round((this.many + (code === 'ArrowUp' ? 0.1 : -0.1)) * 10) / 10));
      layers(this.many);
    } else if (code === 'ArrowRight' || code === 'ArrowLeft') this.hums = (this.hums + (code === 'ArrowRight' ? 1 : LASTING.length - 1)) % LASTING.length;
    else if (code === 'Enter') { this.who = (this.who + 1) % SPEAKERS.length; speak(...SPEAKERS[this.who]); }
    this.write();
  }
  goal() { return 'Click once, then press the keys'; }
}
export const tryouts = {
  *sounds(p: Play) {
    afternoon(p);
    yield* p.play(new Listening(p));
  },
};
