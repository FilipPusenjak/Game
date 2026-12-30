// Dust storms, crop disease and anything else in events.json. Each can strike a
// world at most once between two windows, in a month that luck picks.
import { monthName } from './calendar';
import { met } from './conditions';
import { eventOf, worldOf } from './data';
import { happens, wholeNumber } from './luck';
import { tell } from './news';
import type { GameData, GameState } from './types';

export function runEvents(data: GameData, s: GameState): void {
  for (const e of s.events) {
    if (e.ends <= s.month) {
      const kind = eventOf(data, e.id);
      tell(s, 'good', `${kind.name} over`, kind.over, true);
    }
  }
  s.events = s.events.filter(e => e.ends > s.month);

  for (const kind of data.events) {
    const { firstMonth, everyMonths } = worldOf(data, kind.world).windows;
    const gap = Math.floor((s.month - firstMonth) / everyMonths);
    const gapStarts = firstMonth + gap * everyMonths;
    const strikes = gapStarts + wholeNumber(1, Math.max(1, everyMonths - 1), s.luck, 'eventMonth', gapStarts, kind.id);
    if (s.month !== strikes || !met(s, kind.needs) || !happens(kind.percentEachGap, s.luck, 'event', gapStarts, kind.id)) continue;
    if (s.events.some(e => e.id === kind.id)) continue;
    const ends = s.month + wholeNumber(kind.monthsLow, kind.monthsHigh, s.luck, 'eventLength', gapStarts, kind.id);
    s.events.push({ id: kind.id, ends });
    tell(s, 'bad', `${kind.name} on ${worldOf(data, kind.world).name}`, `${kind.note} It should be over by ${monthName(data, ends)}.`, true);
  }
}
