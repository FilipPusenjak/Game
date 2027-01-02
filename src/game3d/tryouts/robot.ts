// A robot that plays the whole chapter to test it. A script calls it a few times a second. It presses only what a player could press.
import { Building } from '../modes/building';
import { Driving } from '../modes/driving';
import { Walking } from '../modes/walking';
import type { Play } from '../play';
import { boxesLeft } from '../story/bench';

const lampOf = (m: Walking | Driving) => m.trip.things?.().find(t => t.lamp === 'orange' && !t.off) ?? null;

const helped = new WeakSet<Building>();
const rounds = new WeakMap<object, number>();
/** pick: which answer it gives when somebody asks, 0 for the first. */
export function robot(p: Play, pick = 0) {
  p.robot = true;
  const { talk, mode } = p;
  if (p.page) {
    // Something one could do for ever, such as Jun's simulator, is done twice.
    const quit = p.page.buttons.find(b => b.id === 'quit');
    if (!quit) return p.turn(p.page.buttons[0].id);
    const done = rounds.get(p.game ?? p) ?? 0;
    rounds.set(p.game ?? p, done > 2 ? 0 : done + 1);
    return p.turn(done > 2 ? quit.id : p.page.buttons[0].id);
  }
  if (talk.queue.length) { p.next(); p.next(); return; }
  if (talk.choices) return p.choose(talk.choices[pick % talk.choices.length].id);
  if (p.hurry === 'may') p.skip();
  if (mode.answer !== null) return;
  if (mode instanceof Building) {
    const c = mode.card() as { helper: boolean; uma: boolean; ready: boolean };
    const waits = p.game && (p.game.waiting.length > 0 || (p.game.bench !== null && boxesLeft(p)));
    if (!c.uma && c.ready && !waits) mode.finish();
    // On the first day one press puts down the whole town.
    else if (c.helper && !(helped.has(mode) && !p.game)) { helped.add(mode); mode.helper(); }
    return;
  }
  const card = mode.card() as { kind?: string; pilot?: boolean | null; rover?: boolean } | null;
  if (card?.pilot === false) p.togglePilot();
  // One key to press, and nobody who would do it instead.
  if (card?.kind === 'press' && card.pilot === null) mode.press('KeyE');
  if (mode instanceof Walking) {
    const lamp = lampOf(mode);
    if (card?.rover && lamp && (lamp.id === 'rover' || Math.hypot(lamp.x - p.world.me.x, lamp.z - p.world.me.z) > 90)) mode.press('KeyF');
    else if (mode.hint()) mode.press('KeyE');
    return;
  }
  if (mode instanceof Driving) {
    const lamp = lampOf(mode);
    if (lamp && !lamp.sign && Math.hypot(lamp.x - p.world.r.x, lamp.z - p.world.r.z) < 16) mode.press('KeyF');
    return;
  }
  // Any other moment says by itself what the key is good for.
  if (mode.hint()) mode.press('KeyE');
}
if (typeof window !== 'undefined') (window as unknown as { robot: typeof robot }).robot = robot;
