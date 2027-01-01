// How numbers from the rules are said on the screen.
import { asBuilt, bodyOf, type Cargo, type GameData, type Machine, type SpotRule } from '../sim';
import { data } from './data';

const round = (x: number) => (Math.abs(x) >= 10 ? Math.round(x) : Math.round(x * 10) / 10);

/** The world that a town stands on. What is true on a world is true in all its towns. */
export const bodyId = (id: string): string => {
  const world = data.worlds.find(w => w.id === id);
  return world ? bodyOf(world) : id;
};
/** What a building is, on this world. Some things are not true everywhere: only Mars has dust storms. */
export const noteOf = (kind: Cargo, world: string): string => kind.noteOn?.[bodyId(world)] ?? kind.note;
/** What a square does for a building, in the words of this world. */
export const spotWords = (r: SpotRule, world: string): string => r.wordsOn?.[bodyId(world)] ?? r.words;

/** A vein that lasts longer than this, in months, never runs out. */
export const FOR_EVER = 1200;

/** What a building does where it stands, such as "Feeds 25 people". */
export function whatItMakes(kind: Cargo, world: string): string[] {
  const out = data.goods.filter(g => kind.makes?.[g.id]).map(g => g.says.replace('#', String(round(kind.makes![g.id]))));
  const material = (id: string) => data.materials.find(m => m.id === id)!.name.toLowerCase();
  const used = Object.entries(kind.usesUp ?? {}).map(([id, n]) => `${round(n)} t of ${material(id)}`);
  for (const [id, n] of Object.entries(kind.digs ?? {})) out.push(used.length ? `Turns ${used.join(' and ')} into ${round(n)} t of ${material(id)} a month` : `Brings in ${round(n)} t of ${material(id)} a month`);
  if (kind.digsVein) {
    // What lies below depends on the town. Before a town is known, only the time is.
    const { vein } = data.worlds.find(w => w.id === world) ?? {};
    const { times, lastsMonths } = kind.digsVein;
    if (vein) out.push(`Digs ${round(vein.tonnes * times)} t of ${material(vein.of)} a month, for ${lastsMonths > FOR_EVER ? 'ever' : `${round(lastsMonths / 12)} years`}`);
  }
  if (kind.docks) out.push('Looks after one explorer at a time');
  if (kind.burns) out.push(`Uses ${Object.entries(kind.burns).map(([id, n]) => `${n} t of ${material(id)}`).join(' and ')} a month`);
  if (kind.port) out.push(`Builds ${kind.port.each === 1 ? 'one ship' : `${kind.port.each} ships`} for every window, ${kind.port.each === 1 ? 'out of' : 'each out of'} ${Object.entries(kind.port.uses).map(([id, n]) => `${n} t of ${material(id)}`).join(' and ')}`);
  if (kind.throws) out.push(`Throws ${Object.entries(kind.throws.brings).map(([id, n]) => { const g = data.goods.find(x => x.id === id)!; return g.unit === 't' ? `${n} t of ${g.name.toLowerCase()}` : `${g.name.toLowerCase()} for ${n} people`; }).join(' and ')} to ${data.worlds[0].name} every month, out of ${Object.entries(kind.throws.uses).map(([id, n]) => `${n} t of ${material(id)}`).join(' and ')}`);
  out.push(...(kind.saysOn?.[bodyId(world)] ?? kind.says ?? []));
  if (kind.scouts) out.push('Goes out to explore');
  if (kind.teams) out.push('One more team in an emergency');
  if (kind.cheers) out.push(`Lifts the mood of ${kind.cheers.people} people by ${Math.round(kind.cheers.points)}`);
  if (kind.beams) out.push(`Sends ${round(kind.beams)} kW of light to your other towns`);
  if (kind.thinks) out.push(`Brings ${round(kind.thinks)} science a month`);
  if (kind.beds) out.push(`Beds for ${kind.beds} people`);
  if (kind.guestBeds) out.push(`Beds for ${kind.guestBeds} people on holiday`);
  if (kind.lifts) out.push(`Carries ${round(kind.lifts)} t at the usual height`);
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
