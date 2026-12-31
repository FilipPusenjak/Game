// How the computer players lead the teams in an emergency.
import { bestOrder, tryTo, type GameData, type GameState } from '../sim';

export function answerAlarm(data: GameData, s: GameState, careless: boolean): void {
  if (careless) tryTo(data, s, { do: 'handOver' });
  for (let i = 0; i < 200 && s.alarm; i++) {
    if (s.alarm.teams > 0 && tryTo(data, s, { do: 'order', ...bestOrder(data, s) })) continue;
    tryTo(data, s, { do: 'nextHour' });
  }
}
