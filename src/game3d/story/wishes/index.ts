// The blue lamps: things that one may do, or not. Each has a file of its own. One is done once, and something of it stays in the town for ever.
import type { Scene } from '../../flow';
import type { Play } from '../../play';
import { fulfil, openWishes } from '../../rules/game';
import { keep } from '../home';
import { asks, type Deed } from '../roam';
import { lines, words } from '../words';

export interface Wish {
  /** Tells whether it was done. If not, the lamp stays. */
  go: (p: Play) => Scene<boolean>;
  /** where it begins, if nobody holds a lamp for it */
  at?: (p: Play) => { x: number; z: number; y?: number; says: string; r?: number; lamp?: 'blue' } | null;
  /** it may be done again and again */
  again?: boolean;
  /** not now */
  off?: (p: Play) => boolean;
}
const files = import.meta.glob<{ wish: Wish }>('./*.ts', { eager: true });
export const WISHES: Record<string, Wish> = Object.fromEntries(Object.entries(files).filter(([, f]) => f.wish).map(([name, f]) => [name.slice(2, -3), f.wish]));

/** The blue lamps that are lit today. */
export function wishDeeds(p: Play): Deed[] {
  const g = p.game;
  if (!g || p.busyWish) return [];
  const open = openWishes(g);
  return Object.entries(WISHES).flatMap(([id, wish]): Deed[] => {
    const told = words.wishes[id];
    const isOpen = open.includes(id) || (wish.again && g.wishes.includes(id)) || (wish.at && !told?.lamp);
    if (!isOpen || wish.off?.(p)) return [];
    const go = function* (): Scene {
      p.busyWish = true;
      if (!g.wishes.includes(id)) yield* p.say(lines(p, told?.begin));
      const did = yield* wish.go(p);
      p.busyWish = false;
      if (did) {
        p.game = fulfil(p.game!, id);
        keep(p);
      }
    };
    const place = wish.at?.(p);
    if (place) return [{ id: `wish:${id}`, r: 3.4, ...place, go }];
    if (!told?.lamp || !p.world.person(told.lamp).model.visible) return [];
    return [asks(p, told.lamp, go, { lamp: 'blue', last: false, id: `wish:${id}` })];
  });
}
