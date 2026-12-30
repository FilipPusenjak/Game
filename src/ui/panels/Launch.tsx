// Loading rockets for the open window. Food and spare parts pack themselves.
import { useMemo } from 'react';
import {
  bedsFor, cargoFor, crewAt, flawOf, cargoOf, gameData as data, designOf, forecast, freePads, loadTonnes, monthName, nextWindow, outlookAfter, packSupplies, peopleIn, planPrice, rocketStats, rulesFor, whyNot, whyNotShip, worstLoss,
  type Cover, type GameData, type Load, type ShipPlan, type World,
} from '../../sim';
import { BuildingIcon } from '../scene/Building';
import { Face } from '../scene/Face';
import { talents } from './Crew';
import { RocketPicture } from '../scene/Rocket';
import { money, Panel, Stepper } from '../parts';
import type { Play } from '../useGame';

export interface Draft {
  month: number;
  cover: Cover;
  ships: ShipPlan[];
}
export const freshDraft = (month: number): Draft => ({ month, cover: 'afterNext', ships: [{ design: 1, load: {} }] });

export function Launch({ play, world, draft, setDraft, close }: { play: Play; world: World; draft: Draft; setDraft: (d: Draft) => void; close: () => void }) {
  const s = play.game;
  const rules = rulesFor(data, s, world.id);
  const pads = freePads(s).length;
  const filled = draft.ships.some(x => Object.values(x.load).some(n => n > 0));
  const packed = useMemo(() => packSupplies(rules, s, world, draft.ships, draft.cover), [s, world, draft, rules]);
  const help = nextWindow(world, s.month + 1) + world.travelMonths;
  const look = useMemo(() => outlookAfter(rules, s, world, packed.ships), [s, world, packed, rules]);
  const now = useMemo(() => forecast(rules, s, world, { flights: s.flights }), [s, world, rules]);
  const loss = useMemo(() => (filled ? worstLoss(rules, s, world, packed.ships) : null), [s, world, packed, rules, filled]);
  const { beds, people } = bedsFor(rules, s, world, packed.ships);
  const action = { do: 'launch' as const, world: world.id, ships: packed.ships };
  const problem = whyNot(data, s, action);
  const price = planPrice(rules, s, packed.ships);
  const missing = Object.keys(packed.wanted).filter(id => (packed.packed[id] ?? 0) < packed.wanted[id]);
  const change = (i: number, ship: ShipPlan) => setDraft({ ...draft, ships: draft.ships.map((x, k) => (k === i ? ship : x)) });
  const alive = s.colonies[world.id].people + peopleOnBoard(rules, packed.ships) > 0;

  return (
    <Panel wide title={`Load for ${world.name}`} note={`The window closes at the end of this month. The next ships could land in ${monthName(data, help)}. Food and spare parts pack themselves.`} onClose={close}>
      <div className="loading">
      <div className="ships">
        {draft.ships.map((ship, i) => (
          <ShipCard key={i} play={play} rules={rules} world={world} ship={ship} full={packed.ships[i]} taken={draft.ships.flatMap((x, k) => (k === i ? [] : x.crew ?? []))} change={x => change(i, x)} remove={draft.ships.length > 1 ? () => setDraft({ ...draft, ships: draft.ships.filter((_, k) => k !== i) }) : undefined} />
        ))}
        <button type="button" className="addship" disabled={draft.ships.length >= pads} onClick={() => setDraft({ ...draft, ships: [...draft.ships, { design: s.designs[Math.min(1, s.designs.length - 1)].id, load: {} }] })}>
          <b>+</b> Another ship
          <small>{pads} free {pads === 1 ? 'pad' : 'pads'}</small>
        </button>
      </div>

      <div className="beside">
      <fieldset className="cover">
        <legend>How much food and spare parts?</legend>
        {([['next', 'Enough until the next ship'], ['afterNext', 'Enough even if the next ship is lost']] as [Cover, string][]).map(([id, words]) => (
          <label key={id}>
            <input type="radio" name="cover" checked={draft.cover === id} onChange={() => setDraft({ ...draft, cover: id })} /> {words}
          </label>
        ))}
      </fieldset>

      {!alive && world.firstShip && (
        <section className="check">
          <h3>A good first ship</h3>
          <ul>{Object.entries(world.firstShip).map(([id, n]) => <li key={id}>{n} {(n === 1 ? cargoOf(data, id).name : cargoOf(data, id).plural).toLowerCase()}</li>)}</ul>
          <p className="note">The rest of the space fills with food and spare parts.</p>
          <button type="button" className="btn quiet" onClick={() => setDraft({ ...draft, ships: [{ design: draft.ships[0]?.design ?? 1, load: { ...world.firstShip } }] })}>Load this</button>
        </section>
      )}
      {alive && filled && (
        <section className="check">
          <h3>If everything lands safely</h3>
          <ul>
            {rules.goods.map(g => {
              const out = look.runsOut[g.id];
              const before = now.runsOut[g.id];
              const early = out !== null && out < help;
              return (
                <li key={g.id} className={early ? 'danger' : ''}>
                  <b>{g.name}</b> {out === null ? 'lasts more than 10 years' : early ? `runs short in ${monthName(data, out)}, before help can land` : `lasts until ${monthName(data, out)}`}
                  {early && before !== null && before <= s.month + world.travelMonths && before < out ? ' (it is short already)' : ''}
                </li>
              );
            })}
            <li className={people > beds ? 'danger' : ''}><b>Beds</b> {beds} for {people} people</li>
          </ul>
          {missing.map(id => (
            <p key={id} className="problem">There is room for {packed.packed[id] ?? 0} of the {packed.wanted[id]} t of {cargoOf(data, id).plural.toLowerCase()} they need.</p>
          ))}
          {loss && <p className="note">If {designOf(s, packed.ships[loss.ship].design)!.name} (ship {loss.ship + 1}) were lost, {rules.goods.find(g => g.id === loss.good)!.name.toLowerCase()} would run short in {monthName(data, loss.month)}.</p>}
        </section>
      )}
      </div>
      </div>

      <footer>
        <button type="button" className="btn" disabled={!!problem} onClick={() => { play.act(action); close(); }}>Launch for {money(price)}</button>
        {problem && <small>{problem}</small>}
      </footer>
    </Panel>
  );
}

const peopleOnBoard = (rules: GameData, ships: ShipPlan[]) => ships.reduce((n, x) => n + peopleIn(rules, x.load), 0);

function ShipCard({ play, rules, world, ship, full, taken, change, remove }: { play: Play; rules: GameData; world: World; ship: ShipPlan; full: ShipPlan; taken: number[]; change: (s: ShipPlan) => void; remove?: () => void }) {
  const s = play.game;
  const design = designOf(s, ship.design) ?? s.designs[0];
  const stats = rocketStats(rules, s, design.build);
  const own = loadTonnes(rules, ship.load);
  const total = loadTonnes(rules, full.load);
  const items = cargoFor(rules, s, world).filter(c => c.type !== 'supplies');
  const seats = (load: Load) => peopleIn(rules, load);
  const set = (id: string, n: number) => {
    const load = { ...ship.load, [id]: n };
    change({ ...ship, load, crew: (ship.crew ?? []).slice(0, seats(load)) });
  };
  const able = crewAt(s, null).filter(p => !flawOf(data, p.flaw).staysOnEarth && !taken.includes(p.id));
  const aboard = ship.crew ?? [];
  const toggle = (id: number) => {
    if (aboard.includes(id)) change({ ...ship, crew: aboard.filter(x => x !== id) });
    else if (aboard.length < seats(ship.load)) change({ ...ship, crew: [...aboard, id] });
    else change({ ...ship, crew: [...aboard, id], load: { ...ship.load, [items.find(c => c.type === 'people')!.id]: seats(ship.load) + 1 } });
  };
  const why = Object.values(ship.load).some(n => n > 0) ? whyNotShip(rules, s, world, full) : null;
  const usable = s.designs.filter(d => world.ship.mustHave.every(x => rocketStats(rules, s, d.build).can.includes(x)));
  const supplies = Object.entries(full.load).filter(([id]) => cargoOf(rules, id).type === 'supplies');
  return (
    <article className="ship">
      <div className="shiptop">
        <RocketPicture parts={design.build} paint={design.paint} height={132} />
        <div>
          <label>
            <span className="sr">Rocket</span>
            <select value={design.id} onChange={e => change({ design: Number(e.target.value), crew: [], load: onlyWhatFits(rules, s.designs.find(d => d.id === Number(e.target.value))!.build, ship.load, play) })}>
              {usable.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </label>
          <p>{money(stats.price)}, carries {stats.carries} t</p>
          <p>{stats.seats > 0 ? `${stats.seats} seats` : 'No seats'}{stats.can.includes('big') ? ', takes big buildings' : ''}</p>
          <p>{stats.landRisk} in 100 are lost</p>
          {remove && <button type="button" className="link" onClick={remove}>Leave this ship out</button>}
        </div>
      </div>
      <div className="hold" role="img" aria-label={`${total} of ${stats.carries} tonnes used`}>
        <i className="own" style={{ width: `${Math.min(100, (100 * own) / stats.carries)}%` }} />
        <i className="sup" style={{ width: `${Math.min(100, (100 * (total - own)) / stats.carries)}%` }} />
        <span>{total} of {stats.carries} t</span>
      </div>
      <ul className="cargo">
        {items.map(c => {
          const n = ship.load[c.id] ?? 0;
          const no = c.type === 'people' && stats.seats === 0 ? 'No seats on this rocket' : c.big && !stats.can.includes('big') ? 'Too big. Needs a wide nose' : null;
          if (no && n === 0) return <li key={c.id} className="no"><span className="pic">{c.type === 'people' ? <Person /> : <BuildingIcon kind={c.id} size={34} />}</span><span><b>{c.plural}</b><small>{no}</small></span></li>;
          const room = Math.floor((stats.carries - own) / c.tonnes) + n;
          const most = Math.min(room, c.type === 'people' ? stats.seats : 99);
          return (
            <li key={c.id}>
              <span className="pic">{c.type === 'people' ? <Person /> : <BuildingIcon kind={c.id} size={34} />}</span>
              <span title={c.note}><b>{c.plural}</b><small>{c.tonnes} t, {money(c.priceMillions)} each</small></span>
              <Stepper label={c.name} value={n} most={most} why="No room left" onChange={x => set(c.id, x)} />
            </li>
          );
        })}
        {supplies.length > 0 && <li className="auto"><span className="pic"><Sack /></span><span><b>Packed for you</b><small>{supplies.map(([id, n]) => `${n} t of ${cargoOf(rules, id).plural.toLowerCase()}`).join(', ')}</small></span></li>}
      </ul>
      {stats.seats > 0 && able.length > 0 && (
        <div className="aboard">
          <b>Crew on board</b>
          <div className="pick">
            {able.map(p => (
              <button key={p.id} type="button" className={aboard.includes(p.id) ? 'on' : ''} aria-pressed={aboard.includes(p.id)} title={`${talents(p).join('. ')}. ${flawOf(data, p.flaw).name}`} disabled={!aboard.includes(p.id) && aboard.length >= stats.seats} onClick={() => toggle(p.id)}>
                <Face look={p.look} size={38} />
                <span>{p.name.split(' ')[0]}</span>
              </button>
            ))}
          </div>
          <small>{aboard.length === 0 ? 'Tap somebody to send them. They take one of the seats, and never come back.' : able.filter(p => aboard.includes(p.id)).map(p => `${p.name.split(' ')[0]}: ${talents(p)[0].toLowerCase()}`).join('. ')}</small>
        </div>
      )}
      {why && <p className="problem">{why}</p>}
    </article>
  );
}

function onlyWhatFits(rules: GameData, parts: Record<string, string>, load: Load, play: Play): Load {
  const stats = rocketStats(rules, play.game, parts);
  const out: Load = {};
  let left = stats.carries;
  for (const [id, n] of Object.entries(load)) {
    const c = cargoOf(rules, id);
    if (c.type === 'people' && stats.seats === 0) continue;
    if (c.big && !stats.can.includes('big')) continue;
    const take = Math.min(n, Math.floor(left / c.tonnes), c.type === 'people' ? stats.seats : 99);
    if (take > 0) out[id] = take;
    left -= take * c.tonnes;
  }
  return out;
}

const Person = () => (
  <svg width={34} height={34} viewBox="0 0 34 34" aria-hidden="true"><circle cx={17} cy={12} r={9} fill="#fffaf4" stroke="#3a2230" strokeWidth={2.5} /><path d="M11 11a6 5 0 0 1 12 0z" fill="#69c3dd" /><path d="M5 32a12 11 0 0 1 24 0z" fill="#e4572e" /></svg>
);
const Sack = () => (
  <svg width={34} height={34} viewBox="0 0 34 34" aria-hidden="true"><path d="M4 14l13 -7 13 7v13l-13 6 -13 -6z" fill="#c58a26" /><path d="M4 14l13 6 13 -6 -13 -7z" fill="#f0b94a" /><path d="M17 20v13" stroke="#8a5a1c" strokeWidth={2} /></svg>
);
