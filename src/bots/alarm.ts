// How the computer players lead the teams in an emergency.
import { builtOn, emergencyOf, threatened, troubled, tryTo, type GameData, type GameState, type Order } from '../sim';

/** Gets people out while there is time, then stops what can be stopped at once, and thinks of the neighbours. */
export function answerAlarm(data: GameData, s: GameState, careless: boolean): void {
  if (careless) tryTo(data, s, { do: 'handOver' });
  for (let i = 0; i < 200 && s.alarm; i++) {
    const a = s.alarm;
    const e = emergencyOf(data, a.id);
    if (a.teams < 1) {
      tryTo(data, s, { do: 'nextHour' });
      continue;
    }
    const taken = builtOn(data, s, a.world);
    let best: { spot: number; order: Order; worth: number } | null = null;
    const offer = (spot: number, order: Order, worth: number) => {
      if (!best || worth > best.worth) best = { spot, order, worth };
    };
    const danger = (spots: typeof a.at) => [...threatened(data, { ...a, at: spots }, taken).values()].reduce((n, x) => n + x, 0) / 100;
    const now = danger(a.at);
    for (const spot of troubled(a)) {
      const x = a.at[spot];
      const { [spot]: _, ...others } = a.at;
      const saves = now - danger(others);
      const hoursLeft = e.wrecks ? 3 - x.strength : 9;
      if (x.trapped > 0) offer(spot, 'rescue', x.trapped * (x.strength === 3 ? 12 : x.strength === 2 ? 5 : 1));
      if (x.trapped === 0 && e.sealNote) offer(spot, 'seal', x.strength === 3 ? 4 + saves * 5 : -1);
      offer(spot, 'fight', x.strength === 1 ? 5 + saves * 6 : x.strength <= a.teams ? 4.5 + saves * 5 - x.strength : hoursLeft === 0 ? 1 : 2 + saves * 2);
    }
    const { spot, order } = best!;
    if (!tryTo(data, s, { do: 'order', spot, order })) tryTo(data, s, { do: 'nextHour' });
  }
}
