// Says in plain English why something is short, and why a game was lost.
import { monthName } from './calendar';
import { onOrIn, bodyOf, cargoOf, eventOf, goodOf } from './data';
import type { Colony, GameData, GameState, Good, World } from './types';
import type { Plan } from './colony';

const REASONS = { broken: 'were broken', noWorkers: 'had nobody to run them', noPower: 'had no power', stopped: 'were standing still', resting: 'were resting, as you asked', empty: 'had run out of fuel' };
/** How far back to look for the payments or the warning that began it. */
const LOOK_BACK = 60;
const THREE_YEARS = 36;

/** One or two sentences on why a colony is short of something this month. */
export function whyShort(data: GameData, s: GameState, world: World, c: Colony, plan: Plan, good: Good): string {
  const name = good.name.toLowerCase();
  const makes = (cargo: string) => !!cargoOf(data, cargo).makes && good.id in cargoOf(data, cargo).makes!;
  const makers = c.machines.filter(m => m.spot !== null && makes(m.cargo));
  const troubles = s.events.filter(e => eventOf(data, e.id).world === bodyOf(world)).map(e => eventOf(data, e.id).name.toLowerCase());
  const during = troubles.length ? ` There was a ${troubles.join(' and a ')} at the time.` : '';
  if (makers.length === 0) return `Nothing ${onOrIn(world)} was making ${name}, and the supplies from Earth were used up.${during}`;
  const stopped = plan.idle.filter(i => makes(i.machine.cargo) && i.why !== 'spare');
  if (stopped.length === 0) return `All ${makers.length} buildings that make ${name} were running, but they covered only ${Math.floor((100 * plan.flows[good.id].made) / plan.flows[good.id].need)}% of what was needed, and the store was empty.${during}`;
  const count = (why: keyof typeof REASONS) => stopped.filter(i => i.why === why).length;
  const list = (Object.keys(REASONS) as (keyof typeof REASONS)[]).filter(why => count(why) > 0).map(why => `${count(why)} ${REASONS[why]}`);
  let text = `Of the ${makers.length} buildings that make ${name}, ${list.join(' and ')}.${during}`;
  const power = data.goods.find(g => g.whenShort.rule === 'machinesStop');
  if (power && power !== good && count('noPower') > 0) text += ` ${whyShort(data, { ...s, events: [] }, world, c, plan, power)}`;
  return text;
}

/** The last time the player was told about this and went ahead. */
function lastWarning(data: GameData, s: GameState): string[] {
  const last = s.warnings.filter(w => w.month >= s.month - LOOK_BACK).pop();
  return last ? [`In ${monthName(data, last.month)}, ${last.text}`] : [];
}

export function whyColonyDied(data: GameData, s: GameState, world: World, c: Colony, plan: Plan, goodId: string, lastPeople: number): string[] {
  const good = goodOf(data, goodId);
  const since = s.month - (c.shortMonths[goodId] ?? 1) + 1;
  return [
    `The last ${lastPeople === 1 ? 'person' : `${lastPeople} people`} ran out of ${good.name.toLowerCase()}. They had been going short since ${monthName(data, since)}.`,
    whyShort(data, s, world, c, plan, good),
    ...lastWarning(data, s),
  ];
}

/** Where the money went. "offer" is what investors would still have given. */
export function whyBankrupt(data: GameData, s: GameState, months: number, offer: number): string[] {
  const recent = new Map<string, number>();
  for (const b of s.bigSpends) if (b.month > s.month - THREE_YEARS) recent.set(b.label, (recent.get(b.label) ?? 0) + b.amount);
  const biggest = [...recent].sort((a, b) => b[1] - a[1]).slice(0, 3);
  const costs = s.money.filter(l => l.amount < 0 && !recent.has(l.label)).sort((a, b) => a.amount - b.amount).slice(0, 2);
  const income = s.money.filter(l => l.kind === 'income').reduce((n, l) => n + l.amount, 0);
  const say = (x: number) => `$${Math.round(x)}M`;
  return [
    `Cash was below zero for ${months} months in a row.`,
    ...(biggest.length ? [`The biggest payments of the last three years were ${biggest.map(([label, n]) => `${label} (${say(n)})`).join(', ')}.`] : []),
    `In the last month you earned ${say(income)}${costs.length ? `, and the biggest bills were ${costs.map(l => `${l.label} (${say(-l.amount)})`).join(' and ')}` : ''}.`,
    ...(offer > 0 ? [`Investors would still have given you ${say(offer)} if you had asked.`] : []),
  ];
}
