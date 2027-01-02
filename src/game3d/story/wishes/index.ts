// The blue lamps: things that one may do, or not. Each has a file of its own. One is done once, and something of it stays in the town for ever.
import type { Line, Scene } from '../../flow';
import type { Play } from '../../play';
import { BLUE, fulfil } from '../../rules/game';
import { keep } from '../home';
import { asks, type Deed } from '../roam';
import { lines, words } from '../words';
import { flagDeeds } from './flags';
import { takeAway } from './left';

export interface Wish {
  /** Tells whether it was done. If not, the lamp stays. */
  go: (p: Play) => Scene<boolean>;
  /** where it begins, if nobody holds a lamp for it */
  at?: (p: Play) => { x: number; z: number; y?: number; says: string; r?: number; lamp?: 'blue' } | null;
  /** it may be done again and again */
  again?: boolean;
  /** not now */
  off?: (p: Play) => boolean;
  /** who holds the lamp and what they say, when the story went another way than usual */
  told?: (p: Play) => { lamp?: string; begin?: Line[] } | null;
  /** what stays of it. Called behind every curtain once it is done */
  stays?: (p: Play) => void;
  /** it is there from the beginning, done or not */
  always?: (p: Play) => void;
}
const files = import.meta.glob<{ wish: Wish }>('./*.ts', { eager: true });
export const WISHES: Record<string, Wish> = Object.fromEntries(Object.entries(files).filter(([, f]) => f.wish).map(([name, f]) => [name.slice(2, -3), f.wish]));

/** Two lamps at most, in the order of the days. What cannot be done now makes room for the next one. */
function openNow(p: Play): string[] {
  const g = p.game!;
  return BLUE.filter(w => w.day <= g.day && !g.wishes.includes(w.id) && WISHES[w.id] && !WISHES[w.id].off?.(p)).slice(0, 2).map(w => w.id);
}
/** The blue lamps that are lit today. */
export function wishDeeds(p: Play): Deed[] {
  const g = p.game;
  if (!g || p.busyWish) return [];
  const open = openNow(p);
  const deeds = Object.entries(WISHES).flatMap(([id, wish]): Deed[] => {
    const told = { ...words.wishes[id], ...wish.told?.(p) };
    const isOpen = open.includes(id) || (wish.again && g.wishes.includes(id)) || (wish.at && !told.lamp);
    if (!isOpen || wish.off?.(p)) return [];
    const go = function* (): Scene {
      p.busyWish = true;
      if (!g.wishes.includes(id)) yield* p.say(lines(p, told.begin));
      const did = yield* wish.go(p);
      p.busyWish = false;
      if (!did) return;
      p.game = fulfil(p.game!, id);
      keep(p);
    };
    const place = wish.at?.(p);
    if (place) return [{ id: `wish:${id}`, r: 3.4, ...place, go }];
    if (!told.lamp || !p.world.person(told.lamp).model.visible) return [];
    return [asks(p, told.lamp, go, { lamp: 'blue', last: false, id: `wish:${id}` })];
  });
  return [...deeds, ...flagDeeds(p)];
}

/** What the wishes have left behind in the town, put there again. */
export function showWishes(p: Play) {
  takeAway();
  for (const [id, wish] of Object.entries(WISHES)) {
    wish.always?.(p);
    if (p.game?.wishes.includes(id)) wish.stays?.(p);
  }
}
