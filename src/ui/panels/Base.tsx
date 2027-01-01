// Unpacking crates and looking at buildings: the card beside the map.
import { asBuilt, bearsAt, bestSpot, cargoOf, crates, landRows, monthName, perksAt, stillNeeds, whyNot, type Colony, type GameData, type GameState, type Idle, type Machine, type Plan, type SpotRule, type World, goesTo, midSentence, veinAt, warmthIf, worldOf } from '../../sim';
import { data } from '../data';
import { BuildingIcon } from '../scene/Building';
import { whyIdle } from '../scene/WorldMap';
import type { Play } from '../useGame';
import { StaffChoice, whyNoCrew, yardWaits } from './Staff';
import { FOR_EVER, noteOf, spotWords, whatItMakes, whatItNeeds } from '../words';

export interface Placing {
  machine: string;
  cargo: string;
}

const Perks = ({ rules, world }: { rules: SpotRule[]; world: World }) => (
  <ul className="perks">
    {rules.map(r => (
      <li key={r.words} className={r.bad ? 'bad' : ''}>{spotWords(r, world.id)}</li>
    ))}
  </ul>
);

/** On a train: whether land rolls by right beside this square. */
const outside = (world: World, spot: number): boolean => { const rows = landRows(world); const y = Math.floor(spot / world.map.wide); return rows.includes(y - 1) || rows.includes(y + 1); };

/** Buildings nearby that this one would help or harm. */
function neighbours(rules: GameData, world: World, game: GameState, placing: Placing, spot: number): SpotRule[] {
  const c = game.colonies[world.id];
  const others = { ...c, machines: c.machines.filter(m => m.id !== placing.machine) };
  const after = { ...others, machines: [...others.machines, { ...c.machines.find(m => m.id === placing.machine)!, spot }] };
  const out: SpotRule[] = [];
  for (const m of others.machines) {
    if (m.spot === null) continue;
    const before = perksAt(rules, world, others, m.cargo, m.spot);
    for (const r of perksAt(rules, world, after, m.cargo, m.spot)) {
      if (before.includes(r) || (m.cargo === placing.cargo && out.some(o => o.words.endsWith(spotWords(r, world.id))))) continue;
      out.push({ ...r, wordsOn: undefined, words: `Changes the ${cargoOf(data, m.cargo).name.toLowerCase()} next to it. ${spotWords(r, world.id)}` });
    }
  }
  return out;
}

export function CrateTray({ game, world, placing, choose }: { game: GameState; world: World; placing: Placing | null; choose: (p: Placing | null) => void }) {
  const waiting = crates(game.colonies[world.id]);
  if (waiting.length === 0) return null;
  const kinds = [...new Set(waiting.map(m => m.cargo))];
  return (
    <section className="card tray" aria-label="Crates to unpack">
      <h2>{waiting.length} {waiting.length === 1 ? 'crate' : 'crates'} to unpack</h2>
      <div className="kinds">
        {kinds.map(id => {
          const list = waiting.filter(m => m.cargo === id);
          const on = placing?.cargo === id && list.some(m => m.id === placing.machine);
          return (
            <button key={id} type="button" className={on ? 'kind on' : 'kind'} aria-pressed={on} onClick={() => choose(on ? null : { machine: list[0].id, cargo: id })}>
              <BuildingIcon kind={id} />
              <span>{cargoOf(data, id).name}</span>
              {list.length > 1 && <b className="count">{list.length}</b>}
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function PlaceCard({ play, world, rules, placing, spot, done, cancel, show }: { play: Play; world: World; rules: GameData; placing: Placing; spot: number | null; done: () => void; cancel: () => void; show: (spot: number) => void }) {
  const c = play.game.colonies[world.id];
  const item = cargoOf(rules, placing.cargo);
  const machine = c.machines.find(m => m.id === placing.machine);
  if (!machine) return null;
  const moving = machine.spot !== null;
  if (spot === null) {
    const best = bestSpot(rules, world, c, placing.cargo);
    return (
      <section className="card choice" aria-live="polite">
        <h2>Where should the {item.name.toLowerCase()} go?</h2>
        <p>{noteOf(item, world.id)} Tap a square to see what it does there.</p>
        <p className="key"><i className="good" /> gains something <i className="poor" /> loses something</p>
        <div className="row">
          {best !== null && <button type="button" className="btn quiet" onClick={() => show(best)}>Show me a good square</button>}
          <button type="button" className="btn quiet" onClick={cancel}>Not now</button>
        </div>
      </section>
    );
  }
  const others = { ...c, machines: c.machines.filter(m => m.id !== placing.machine) };
  const perks = perksAt(rules, world, others, placing.cargo, spot);
  const kind = asBuilt(rules, { cargo: placing.cargo, perks: perks.map(r => item.spots!.indexOf(r)).join() });
  // Special ground is scarce, so say who else could use it.
  const better = perks.some(r => r.on) ? [] : rules.cargo.filter(x => goesTo(x, world) && !stillNeeds(rules, play.game, x.needs) && x.spots?.some(r => r.on === c.map[spot] && !r.bad));
  const nearby = neighbours(rules, world, play.game, placing, spot);
  const hot = worldOf(rules, world.id);
  const action = { do: 'place' as const, world: world.id, machine: placing.machine, spot };
  const dug = item.digsVein ? c.dug[spot] ?? 0 : 0;
  const problem = whyNot(data, play.game, action);
  return (
    <section className="card choice" aria-live="polite">
      <h2>{item.name} here?</h2>
      <p className="groundkind">{data.terrain.find(t => t.id === c.map[spot])!.name}</p>
      {world.rolls && item.spots?.some(r => r.beside && Object.values(world.rolls!.ways).some(w => r.beside! in w.land)) && <p className="note">{outside(world, spot) ? 'The land beside it changes every month. This is what lies there today.' : 'It stands in the middle and never sees the land. The outer rows are better for it.'}</p>}
      {hot.heat && <WarmHere rules={rules} world={hot} c={c} cargo={placing.cargo} spot={spot} machine={placing.machine} />}
      {perks.length + nearby.length > 0 ? <Perks rules={[...perks, ...nearby]} world={world} /> : !hot.heat && <p>Nothing nearby helps it or harms it.</p>}
      {better.length > 0 && <p className="note">This ground suits {better.map(x => x.plural.toLowerCase()).join(' and ')} better. There is not much of it.</p>}
      <p className="makes">{whatItMakes(kind, world.id).join('. ') || noteOf(item, world.id)}</p>
      <p className="note">{whatItNeeds(kind)}</p>
      {dug > 0 && kind.digsVein!.lastsMonths < FOR_EVER && <p className="problem">Somebody has dug here before. {dug >= kind.digsVein!.lastsMonths ? 'The vein is empty.' : `It is good for only ${Math.round(kind.digsVein!.lastsMonths - dug)} more months.`}</p>}
      {problem && <p className="problem">{problem}</p>}
      <div className="row">
        <button type="button" className="btn" disabled={!!problem} onClick={() => { play.act(action); done(); }}>{moving ? 'Move it here' : 'Build here'}</button>
        <button type="button" className="btn quiet" onClick={cancel}>Cancel</button>
      </div>
      {moving && <p className="note">Moving takes {data.settings.moving.monthsOut} months. It stands still until then.</p>}
    </section>
  );
}

/** How warm a building is, or would be, on a square of frozen ground, and what it does to those beside it. */
function WarmHere({ rules, world, c, cargo, spot, machine, stands }: { rules: GameData; world: World; c: Colony; cargo: string; spot: number; machine: string; /** it stands there already, and has been sinking for so many months */ stands?: number }) {
  const { points, feels, ...near } = warmthIf(rules, world, c, cargo, spot, machine);
  const heat = world.heat!;
  const names = (list: string[]) => [...new Set(list.map(id => midSentence(data, cargoOf(data, id).name)))].join(', ');
  const left = Math.max(1, heat.sinksIn - (stands ?? 0));
  const kind = cargoOf(rules, cargo);
  const most = bearsAt(heat, c.map[spot]);
  return (
    <div className="warmhere">
      <p className={feels}><em>{points < 0 ? `\u2212${-points}` : points}</em><span><b>{feels === 'fine' ? 'Warm enough' : feels === 'frozen' ? 'Too cold' : 'Too warm'}</b><small>{feels === 'fine' ? (kind.hardy ? `It stands any cold. Good up to ${most}` : `Good from ${heat.cold} to ${most}`) : feels === 'frozen' ? (kind.beds ? 'People freeze in their beds' : 'It freezes and stands still') : `The ground melts. Gone in ${left} ${left === 1 ? 'month' : 'months'}`}</small></span></p>
      {stands === undefined && <>
        {near.melting.length > 0 && <p className="problem">Too warm then: {names(near.melting)}.</p>}
        {near.frozen.length > 0 && <p className="problem">Freezes then: {names(near.frozen)}.</p>}
        {near.thawed.length > 0 && <p className="good">No longer frozen: {names(near.thawed)}.</p>}
        {near.cooled.length > 0 && <p className="good">No longer sinks: {names(near.cooled)}.</p>}
      </>}
    </div>
  );
}

/** Everything this town can make for itself, without a ship. */
export function MakeList({ play, world, rules, material }: { play: Play; world: World; rules: GameData; material: string }) {
  const s = play.game;
  const have = Math.floor(s.colonies[world.id].materials[material]);
  const kinds = rules.cargo.filter(x => x.kit && goesTo(x, world) && (!x.scouts || s.colonies[world.id].land.length > 0) && !stillNeeds(rules, s, x.needs));
  return (
    <>
      <h3>Make a building here</h3>
      <p className="note">You have {have} t of {data.materials.find(m => m.id === material)!.name.toLowerCase()}. It costs no money, and waits in a crate until you place it.</p>
      <div className="kinds homemade">
        {kinds.map(x => {
          const problem = whyNot(data, s, { do: 'make', world: world.id, cargo: x.id });
          return (
            <button key={x.id} type="button" className="kind" disabled={!!problem} title={problem ?? noteOf(x, world.id)} onClick={() => play.act({ do: 'make', world: world.id, cargo: x.id })}>
              <BuildingIcon kind={x.id} />
              <span>{x.name}</span>
              <b className="count">{x.tonnes} t</b>
            </button>
          );
        })}
      </div>
    </>
  );
}

export function BuildingCard({ play, world, rules, plan, machine, why, move, close, sky }: { /** opens the map of the solar system */ sky: () => void; play: Play; world: World; rules: GameData; plan: Plan; machine: Machine; why: Idle | undefined; move: () => void; close: () => void }) {
  const s = play.game;
  const c = s.colonies[world.id];
  const kind = asBuilt(rules, machine);
  const perks = perksAt(rules, world, { ...c, machines: c.machines.filter(m => m.id !== machine.id) }, machine.cargo, machine.spot!);
  const packIt = { do: 'pack' as const, world: world.id, machine: machine.id };
  const vein = veinAt(rules, c, machine);
  const wears = kind.wearsOutAfterMonths ? machine.arrived + kind.wearsOutAfterMonths : null;
  return (
    <section className="card choice">
      <header>
        <h2>{kind.name}</h2>
        <button type="button" className="close" aria-label="Close" onClick={close}>&times;</button>
      </header>
      <p className="makes">{whatItMakes(kind, world.id).join('. ') || noteOf(kind, world.id)}</p>
      <p className="note">{whatItNeeds(kind)}</p>
      {why && (why === 'resting' || why === 'spare' ? (
        <p className="note">{why === 'spare' && kind.port ? yardWaits(s) : `It is ${whyIdle(why, machine.cargo, c)}.`}</p>
      ) : (
        <p className="problem">
          {machine.repair
            ? machine.repair.tonnes > 0 ? `Broken. It waits for ${machine.repair.tonnes} t of spare parts${!world.supplyLine ? '.' : s.cash > 0 ? '. The next supply ship brings them.' : '. No supply ship comes while your cash is below zero.'}` : `Broken. Working again in ${machine.repair.months} ${machine.repair.months === 1 ? 'month' : 'months'}.`
            : why === 'stopped' ? `Standing still until ${monthName(data, machine.outUntil)}.` : why === 'noWorkers' ? whyNoCrew(rules, s, world, plan, kind) : `It is ${whyIdle(why, machine.cargo, c)}.`}
        </p>
      ))}
      {world.heat && machine.spot !== null && <WarmHere rules={rules} world={worldOf(rules, world.id)} c={c} cargo={machine.cargo} spot={machine.spot} machine={machine.id} stands={c.heat?.sunk[machine.id] ?? 0} />}
      <StaffChoice play={play} world={world} kind={kind} machine={machine} />
      {perks.length > 0 && <Perks rules={perks} world={world} />}
      {kind.builds && <MakeList play={play} world={world} rules={rules} material={kind.builds} />}
      {(kind.explores || kind.docks) && <button type="button" className="btn" onClick={sky}>Choose a new world</button>}
      {vein && vein.of < FOR_EVER && <div className="veinleft"><span className="bar tall" aria-hidden="true"><i style={{ width: `${Math.round(100 * (1 - vein.used / vein.of))}%` }} /></span><p className={vein.used >= vein.of ? 'problem' : 'note'}>{vein.used >= vein.of ? 'The vein is empty. Move the mine to fresh ground.' : `The vein lasts ${vein.of - vein.used} more months of digging.`}</p></div>}
      {wears !== null && <p className="note">Worn out in {monthName(data, wears)}. Only a ship can replace it.</p>}
      <div className="row">
        <button type="button" className="btn quiet" onClick={move}>Move it</button>
        {s.towns.length > 0 && !world.supplyLine && !kind.wearsOutAfterMonths && !whyNot(data, s, packIt) && <button type="button" className="btn quiet" onClick={() => { play.act(packIt); close(); }}>Pack it for another town</button>}
      </div>
    </section>
  );
}
