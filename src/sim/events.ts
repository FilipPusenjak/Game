// Dust storms, crop disease and anything else in events.json. Each can strike a
// world at most once between two windows, in a month that luck picks.
import { monthName } from './calendar';
import { met, placesOn } from './conditions';
import { eventOf, worldOf } from './data';
import { happens, wholeNumber } from './luck';
import { standing } from './map';
import { tell } from './news';
import { watchedBy } from './satellites';
import { withoutTowns } from './towns';
import type { GameData, GameState } from './types';

export function runEvents(data: GameData, s: GameState): void {
  for (const e of s.events) {
    if (e.ends <= s.month) {
      const kind = eventOf(data, e.id);
      tell(s, 'good', `${kind.name} over`, kind.over, false);
    }
  }
  s.events = s.events.filter(e => e.ends > s.month);

  for (const kind of data.events) {
    const { firstMonth, everyMonths } = worldOf(withoutTowns(data), kind.world).windows; // as they always were, also when ships can leave more often
    const gap = Math.floor((s.month - firstMonth) / everyMonths);
    const gapStarts = firstMonth + gap * everyMonths;
    const strikes = gapStarts + wholeNumber(1, Math.max(1, everyMonths - 1), s.luck, 'eventMonth', gapStarts, kind.id);
    if (s.month !== strikes || !met(s, kind.needs) || !happens(kind.percentEachGap, s.luck, 'event', gapStarts, kind.id)) continue;
    if (s.events.some(e => e.id === kind.id)) continue;
    const ends = s.month + wholeNumber(kind.monthsLow, kind.monthsHigh, s.luck, 'eventLength', gapStarts, kind.id);
    if (kind.hits) {
      const { cargo } = kind.hits;
      const list = placesOn(s, kind.world).flatMap(id => standing(s.colonies[id])).filter(m => m.cargo === cargo);
      const first = list[wholeNumber(0, list.length - 1, s.luck, 'eventHits', gapStarts, kind.id)];
      if (!first) continue;
      first.hitBy = kind.id;
      first.outUntil = ends;
    }
    s.events.push({ id: kind.id, ends });
    tell(s, 'bad', `${kind.name} on ${worldOf(data, kind.world).name}`, `${kind.ifWatched && watchedBy(data, s, kind.ifWatched.by) ? kind.ifWatched.note : kind.note} It should be over by ${monthName(data, ends)}.`, false);
  }
}
