// Loading rockets for the open window. Food and spare parts pack themselves.
import { useMemo } from 'react';
import {
  afterLanding, alwaysLands, canHappen,
  billFor, portOf, shipStats, withYards, yardsOn,
  bedsFor, cargoFor, crewAt, flawOf, cargoOf, designOf, forecast, freePads, loadTonnes, monthName, nextWindow, outlookAfter, packSupplies, peopleIn, rocketStats, rulesFor, whyNot, whyNotShip, worstLoss,
  greatShip, howMany, peopleToSpare, worldOf, townName,
  type Cargo, type Cover, type GameData, type GameState, type Load, type RocketStats, type ShipPlan, type World,
} from '../../sim';
import { data } from '../data';
import { BuildingIcon } from '../scene/Building';
import { FuelLine } from './Deep';
import { LightLine } from './Rails';
import { Face } from '../scene/Face';
import { talents } from './Crew';
import { ProjectPicture } from '../scene/Projects';
import { RocketPicture } from '../scene/Rocket';
import { ownShips } from './Projects';
import { After, money, More, Panel, Stepper } from '../parts';
import type { Play } from '../useGame';
import { firstName, orderInWords, useMayorsPlan } from './Mayor';
import { noteOf, spotWords, whatItNeeds } from '../words';

export interface Draft {
  month: number;
  world: string;
  cover: Cover;
  ships: ShipPlan[];
}
export const freshDraft = (month: number, world: string): Draft => ({ month, world, cover: 'afterNext', ships: [{ design: 1, load: {} }] });

export function Launch({ play, world, towns = [], draft, setDraft, close }: { play: Play; world: World; /** other towns that this window could serve */ towns?: World[]; draft: Draft; setDraft: (d: Draft) => void; close: () => void }) {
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
  const bill = billFor(rules, s, packed.ships);
  const price = bill.rockets + bill.cargo + bill.freight;
  /** ships can leave in any month */
  const near = world.windows.everyMonths === 1;
  /** food and parts follow by themselves, every month */
  const fed = !!world.supplyLine;
  const from = world.peopleFrom ? worldOf(data, world.peopleFrom).name : null;
  /** where one more ship could still leave from: Earth, or a yard */
  const builders = withYards(data, s).filter(w => w.id !== world.id).map(w => ({ world: w, free: yardsOn(data, s, w.id).length - draft.ships.filter(x => x.from === w.id).length }));
  const freeYard = builders.find(b => b.free > 0);
  /** the ships that a big project left us and that nobody has loaded yet */
  const waiting = fed ? [] : ownShips(s).filter(p => !draft.ships.some(x => x.from === p.id));
  const freePad = draft.ships.filter(x => !x.from).length < pads;
  const missing = Object.keys(packed.wanted).filter(id => (packed.packed[id] ?? 0) < packed.wanted[id]);
  const change = (i: number, ship: ShipPlan) => setDraft({ ...draft, ships: draft.ships.map((x, k) => (k === i ? ship : x)) });
  const hangs = afterLanding(rules, s, world, packed.ships.map(x => x.load));
  const alive = s.colonies[world.id].people + peopleOnBoard(rules, packed.ships) > 0;
  const mayor = s.mayors[world.id];
  const mayorsWish = useMayorsPlan(s)[world.id];

  return (
    <Panel wide title={`Load for ${townName(world)}`} note={near ? 'Ships can leave in any month. Food and spare parts follow by themselves.' : fed ? `Open this month only. Ships take ${world.travelMonths} months.${from ? ` ${peopleToSpare(data, s, world.peopleFrom!)} people can leave ${from} now.` : ''}` : `Open this month only. The next ships could land in ${monthName(data, help)}. Food and spare parts pack themselves.`} onClose={close}>
      {towns.length > 1 && (
        <div className="pills towns" role="group" aria-label="Which town?">
          {towns.map(w => <button key={w.id} type="button" className={w.id === world.id ? 'on' : ''} aria-pressed={w.id === world.id} onClick={() => w.id !== world.id && setDraft(freshDraft(s.month, w.id))}>{townName(w)}<small>{s.flights.some(f => f.world === w.id && !f.road && f.launched === s.month) ? 'sent' : s.mayors[w.id]?.budget ? `${firstName(s.mayors[w.id])} sends` : `${s.colonies[w.id].people} people`}</small></button>)}
        </div>
      )}
      {mayor && mayorsWish && (
        <div className="mayorsays">
          <Face look={mayor.look} size={56} />
          <p>{orderInWords(firstName(mayor), mayorsWish)}{'why' in mayorsWish ? '' : ' If you launch something for this town yourself, the mayor sends nothing this time.'}</p>
          {!('why' in mayorsWish) && <button type="button" className="btn quiet" onClick={close}>Leave it to {firstName(mayor)}</button>}
        </div>
      )}
      <div className="loading">
      <div className="ships">
        {draft.ships.map((ship, i) => (
          <ShipCard key={i} sure={alwaysLands(world, `${world.id}/flight${s.colonies[world.id].flightsSent + 1}`, i)} play={play} rules={rules} world={world} ship={ship} full={packed.ships[i]} taken={draft.ships.flatMap((x, k) => (k === i ? [] : x.crew ?? []))} change={x => change(i, x)} remove={draft.ships.length > 1 ? () => setDraft({ ...draft, ships: draft.ships.filter((_, k) => k !== i) }) : undefined} />
        ))}
        <button type="button" className="addship" disabled={!freePad && !freeYard && waiting.length === 0} onClick={() => setDraft({ ...draft, ships: [...draft.ships, { design: s.designs[Math.min(1, s.designs.length - 1)].id, load: {}, ...(waiting.length > 0 ? { from: waiting[0].id } : freePad ? {} : { from: freeYard!.world.id }) }] })}>
          <b>+</b> Another ship
          <small>{pads} free {pads === 1 ? 'pad' : 'pads'} on Earth{builders.map(b => `, ${b.free + draft.ships.filter(x => x.from === b.world.id).length} ${b.free + draft.ships.filter(x => x.from === b.world.id).length === 1 ? 'yard' : 'yards'} on ${b.world.name}`).join('')}{waiting.map(p => `. ${p.name} is waiting`).join('')}</small>
        </button>
      </div>

      <div className="beside">
      {!fed && <fieldset className="cover">
        <legend>How much food and spare parts?</legend>
        {([['next', 'Enough until the next ship'], ['afterNext', 'Enough even if the next ship is lost']] as [Cover, string][]).map(([id, words]) => (
          <label key={id}>
            <input type="radio" name="cover" checked={draft.cover === id} onChange={() => setDraft({ ...draft, cover: id })} /> {words}
          </label>
        ))}
      </fieldset>}

      {!alive && world.firstShip && (
        <section className="check">
          <h3>{fed ? 'A good first load' : 'A good first ship'}</h3>
          <ul>{Object.entries(world.firstShip).map(([id, n]) => <li key={id}>{cargoOf(data, id).plural}: {n}</li>)}</ul>
          <p className="note">{fed ? world.road?.first : 'The rest of the space fills with food and spare parts.'}</p>
          {hangs && filled && <ul><Weight {...hangs} /></ul>}
          <button type="button" className="btn quiet" onClick={() => setDraft({ ...draft, ships: firstShips(rules, s, world, draft.ships[0] ?? { design: 1, load: {} }) })}>Load this</button>
        </section>
      )}
      {fed && alive && world.road && <Road s={s} world={world} rules={rules} />}
      {alive && filled && (
        <section className="check">
          <h3>If everything lands safely</h3>
          <ul>
            {rules.goods.filter(g => world.supplyLine?.priceMillions[g.id] === undefined).map(g => {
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
            {hangs && <Weight {...hangs} />}
          </ul>
          {missing.map(id => (
            <p key={id} className="problem">There is room for {packed.packed[id] ?? 0} of the {packed.wanted[id]} t of {cargoOf(data, id).plural.toLowerCase()} they need.</p>
          ))}
          {loss && <p className="note">If {designOf(s, packed.ships[loss.ship].design)!.name} (ship {loss.ship + 1}) were lost, {rules.goods.find(g => g.id === loss.good)!.name.toLowerCase()} would run short in {monthName(data, loss.month)}.</p>}
        </section>
      )}
      <FuelLine game={s} world={world} ships={draft.ships.length} />
      <LightLine game={s} world={world} />
      <WhatIsWhat items={cargoFor(rules, s, world)} world={world.id} />
      </div>
      </div>

      <footer>
        <button type="button" className="btn" disabled={!!problem} onClick={() => { play.act(action); setDraft(freshDraft(0, world.id)); close(); }}>Launch for {money(price)}</button>
        {problem ? <small>{problem}</small> : <After play={play} action={action} />}
      </footer>
    </Panel>
  );
}

/** Ships for the first load: one if a rocket can take it all, or else one for the big things and one for the people. */
function firstShips(rules: GameData, s: GameState, world: World, now: Draft['ships'][number]): Draft['ships'] {
  const all = Object.entries(world.firstShip!);
  const yards = withYards(data, s).filter(w => w.id !== world.id).flatMap(w => yardsOn(data, s, w.id).map(() => w.id));
  const places: (string | undefined)[] = [...yards, ...freePads(s).map(() => undefined)];
  const price = (id: number) => rocketStats(rules, s, designOf(s, id)!.build).price;
  const designs = [...s.designs].sort((x, y) => price(x.id) - price(y.id)).map(d => d.id);
  const shipFor = (load: Record<string, number>, froms: (string | undefined)[]) => {
    for (const from of froms) for (const design of [now.design, ...designs]) if (whyNotShip(rules, s, world, { design, from, load }) === null) return { design, from, load };
    return null;
  };
  const one = shipFor({ ...world.firstShip }, [now.from, ...places]);
  if (one) return [one];
  const big = shipFor(Object.fromEntries(all.filter(([id]) => cargoOf(data, id).big)), places);
  const left = big ? places.filter((_, i) => i !== places.indexOf(big.from)) : [];
  const rest = shipFor(Object.fromEntries(all.filter(([id]) => !cargoOf(data, id).big)), left);
  return big && rest ? [big, rest] : [{ ...now, load: { ...world.firstShip } }];
}

/** Everything in a town that hangs from balloons is heavy. */
const Weight = ({ weighs, carries }: { weighs: number; carries: number }) => (
  <li className={weighs > carries ? 'danger' : ''}><b>Weight</b> {weighs} t. The balloons carry {carries} t{weighs > carries ? ', so the town would sink' : ''}</li>
);

/** What still has to be built before ships can leave from here, and whether there are enough hands. */
function Road({ s, world, rules }: { s: GameState; world: World; rules: GameData }) {
  const c = s.colonies[world.id];
  const jobs = c.machines.reduce((n, m) => n + (cargoOf(rules, m.cargo).workers ?? 0), 0);
  const steps = world.road!.steps.map(x => ({ ...x, done: howMany(s, world, x.cargo) > 0 }));
  return (
    <section className="check">
      <h3>{world.road!.title}</h3>
      <ul className="ticks">
        {steps.map(x => <li key={x.cargo} className={x.done ? 'done' : ''}>{x.words}</li>)}
        {c.people > 0 && <li className={jobs <= c.people ? 'done' : ''}>Enough hands: the buildings here want {jobs} workers, and {c.people} people live here</li>}
      </ul>
    </section>
  );
}

/** A short word about every building, because the list of cargo has no room for it. */
function WhatIsWhat({ items, world }: { items: Cargo[]; world: string }) {
  return (
    <details className="what">
      <summary>What does each building do?</summary>
      <ul>
        {items.filter(c => c.type === 'machine').map(c => (
          <li key={c.id}>
            <BuildingIcon kind={c.id} size={44} />
            <span><b>{c.name}</b> {noteOf(c, world)} {whatItNeeds(c)}{whatItNeeds(c) && '.'} {(c.spots ?? []).filter(r => !r.bad && canHappen(data, worldOf(data, world), r)).map(r => `${spotWords(r, world)}.`).join(' ')}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}

const peopleOnBoard = (rules: GameData, ships: ShipPlan[]) => ships.reduce((n, x) => n + peopleIn(rules, x.load), 0);

function ShipCard({ sure, play, rules, world, ship, full, taken, change, remove }: { sure: boolean; play: Play; rules: GameData; world: World; ship: ShipPlan; full: ShipPlan; taken: number[]; change: (s: ShipPlan) => void; remove?: () => void }) {
  const s = play.game;
  const design = designOf(s, ship.design) ?? s.designs[0];
  const free = greatShip(data, s, ship.from);
  const stats = shipStats(rules, s, world, { design: design.id, from: ship.from });
  const port = ship.from ? portOf(data, s, ship.from) : undefined;
  const builders = withYards(data, s).filter(w => w.id !== world.id);
  const great = world.supplyLine ? [] : ownShips(s);
  const kits = port ? billFor(rules, s, [full]).fromKits[0] : {};
  const nameOf = (id: string) => data.materials.find(m => m.id === id)!.name.toLowerCase();
  const own = loadTonnes(rules, ship.load);
  const total = loadTonnes(rules, full.load);
  const items = cargoFor(rules, s, world).filter(c => c.type !== 'supplies');
  const seats = (load: Load) => peopleIn(rules, load);
  const set = (id: string, n: number) => {
    const load = { ...ship.load, [id]: n };
    change({ ...ship, load, crew: (ship.crew ?? []).slice(0, seats(load)) });
  };
  const able = world.peopleFrom ? [] : crewAt(s, null).filter(p => !flawOf(data, p.flaw).staysOnEarth && !taken.includes(p.id));
  const aboard = ship.crew ?? [];
  const toggle = (id: number) => {
    if (aboard.includes(id)) change({ ...ship, crew: aboard.filter(x => x !== id) });
    else if (aboard.length < seats(ship.load)) change({ ...ship, crew: [...aboard, id] });
    else change({ ...ship, crew: [...aboard, id], load: { ...ship.load, [items.find(c => c.type === 'people')!.id]: seats(ship.load) + 1 } });
  };
  const refit = (id: number, from?: string) => change({ design: id, crew: [], load: onlyWhatFits(shipStats(rules, s, world, { design: id, from }), rules, ship.load), ...(from ? { from } : {}) });
  const why = Object.values(ship.load).some(n => n > 0) ? whyNotShip(rules, s, world, full) : null;
  const usable = s.designs.filter(d => world.ship.mustHave.every(x => rocketStats(rules, s, d.build).can.includes(x)));
  const inside = (c: Cargo) => (c.type !== 'people' || stats.seats > 0) && (!c.big || stats.can.includes('big'));
  const fits = items.filter(c => inside(c) || (ship.load[c.id] ?? 0) > 0);
  const tooBig = items.filter(c => c.big && !fits.includes(c));
  /** what every town needs, and what only this world can have */
  const basic = (c: Cargo) => c.type === 'people' || !!c.beds || Object.keys(c.makes ?? {}).length > 0 || c.onlyTo.length === 1;
  const others = fits.filter(c => !basic(c));
  const loaded = others.reduce((n, c) => n + (ship.load[c.id] ?? 0), 0);
  const row = (c: Cargo) => {
    const n = ship.load[c.id] ?? 0;
    const room = Math.floor((stats.carries - own) / c.tonnes) + n;
    const most = inside(c) ? Math.min(room, c.type === 'people' ? stats.seats : 99) : 0;
    return (
      <li key={c.id}>
        <span className="pic">{c.type === 'people' ? <Person /> : <BuildingIcon kind={c.id} size={34} />}</span>
        <span title={noteOf(c, world.id)}><b>{c.plural}</b><small>{c.tonnes} t, {kits[c.id] ? (kits[c.id] === n ? 'made from kits' : `${kits[c.id]} from kits`) : c.type === 'people' && world.peopleFrom ? `from ${worldOf(data, world.peopleFrom).name}` : `${money(c.priceMillions)} each`}</small></span>
        <Stepper label={c.name} value={n} most={most} why="No room left" onChange={x => set(c.id, x)} />
      </li>
    );
  };
  const supplies = Object.entries(full.load).filter(([id]) => cargoOf(rules, id).type === 'supplies');
  return (
    <article className="ship">
      <div className="shiptop">
        {free ? <ProjectPicture id={free.id} width={130} /> : <RocketPicture parts={design.build} paint={design.paint} height={132} />}
        <div>
          {free ? <h3>{free.name}</h3> : <label>
            <span className="sr">Rocket</span>
            <select value={design.id} onChange={e => refit(Number(e.target.value), ship.from)}>
              {usable.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </label>}
          <ul className="chips">
            <li>{free ? 'Free flight' : port ? 'Built there' : money(stats.price)}</li>
            <li>carries {stats.carries} t</li>
            {stats.seats > 0 && <li>{stats.seats} seats</li>}
            {stats.can.includes('big') && <li>big buildings</li>}
            <li>{free ? 'never lost' : sure ? 'first flight, lands safely' : `${stats.landRisk} in 100 lost`}</li>
          </ul>
          {remove && <button type="button" className="link" onClick={remove}>Leave this ship out</button>}
        </div>
      </div>
      {(builders.length > 0 || great.length > 0) && (
        <div className="origin" role="group" aria-label="Where it leaves from">
          <button type="button" className={ship.from ? '' : 'on'} aria-pressed={!ship.from} onClick={() => ship.from && refit(design.id)}>From Earth</button>
          {builders.map(w => <button key={w.id} type="button" className={ship.from === w.id ? 'on' : ''} aria-pressed={ship.from === w.id} onClick={() => ship.from !== w.id && refit(design.id, w.id)}>From {w.name}</button>)}
          {great.map(p => <button key={p.id} type="button" className={ship.from === p.id ? 'on' : ''} aria-pressed={ship.from === p.id} onClick={() => ship.from !== p.id && refit(design.id, p.id)}>{p.name}</button>)}
        </div>
      )}
      {port && (
        <More label="What it is built from">
          <p>{Object.entries(port.uses).map(([id, n]) => `${n} t of ${nameOf(id)}`).join(' and ')}. Buildings come out of the {nameOf(port.madeOf)} while there are any ({Math.floor(s.colonies[ship.from!].materials[port.madeOf])} t). Everything else comes up from Earth for {money(port.freightMillions)} a tonne.</p>
        </More>
      )}
      <div className="hold" role="img" aria-label={`${total} of ${stats.carries} tonnes used`}>
        <i className="own" style={{ width: `${Math.min(100, (100 * own) / stats.carries)}%` }} />
        <i className="sup" style={{ width: `${Math.min(100, (100 * (total - own)) / stats.carries)}%` }} />
        <span>{total} of {stats.carries} t</span>
      </div>
      <ul className="cargo">
        {fits.filter(basic).map(row)}
        {supplies.length > 0 && <li className="auto"><span className="pic"><Sack /></span><span><b>Packed for you</b><small>{supplies.map(([id, n]) => `${n} t of ${cargoOf(rules, id).plural.toLowerCase()}`).join(', ')}</small></span></li>}
      </ul>
      {others.length > 0 && (
        <More label={<>Everything else ({others.length}){loaded > 0 && <b>, {loaded} on board</b>}</>}>
          <ul className="cargo">{others.map(row)}</ul>
        </More>
      )}
      {tooBig.length > 0 && <small className="note">Too big for this rocket: {tooBig.map(c => c.plural.toLowerCase()).join(', ')}.</small>}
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

function onlyWhatFits(stats: RocketStats, rules: GameData, load: Load): Load {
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
