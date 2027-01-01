// The last test: getting ready for five years without Earth, the odds, the fleet that shares everything out meanwhile, and the last page.
import { useEffect, useMemo, useState } from 'react';
import {
  aliveNeeded, allFreighters, asIfSilent, bodyOf, cargoOf, chainNow, everybody, ferryCargo, fillPrice, fleetFlies, fleetPlan, goodOf, grounded, kitsAt, midSentence, monthName, onOrIn, techOf, peopleOn, racesWon, rivalIsHere, settled, silenceNeeds, silenceOpens, silenceTrial,
  townName, wearsOutSoon, whyNot, withTowns, worldOf, worldWorks, wouldHelp, yardForRoute, type FleetStop, type GameState, type Load, type SilenceTrial,
} from '../../sim';
import { data } from '../data';
import { After, Do, money, More, Panel, Stepper } from '../parts';
import { Confetti } from '../scene/moving';
import { Picture } from '../scene/Picture';
import { pictureOf } from '../scene/shows';
import { RingWorld, shipIcon } from '../scene/Silence';
import { WorldPicture } from '../scene/SolarSystem';
import type { Play } from '../useGame';
import { Dial } from './Hold';

/** So many times the five years are played before the odds are complete. */
const TRIALS = 10;
const rules = data.silence;
const years = rules.months / 12;
const months = (n: number) => `${n} ${n === 1 ? 'month' : 'months'}`;
const big = (n: string) => n[0].toUpperCase() + n.slice(1);
/** A whole world, and not its first town. */
const nameOf = (id: string) => big(worldOf(data, id).name);
const good = (id: string) => goodOf(data, id).name;
const tonnes = (n: number) => (n >= 20 ? Math.round(n) : Math.round(n * 10) / 10);

const toWorld = (id: string) => `to ${midSentence(data, townName(worldOf(data, id)))}`;

/** One line in "What now?" while Earth is silent: how long it lasts, and how many people are alive. */
export function SilenceStrip({ game: s, open }: { game: GameState; open: () => void }) {
  const now = s.silence;
  if (!now) return null;
  const alive = everybody(s);
  const needed = aliveNeeded(data, now.people);
  return (
    <button type="button" className="crisisstrip silent" onClick={open}>
      <span className="shipdot" aria-hidden="true">{shipIcon}</span>
      <span>
        <b>{alive} people alive</b>
        <small className={alive < needed + 15 ? 'soon' : ''}>{needed} are needed, and somebody on all {now.worlds.length} worlds</small>
      </span>
    </button>
  );
}

/** Everything on Earth waits. This stands where a screen would be that needs somebody there. */
export function EarthSleeps({ game: s, title, fleet, close }: { game: GameState; title: string; fleet: () => void; close: () => void }) {
  return (
    <Panel title={title} onClose={close}>
      <div className="scenery asleep"><Picture art="deadPhone" /></div>
      <p><b>Earth does not answer.</b></p>
      <p>Everything here waits for {monthName(data, s.silence!.ends)}, and nothing gets lost. Until then money stands still.</p>
      <button type="button" className="btn" onClick={fleet}>Look after the fleet</button>
    </Panel>
  );
}

export function Silence({ play, visit, close }: { play: Play; visit: (id: string) => void; close: () => void }) {
  const s = play.game;
  if (s.silence) return <During play={play} visit={visit} close={close} />;
  return <Before play={play} visit={visit} close={close} />;
}

/* ---------- getting ready ---------- */

interface Odds { done: SilenceTrial[]; part: number }
/** Plays the five years again and again, one month at a time, so that the page never freezes. */
function useOdds(s: GameState, wanted: boolean): Odds {
  const [odds, setOdds] = useState<Odds>({ done: [], part: 0 });
  useEffect(() => {
    setOdds({ done: [], part: 0 });
    if (!wanted) return;
    const done: SilenceTrial[] = [];
    let trial = silenceTrial(data, s, 0);
    let timer = 0;
    const step = () => {
      const { done: over, value } = trial.next();
      if (!over) {
        if ((value as number) % 6 === 5) setOdds({ done: [...done], part: (value as number) / rules.months });
      } else {
        done.push(value as SilenceTrial);
        setOdds({ done: [...done], part: 0 });
        if (done.length >= TRIALS) return;
        trial = silenceTrial(data, s, done.length);
      }
      timer = window.setTimeout(step, 4);
    };
    timer = window.setTimeout(step, 350);
    return () => window.clearTimeout(timer);
  }, [s, wanted]);
  return odds;
}

function OddsDial({ odds }: { odds: Odds }) {
  const { done, part } = odds;
  const won = done.filter(t => t.won).length;
  const share = done.length > 0 ? won / done.length : 0;
  const lost = done.flatMap(t => t.lost);
  const worst = [...new Set(lost.map(l => l.world))].map(id => ({ id, n: lost.filter(l => l.world === id).length, good: lost.find(l => l.world === id && l.good)?.good ?? null })).sort((a, b) => b.n - a.n).slice(0, 3);
  const thin = done.filter(t => !t.won && t.lost.length === 0).length;
  return (
    <div className="dials">
      <Dial share={100 * share} big={done.length > 0 ? `${won} of ${done.length}` : '...'} small={done.length > 0 ? 'rehearsals passed' : 'rehearsing'} tone={share >= 0.75 ? 'fine' : share >= 0.4 ? 'so' : 'poor'} />
      {done.length < TRIALS
        ? <p className="note">Rehearsal {done.length + 1} of {TRIALS}<span className="bar" aria-hidden="true"><i style={{ width: `${Math.round(100 * part)}%` }} /></span></p>
        : <p className="note">Each one plays {years} years with other luck, and with nobody clever in charge. You can do better.</p>}
      {worst.length > 0 && <ul className="lostlist">{worst.map(w => <li key={w.id}><WorldPicture id={pictureOf(w.id)} size={30} /><span><b>{nameOf(w.id)}</b> was lost {w.n === 1 ? 'once' : `${w.n} times`}{w.good ? `. It ran out of ${good(w.good).toLowerCase()}` : ''}</span></li>)}</ul>}
      {thin > 0 && <p className="note">{thin === 1 ? 'Once' : `${thin} times`} too many people died, though every world lived.</p>}
    </div>
  );
}

/** What everybody needs, what everybody makes, and how long the stores bridge the gap. */
function Table({ game: s }: { game: GameState }) {
  const now = useMemo(() => asIfSilent(s), [s]);
  const files = useMemo(() => withTowns(data, now), [now]);
  const rows = useMemo(() => chainNow(data, s), [s]);
  return (
    <ul className="alonelist table">
      {rows.map(r => {
        const gap = r.need - r.makes;
        const lasts = gap <= 0.5 ? rules.months : Math.min(rules.months, Math.floor(r.have / gap));
        const more = lasts < rules.months ? wouldHelp(files, now, r) : null;
        const k = more && cargoOf(data, more.cargo);
        return (
          <li key={r.good} className={lasts >= rules.months ? 'ok' : ''}>
            <b>{good(r.good)}</b>
            <span className="bar tall" aria-hidden="true"><i style={{ width: `${Math.min(100, (100 * r.makes) / Math.max(0.1, r.need))}%` }} /></span>
            <small>Everybody makes {tonnes(r.makes)} and needs {tonnes(r.need)} a month. {gap <= 0.5 ? (r.makes < 1.1 * r.need ? 'Just enough, with hardly anything to spare.' : 'Enough.') : lasts >= rules.months ? 'The stores bridge the rest.' : `The stores last ${months(lasts)}.`}</small>
            {more && k && <small className="problem">{more.more} more {(more.more === 1 ? k.name : k.plural).toLowerCase()} on {worldOf(data, more.world).name} would be enough</small>}
          </li>
        );
      })}
    </ul>
  );
}

function Ring({ game: s }: { game: GameState }) {
  const rows = useMemo(() => chainNow(data, s), [s]);
  const files = useMemo(() => withTowns(data, asIfSilent(s)), [s]);
  return (
    <ul className="ring">
      {rules.chain.map(x => {
        const state = worldWorks(files, s, x, rows);
        return <li key={x.world} className={state} title={x.note}><RingWorld id={x.world} state={state} /><b>{nameOf(x.world)}</b><small>{x.gives}</small></li>;
      })}
    </ul>
  );
}

function Yard({ play }: { play: Play }) {
  const yard = yardForRoute(data, play.game);
  if (!yard || yard.short) return null;
  const uses = Object.entries(yard.uses).map(([id, n]) => `${n} t of ${data.materials.find(m => m.id === id)!.name.toLowerCase()}`).join(' and ');
  return <Do play={play} action={{ do: 'freighter', yard: yard.world }} quiet>Build one on {worldOf(data, yard.world).name}<small>{uses}</small></Do>;
}

function Before({ play, visit, close }: { play: Play; visit: (id: string) => void; close: () => void }) {
  const s = play.game;
  const needs = silenceNeeds(data, s);
  const start = { do: 'silence', on: true } as const;
  const problem = whyNot(data, s, start);
  const won = s.silences.some(x => x.won);
  const odds = useOdds(s, silenceOpens(data, s) && needs.every(n => n.ok) && !won);
  const [sure, setSure] = useState(false);
  const wearing = useMemo(() => wearsOutSoon(data, s), [s]);
  const files = useMemo(() => withTowns(data, s), [s]);
  const price = fillPrice(data, s);
  const ships = allFreighters(data, s);
  const mayors = Object.keys(s.mayors).length > 0;
  return (
    <Panel wide title={rules.name} note={won ? 'Your worlds have shown that they can live without Earth. Your freighters fly on.' : `For ${years} years Earth neither calls nor answers. Your worlds keep each other alive, or they do not.`} onClose={close}>
      {!won && <ul className="checks">{needs.map(n => <li key={n.words} className={n.ok ? 'ok' : ''}>{n.words}</li>)}</ul>}
      <Ring game={s} />
      {!won && (
        <>
          <div className="halves">
            <section>{needs.every(n => n.ok) ? <><h3>If it began today</h3><OddsDial odds={odds} /></> : <><h3>The test</h3><p>Everybody on your worlds lives on what your worlds make. You pass if people still live on every world that was settled on the first day, and if {rules.aliveOf100} in 100 are alive.</p></>}</section>
            <section><h3>One table for everybody</h3><Table game={s} /></section>
          </div>
          <h3>Get ready</h3>
          <ul className="getready">
            <li>
              <span>{shipIcon}</span>
              <div><b>{ships} of {rules.fleet.most} freighters</b><small>They carry food, air and spare parts from world to world. {ships === 0 ? 'Without them every world is alone.' : 'Ships of your trade routes count too.'}</small></div>
              <div className="ways"><Do play={play} action={{ do: 'freighter' }} quiet>Buy one for {money(rules.fleet.millions)}</Do><Yard play={play} /></div>
            </li>
            <li>
              <span><svg width={34} height={30} viewBox="0 0 34 30" aria-hidden="true"><path d="M3 28V9l14 -7 14 7v19z" fill="#d9a27e" /><path d="M8 28V14h18v14z" fill="#7a4a34" /><path d="M10 28v-6h7v6zM17 28v-10h7v10z" fill="#ffb52e" /></svg></span>
              <div><b>Full stores</b><small>{price > 0 ? 'Rockets from Earth fill every store in every town to the top. The best moment is just before you begin.' : 'Every store is full.'}</small></div>
              <div className="ways">{price > 0 && <Do play={play} action={{ do: 'fillUp' }} quiet>Fill them for {money(price)}</Do>}</div>
            </li>
            {mayors && (
              <li>
                <label className="switch">
                  <input type="checkbox" role="switch" checked={s.fleet.ready} disabled={!!whyNot(data, s, { do: 'getReady', on: !s.fleet.ready })} onChange={() => play.act({ do: 'getReady', on: !s.fleet.ready })} />
                  <span><b>Mayors get ready</b> <small>On {data.worlds[0].name} they build greenhouses for everybody. Elsewhere they stop counting on supply ships. It takes a few {data.worlds[0].name} windows.</small></span>
                </label>
              </li>
            )}
          </ul>
          {wearing.length > 0 && <More label={<>{wearing.reduce((n, x) => n + x.n, 0)} machines wear out before it is over</>}><p>Nobody away from Earth can build new ones, so send some just before you begin, or build something that lasts.</p><p className="tags">{wearing.map(x => <i key={x.world + x.cargo} className="no">{big(townName(files.worlds.find(w => w.id === x.world)!))}: {x.n} {(x.n === 1 ? cargoOf(data, x.cargo).name : cargoOf(data, x.cargo).plural).toLowerCase()}</i>)}</p></More>}
          <More label="How it works">
            <ul className="plain-list">
              <li>Money stands still. Nobody pays you and you pay nobody. Jobs, guests, investors and {data.rival.short} wait, and nothing of it gets lost.</li>
              <li>No rocket leaves Earth, and no supply ship. Your freighters share out what your worlds make. You say how many fly to each world, or the harbour master does.</li>
              <li>Spare parts and building kits take the place of money. Old towns are mended with parts.</li>
              <li>Every world does for the others what it is best at. The ring above shows who does it today.</li>
              <li>Now and then something goes wrong, and you decide.</li>
              <li>You can call Earth and stop at any time, for {rules.callCosts} points of confidence. Then you may try again after a year.</li>
            </ul>
          </More>
          <After play={play} action={start} onlyBad />
          {sure && !problem ? (
            <div className="card ask">
              <p><b>{years} years without a word from Earth?</b> {settled(data, s).length} worlds and {everybody(s)} people. {aliveNeeded(data, everybody(s))} of them have to be alive at the end.</p>
              <button type="button" className="btn" onClick={() => { play.act(start); close(); }}>Hang up</button>
              <button type="button" className="btn quiet" onClick={() => setSure(false)}>Not yet</button>
            </div>
          ) : <><button type="button" className="btn big" disabled={!!problem} onClick={() => setSure(true)}>Ask Earth to be silent</button>{problem && <p className="note">{problem}</p>}</>}
        </>
      )}
      {fleetFlies(s) && allFreighters(data, s) > 0 && <FleetCard play={play} visit={visit} />}
      <Earlier game={s} />
      {won && <div className="row"><button type="button" className="btn" onClick={() => visit(rules.chain[0].world)}>Go and see them</button></div>}
    </Panel>
  );
}

const Earlier = ({ game: s }: { game: GameState }) => (s.silences.length === 0 ? null : (
  <section>
    <h3>{s.silences.length === 1 ? 'Your silence' : 'Your silences'}</h3>
    <ul className="plain-list">{s.silences.map(x => <li key={x.started}><b>{x.won ? 'Passed' : x.called ? 'You called Earth' : 'Not passed'}</b>, {monthName(data, x.started)} to {monthName(data, x.ended)}. {x.alive} of {x.of} people alive{x.lost.length > 0 ? `, and nobody left on ${x.lost.map(nameOf).join(' and ')}` : ''}.</li>)}</ul>
  </section>
));

/* ---------- while Earth is silent ---------- */

/** The good that runs out first on a world, in a few words. */
function lasting(stop: FleetStop, s: GameState): { words: string; bad: boolean } {
  if (stop.short === null || stop.lasts === null) return { words: 'Has enough of everything', bad: false };
  // Once Earth speaks again, a supply ship comes every month and brings what the freighters do not.
  if (!s.silence && !grounded(s) && worldOf(data, stop.world).supplyLine?.priceMillions[stop.short] !== undefined) return { words: 'Supply ships come again', bad: false };
  const name = good(stop.short);
  return stop.lasts <= 0 ? { words: `${name}: short now`, bad: true } : { words: `${name} for ${months(stop.lasts)}`, bad: stop.lasts < 6 };
}

/** Where the freighters fly, what each brings, and what every town keeps. */
function FleetCard({ play, visit }: { play: Play; visit: (id: string) => void }) {
  const s = play.game;
  const { fleet } = rules;
  const plan = useMemo(() => fleetPlan(data, s), [s]);
  const at = Object.fromEntries(plan.stops.map(x => [x.world, x.ships]));
  const all = allFreighters(data, s);
  const away = s.flights.filter(f => f.freighter).length;
  const spare = all - away - Object.values(at).reduce((a, b) => a + b, 0);
  const order = (next: Partial<{ at: Record<string, number>; auto: boolean; keeps: string }>) => play.act({ do: 'fleet', at, auto: s.fleet.auto, keeps: s.fleet.keeps, ...next });
  const fuel = fleet.fuel.from.reduce((n, id) => n + (s.colonies[id]?.materials[fleet.fuel.of] ?? 0), 0);
  const burns = Object.values(plan.burns).reduce((a, b) => a + b, 0);
  const gone = (s.silence?.worlds ?? []).filter(id => !plan.stops.some(x => x.world === id));
  return (
    <>
      <h3>Where do the freighters fly?</h3>
      <label className="switch">
        <input type="checkbox" role="switch" checked={s.fleet.auto} onChange={() => order({ auto: !s.fleet.auto })} />
        <span><b>The harbour master decides</b> <small>{s.fleet.auto ? 'Every month anew, for whoever lacks most.' : `You do. ${spare > 0 ? `${spare} ${spare === 1 ? 'freighter is' : 'freighters are'} free.` : 'All of them fly.'}`}</small></span>
      </label>
      <ul className="fleetstops">
        {plan.stops.map(x => {
          const { words, bad } = lasting(x, s);
          return (
            <li key={x.world} className={bad ? 'bad' : ''}>
              <button type="button" className="toworld" aria-label={`Go to ${nameOf(x.world)}`} onClick={() => visit(x.world)}><WorldPicture id={pictureOf(x.world)} size={44} /></button>
              <div><b>{nameOf(x.world)}</b> <small>{peopleOn(s, x.world)} people</small><small className={bad ? 'problem' : ''}>{words}</small></div>
              <span className="tags">{Object.entries(x.brings).filter(([, n]) => n >= 0.05).map(([id, n]) => <i key={id} className="ok">+{tonnes(n)} {good(id).toLowerCase()}</i>)}</span>
              <Stepper label={`freighters to ${nameOf(x.world)}`} value={x.ships} most={s.fleet.auto ? all - away : x.ships + Math.max(0, spare)} why="No freighter is free." onChange={n => order({ auto: false, at: { ...at, [x.world]: n } })} />
            </li>
          );
        })}
        {gone.map(id => <li key={id} className="bad"><WorldPicture id={pictureOf(id)} size={44} /><div><b>{nameOf(id)}</b><small className="problem">Nobody is left there</small></div></li>)}
      </ul>
      {plan.dry > 0 && <p className="problem">{plan.dry} {plan.dry === 1 ? 'freighter has' : 'freighters have'} no fuel.</p>}
      <p className="note">{all} freighters{away > 0 ? `, ${away} on a special trip` : ''}. {burns > 0 ? `They burn ${tonnes(burns)} t of fuel a month, and ${tonnes(fuel)} t are left.` : `Nobody has anything to give this month, so they burn no fuel. ${tonnes(fuel)} t are left.`}</p>
      <h3>What does every town keep for itself?</h3>
      <div className="pills" role="group" aria-label="What every town keeps">
        {fleet.keeps.map(k => <button key={k.id} type="button" className={s.fleet.keeps === k.id ? 'on' : ''} aria-pressed={s.fleet.keeps === k.id} onClick={() => order({ keeps: k.id })}>{k.name}</button>)}
      </div>
      <p className="note">{fleet.keeps.find(k => k.id === s.fleet.keeps)?.note} Everything above that may go to others.</p>
    </>
  );
}

function During({ play, visit, close }: { play: Play; visit: (id: string) => void; close: () => void }) {
  const s = play.game;
  const now = s.silence!;
  const [hanging, setHanging] = useState(false);
  const alive = everybody(s);
  const problem = whyNot(data, s, { do: 'silence', on: false });
  return (
    <Panel wide title={now.dead ? 'The line is dead' : rules.name} onClose={close}>
      <div className={`silencehead ${now.dead ? 'dead' : ''}`}>
        <div className="scenery"><Picture art={now.dead ? 'deadPhone' : 'lastRocket'} /></div>
        <div>
          <p className="bigdate"><b>{months(now.ends - s.month)} more</b> Until {monthName(data, now.ends)}</p>
          <span className="bar tall" aria-hidden="true"><i style={{ width: `${(100 * (s.month - now.started)) / (now.ends - now.started)}%` }} /></span>
          <p><b>{alive}</b> people alive. <b>{aliveNeeded(data, now.people)}</b> are needed, and somebody on each of your {now.worlds.length} worlds.</p>
        </div>
      </div>
      <FleetCard play={play} visit={visit} />
      <Ring game={s} />
      <More label={<b>Send a freighter with people or a new building</b>}><Ferry play={play} /></More>
      <div className="row"><Yard play={play} /></div>
      {now.dead ? <p className="note">You cannot call the test off any more. Nobody answers.</p> : hanging ? (
        <div className="card ask">
          <p><b>Call Earth?</b> The test is over then, and it costs {rules.callCosts} points of confidence. You may try again after a year.</p>
          <button type="button" className="btn" disabled={!!problem} onClick={() => { play.act({ do: 'silence', on: false }); close(); }}>Call Earth</button>
          <button type="button" className="btn quiet" onClick={() => setHanging(false)}>Stay silent</button>
        </div>
      ) : <button type="button" className="link" onClick={() => setHanging(true)}>Call Earth and stop</button>}
    </Panel>
  );
}

/** A special trip: one freighter, with people or with buildings made from kits. */
function Ferry({ play }: { play: Play }) {
  const s = play.game;
  const towns = data.worlds.filter(w => rules.fleet.loads[bodyOf(w)] && (s.colonies[w.id].people > 0 || !w.of));
  const [to, setTo] = useState(towns.find(w => bodyOf(w) !== data.worlds[0].id)?.id ?? towns[0].id);
  const [load, setLoad] = useState<Load>({});
  const list = useMemo(() => ferryCargo(data, s, to), [s, to]);
  const real = Object.fromEntries(Object.entries(load).filter(([, n]) => n > 0));
  const action = { do: 'ferry' as const, to, load: real };
  const world = worldOf(data, to);
  const kits = kitsAt(data, s);
  return (
    <section className="lorries ferry">
      <p className="note">It carries up to {rules.fleet.trip.carries} t of buildings, made from kits, or {rules.fleet.trip.seats} people. It lands after {months(world.travelMonths)}, and brings nothing else until then. Most kits are {onOrIn(kits.world)}: {kits.tonnes} t.</p>
      <div className="row"><label>To <select value={to} onChange={e => { setTo(e.target.value); setLoad({}); }}>{towns.map(w => <option key={w.id} value={w.id}>{nameOf(w.id)}</option>)}</select></label></div>
      <ul className="cargo">
        {list.map(c => <li key={c.id}><span><b>{c.plural}</b><small>{c.type === 'people' ? 'from Mars' : `${c.tonnes} t of kits each`}</small></span><Stepper label={c.name} value={load[c.id] ?? 0} most={rules.fleet.trip.seats} onChange={n => setLoad({ ...load, [c.id]: n })} /></li>)}
      </ul>
      <Do play={play} action={action} then={() => setLoad({})}>Send it {toWorld(to)}</Do>
    </section>
  );
}

/* ---------- the last page ---------- */

/** The silence that ended this month because its time was over. */
export const silenceEnded = (s: GameState) => s.silences.find(x => x.ended === s.month && !x.called) ?? null;

export function SilenceOver({ play, close }: { play: Play; close: () => void }) {
  const s = play.game;
  const it = silenceEnded(s)!;
  const title = it.won ? 'Your worlds lived without Earth' : 'Your worlds still need Earth';
  const found = s.tech.done.filter(id => techOf(data, id).great).length;
  const facts: [string | number, string][] = [
    [it.alive, `of ${it.of} people alive`],
    [`${it.worlds.length - it.lost.length} of ${it.worlds.length}`, 'worlds alive'],
    ...(it.won ? [
      [Math.floor(s.month / 12), 'years played'],
      [s.tally.jobs, 'jobs flown'],
      [s.tally.rocketsLost, s.tally.rocketsLost === 1 ? 'rocket lost' : 'rockets lost'],
      ...(found > 0 ? [[found, found === 1 ? 'great discovery' : 'great discoveries']] : []),
      ...(rivalIsHere(data, s) ? [[`${racesWon(s, 'you')} : ${racesWon(s, 'they')}`, `races against ${data.rival.short}`]] : []),
    ] as [string | number, string][] : []),
  ];
  return (
    <section className={`card decision end lastpage ${it.won ? 'won' : ''}`} role="dialog" aria-label={title}>
      <div className="scenery"><Picture art={it.won ? 'won' : 'deadPhone'} />{it.won && <Confetti />}</div>
      <h2>{title}</h2>
      <p className="note">{monthName(data, it.started)} to {monthName(data, it.ended)}, {data.levels.find(l => l.id === s.level)!.name.toLowerCase()} game</p>
      {it.won ? <p>You began with a hill, a shed and one rocket. Now there are {it.worlds.length} worlds where somebody asks what is for dinner, and somebody else has grown it. {it.real ? 'Nobody held them up. Nobody could.' : 'Humanity can lose a planet now and go on.'}</p>
        : <p>{it.lost.length > 0 ? `Nobody is left on ${it.lost.map(nameOf).join(' and ')}.` : `Every world lived, but only ${it.alive} people did, and ${aliveNeeded(data, it.of)} were needed.`} You can settle what is lost again, and try once more from {monthName(data, it.ended + rules.again)}.</p>}
      <ul className="facts">{facts.map(([n, words]) => <li key={words}><b>{n}</b><span>{words}</span></li>)}</ul>
      <ul className="became">{it.worlds.map(id => <li key={id} className={it.lost.includes(id) ? 'gone' : ''}><WorldPicture id={pictureOf(id)} size={40} /><p><b>{nameOf(id)}.</b> {rules.endings[id]?.[it.lost.includes(id) ? 'gone' : 'lived']}</p></li>)}</ul>
      {it.won && !s.card && <p className="note">The game goes on as long as you like.</p>}
      <p className="note">Your freighters fly on from world to world, now and always.</p>
      <div className="row stay"><button type="button" className="btn" autoFocus onClick={close}>{s.card ? 'Pick up the telephone' : it.won ? 'Play on' : 'On with it'}</button></div>
    </section>
  );
}
