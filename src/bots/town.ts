// How the computer players look after the people in their towns.
import { calmRules, moodReasons, moodTarget, planMonth, tryTo, type GameData, type GameState } from '../sim';

const USUAL = { hours: 'normal', meals: 'normal', daysOff: 'one' };

/** Chooses the town rules four times a year: rest when there are hands to spare, feasts when there is food to spare. */
export function careForTowns(data: GameData, s: GameState): void {
  if (s.month % 3 !== 0) return;
  for (const { id } of data.worlds) {
    const c = s.colonies[id];
    if (c.people === 0) continue;
    const as = { ...c, rules: { ...USUAL } };
    const rules = calmRules(data, { ...s, colonies: { ...s.colonies, [id]: as } }, id);
    const world = rules.worlds.find(w => w.id === id)!;
    const plan = planMonth(rules, as, s.month);
    const hands = Math.max(1, Math.min(c.people, plan.beds) * rules.settings.work.handsTimes);
    const spare = 1 - plan.jobs / hands;
    const { need, made, spareLocal } = plan.flows.food;
    const mood = moodTarget(moodReasons(rules, world, as, s.month, plan));
    const wanted = {
      hours: spare > 0.3 && mood < 72 ? 'short' : plan.idle.some(i => i.why === 'noWorkers') && mood > 66 ? 'long' : 'normal',
      meals: (made + spareLocal > need * 1.3 || world.supplyLine) && mood < 80 ? 'feasts' : 'normal',
      daysOff: spare > 0.15 ? 'two' : 'one',
    };
    for (const [rule, option] of Object.entries(wanted)) tryTo(data, s, { do: 'townRule', world: id, rule, option });
  }
}
