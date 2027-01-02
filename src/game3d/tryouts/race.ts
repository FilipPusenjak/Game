// The race: at once, and driven by somebody with slow hands who presses real keys.
import type { Scene } from '../flow';
import { Racing } from '../modes/racing';
import type { Play } from '../play';
import { olga, type Hands } from '../rules/race';
import { race, toTheMirror } from '../story/moments/race';
import { setUp } from '../story/home';
import { WISHES } from '../story/wishes';
import { gameOn } from './chapter';

export const tryouts: Record<string, (p: Play) => Scene> = {
  *race(p) { ready(p); yield* race(p); p.toTitle(); },
  /** from the rover beside the town */
  *raceWay(p) { ready(p); yield* toTheMirror(p); yield* race(p); p.toTitle(); },
  *raceKeys(p) { ready(p); p.aside(slowHands(p)); yield* race(p); p.toTitle(); },
  *junsDesk(p) { ready(p); yield* WISHES.simulator.go(p); p.toTitle(); },
};
/** "?town=3#try=junsDesk": other towns look quite different. "?bare": one without a mast and without a canteen. */
function ready(p: Play) {
  p.game = gameOn(8, {}, Number(/town=(\d+)/.exec(location.search)?.[1] ?? 5));
  if (location.search.includes('bare')) p.game = { ...p.game, town: p.game.town.filter(s => !['radioMast', 'canteen', 'bellTower'].includes(s.id)) };
  p.keeps = false;
  setUp(p);
}
/** Sees everything 0.3 seconds late, and knows only "pressed" and "not pressed". */
function* slowHands(p: Play): Scene {
  const old: Hands[] = [];
  const held = new Set<string>();
  const key = (code: string, on: boolean) => {
    if (held.has(code) === on) return;
    if (on) held.add(code); else held.delete(code);
    window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code }));
  };
  for (;;) {
    const m = p.mode;
    if (m instanceof Racing) {
      const r = m.racer;
      const comes = old.reduce((a, h) => a + h.turn, 0) / 60;
      const h = olga({ ...r, way: r.way + comes * 0.9 + (r.drift ? 0 : Math.atan2(Math.sin(r.nose - r.way), Math.cos(r.nose - r.way))) * 0.6, s: r.s + r.speed * 0.15 }, m.round % 2);
      old.push({ gas: 1, turn: Math.abs(h.turn) > 0.4 ? Math.sign(h.turn) : 0, hold: h.hold });
      const now = old.length > 18 ? old.shift()! : { gas: 1, turn: 0, hold: false };
      key('KeyW', true);
      key('KeyA', now.turn > 0);
      key('KeyD', now.turn < 0);
      key('Space', now.hold);
    } else for (const c of [...held]) key(c, false);
    yield 0;
    yield 1 / 60;
  }
}
