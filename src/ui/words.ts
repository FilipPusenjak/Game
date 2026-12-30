// How numbers from the rules are said on the screen.
import { asBuilt, gameData as data, type Cargo, type GameData, type Machine } from '../sim';

const round = (x: number) => (Math.abs(x) >= 10 ? Math.round(x) : Math.round(x * 10) / 10);

/** What a building does where it stands, such as "Feeds 25 people". */
export function whatItMakes(kind: Cargo): string[] {
  const out = data.goods.filter(g => kind.makes?.[g.id]).map(g => g.says.replace('#', String(round(kind.makes![g.id]))));
  if (kind.beds) out.push(`Beds for ${kind.beds} people`);
  if (kind.earnsMillions) out.push(`Earns $${kind.earnsMillions}M a month`);
  return out;
}

/** What it needs to do that. */
export function whatItNeeds(kind: Cargo): string {
  const out = [];
  if (kind.workers) out.push(`${kind.workers} ${kind.workers === 1 ? 'worker' : 'workers'}`);
  if (kind.powerKw) out.push(`${kind.powerKw} kW`);
  return out.length ? `Needs ${out.join(' and ')}` : '';
}

export const built = (rules: GameData, m: Machine) => asBuilt(rules, m);
