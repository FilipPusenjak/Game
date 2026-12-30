// The key screen: every vital good, how much still comes from Earth, and how long it lasts.
import { useState } from 'react';
import {
  cargoOf, eventOf, expectedCash, flightPrice, forecast, freePads, gameData, monthName, nextPossibleLanding, nextWindow, packEssentials, peopleIn, percentFromEarth, planMonth, rulesFor, shortMonth,
  windowOpen, type Flow, type GameState, type Good, type Plan, type World,
} from '../../sim';
import { money, Tag } from '../parts';
import { Skyline } from '../Skyline';
import type { Play } from '../useGame';
import { HoldBox, OnTheirOwn } from './Hold';

export function WorldScreen({ play, world, go }: { play: Play; world: World; go: (tab: 'company' | 'load') => void }) {
  const s = play.game;
  const data = rulesFor(gameData, s, world.id);
  const colony = s.colonies[world.id];
  const flying = s.flights.filter(f => f.world === world.id);
  const [open, setOpen] = useState<string | null>(null);

  if (colony.people === 0) return <RoadTo play={play} world={world} go={go} />;

  const plan = planMonth(data, colony, s.month);
  const alone = forecast(gameData, s, world);
  const helped = flying.length > 0 ? forecast(gameData, s, world, { flights: flying }) : null;
  const landing = flying.length > 0 ? Math.min(...flying.map(f => f.lands)) : nextPossibleLanding(world, s);
  const first = data.goods.filter(g => alone.runsOut[g.id] !== null).sort((a, b) => alone.runsOut[a.id]! - alone.runsOut[b.id]!)[0];
  const scale = 72;

  return (
    <>
      <section>
        <Skyline game={s} world={world} />
        {s.events.map(e => (
          <p key={e.id} className="trouble">
            <strong>{eventOf(data, e.id).name}</strong> until {monthName(data, e.ends)}. {eventOf(data, e.id).note}
          </p>
        ))}
        <h2 className="headline">
          {first ? (
            <>
              If no more ships came, {first.name.toLowerCase()} would run out first, in {monthName(data, alone.runsOut[first.id]!)}.
            </>
          ) : (
            'Everything would last more than ten years without another ship.'
          )}
        </h2>
        <p className="lead">
          {flying.length > 0
            ? `${flying.reduce((n, f) => n + f.ships.length, 0)} ship${flying.reduce((n, f) => n + f.ships.length, 0) === 1 ? ' is' : 's are'} on the way and will land in ${monthName(data, landing)}.`
            : `The next ship you could send would land in ${monthName(data, landing)}.`}{' '}
          {colony.people} {colony.people === 1 ? 'person lives' : 'people live'} here
          {plan.jobs > 0 && `, and ${plan.jobs} ${plan.jobs === 1 ? 'has a job' : 'have jobs'} running machines`}.
        </p>
        {windowOpen(world, s.month) && !s.hold && !flying.some(f => f.launched === s.month) && (
          <button type="button" onClick={() => go('load')}>
            The window is open: load the ships
          </button>
        )}
      </section>

      {s.hold?.world === world.id ? (
        <OnTheirOwn game={s} world={world} />
      ) : (
        <HoldBox
          play={play}
          world={world}
          weak={data.goods.filter(g => statusOf(world, plan.flows[g.id], alone.runsOut[g.id], helped ? helped.runsOut[g.id] : undefined, landing).tone !== 'good').map(g => g.name.toLowerCase())}
        />
      )}

      <section className="goods" aria-label={`What ${world.name} needs`}>
        <div className="goods-head">
          <span>Vital good</span>
          <span>Where it comes from this month</span>
          <span>How long it lasts with no more ships and ordinary luck</span>
        </div>
        {data.goods.map(good => (
          <GoodRow
            key={good.id}
            game={s}
            world={world}
            good={good}
            plan={plan}
            runsOut={alone.runsOut[good.id]}
            withShips={helped ? helped.runsOut[good.id] : undefined}
            landing={landing}
            scale={scale}
            open={open === good.id}
            onToggle={() => setOpen(open === good.id ? null : good.id)}
          />
        ))}
        <p className="key">
          <i className="made" /> made on {world.name} <i className="own" /> from {world.name}’s own store <i className="earth" /> from Earth <i className="missing" /> missing
        </p>
      </section>

      <Machines game={s} world={world} plan={plan} />
    </>
  );
}

const WHY_IDLE = { broken: 'broken', noWorkers: 'waiting for workers', noPower: 'waiting for power', spare: 'not needed now', useless: 'able to make nothing this month' };

function Machines({ game: s, world, plan }: { game: GameState; world: World; plan: Plan }) {
  const data = rulesFor(gameData, s, world.id);
  const colony = s.colonies[world.id];
  const kinds = data.cargo.filter(k => colony.machines.some(m => m.cargo === k.id));
  return (
    <section>
      <h2>Machines on {world.name}</h2>
      <table className="sums machines">
        <tbody>
          {kinds.map(kind => {
            const all = colony.machines.filter(m => m.cargo === kind.id);
            const running = plan.running.filter(m => m.cargo === kind.id).length;
            const idle = plan.idle.filter(i => i.machine.cargo === kind.id);
            const waiting = all.filter(m => m.repair && m.repair.tonnes > 0).length;
            const reasons = Object.entries(WHY_IDLE)
              .map(([why, words]) => ({ words, n: idle.filter(i => i.why === why).length }))
              .filter(r => r.n > 0)
              .map(r => `${r.n} ${r.words}`);
            const ends = kind.wearsOutAfterMonths ? Math.min(...all.map(m => m.arrived)) + kind.wearsOutAfterMonths : null;
            return (
              <tr key={kind.id}>
                <td>
                  {all.length} {all.length === 1 ? kind.name.toLowerCase() : kind.plural.toLowerCase()}
                </td>
                <td className={idle.some(i => i.why !== 'spare') ? 'no' : ''}>
                  {idle.length === 0 ? 'All running' : `${running} running, ${reasons.join(', ')}`}
                  {waiting > 0 && ` (${waiting} with no parts to mend ${waiting === 1 ? 'it' : 'them'})`}
                </td>
                <td>{ends === null ? 'Never wears out' : `First wears out in ${monthName(data, ends)}`}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

interface RowProps {
  game: GameState;
  world: World;
  good: Good;
  plan: Plan;
  runsOut: number | null;
  withShips?: number | null;
  landing: number;
  scale: number;
  open: boolean;
  onToggle: () => void;
}

function GoodRow({ game: s, world, good, plan, runsOut, withShips, landing, scale, open, onToggle }: RowProps) {
  const data = gameData;
  const flow = plan.flows[good.id];
  const percent = percentFromEarth(flow);
  const status = statusOf(world, flow, runsOut, withShips, landing);
  const width = (m: number) => `${Math.min(100, Math.max(0, (100 * (m - s.month)) / scale))}%`;
  return (
    <article className="vital">
      <div>
        <h3>{good.name}</h3>
        <p className="percent">
          {percent}% <small>from Earth</small>
        </p>
        <Tag tone={status.tone}>{status.words}</Tag>
      </div>
      <div>
        <SourceBar flow={flow} />
        <p className="sources">{sources(flow, world)}</p>
        <button type="button" className="link" aria-expanded={open} onClick={onToggle}>
          {open ? 'Hide the sums' : 'Show the sums'}
        </button>
        {open && <Sums game={s} world={world} good={good} plan={plan} />}
      </div>
      <div>
        <div className="lasts">
          <i className={`bar ${status.tone}`} style={{ width: runsOut === null ? '100%' : width(runsOut) }} />
          <i className="landing" style={{ left: width(landing) }} />
        </div>
        <p>
          {runsOut === null ? 'More than 10 years' : runsOut <= s.month ? 'Short now' : `Until ${monthName(data, runsOut)}`}
          <br />
          <small>
            {withShips !== undefined && withShips !== runsOut
              ? `With the ships on the way: ${withShips === null ? 'more than 10 years' : shortMonth(data, withShips)}`
              : `Line: a ship can land in ${shortMonth(data, landing)}`}
          </small>
        </p>
      </div>
    </article>
  );
}

export function statusOf(world: World, flow: Flow, runsOut: number | null, withShips: number | null | undefined, landing: number): { words: string; tone: 'good' | 'bad' | 'plain' } {
  if (flow.missing > 0) return { words: `Short by ${Math.ceil((100 * flow.missing) / flow.need)}%`, tone: 'bad' };
  if (runsOut !== null && runsOut <= landing) return { words: 'Runs out before help can land', tone: 'bad' };
  const lasts = withShips === undefined ? runsOut : withShips;
  if (lasts === null || lasts > landing + world.windows.everyMonths) return { words: 'Would last through a missed window', tone: 'good' };
  return { words: 'Fine until the next ship', tone: 'plain' };
}

function SourceBar({ flow }: { flow: Flow }) {
  const part = (x: number) => (flow.need > 0 ? `${(100 * x) / flow.need}%` : '0%');
  return (
    <div className="source" role="img" aria-label={`Made here ${part(flow.made)}, own store ${part(flow.ownStore)}, from Earth ${part(flow.earth)}, missing ${part(flow.missing)}`}>
      <i className="made" style={{ width: part(flow.made) }} />
      <i className="own" style={{ width: part(flow.ownStore) }} />
      <i className="earth" style={{ width: part(flow.earth) }} />
      <i className="missing" style={{ width: part(flow.missing) }} />
    </div>
  );
}

function sources(flow: Flow, world: World): string {
  const of = (x: number) => Math.round((100 * x) / flow.need);
  const list = [
    flow.made > 0 && `${of(flow.made)}% made on ${world.name}`,
    flow.ownStore > 0 && `${of(flow.ownStore)}% from its own store`,
    flow.earth > 0 && `${of(flow.earth)}% from Earth`,
    flow.missing > 0 && `${of(flow.missing)}% missing`,
  ].filter(Boolean);
  return list.length ? list.join(', ') + '.' : 'None needed yet.';
}

const amount = (x: number) => (Math.abs(x) >= 100 ? Math.round(x).toLocaleString('en-US') : String(Math.round(x * 100) / 100));

function Sums({ game: s, world, good, plan }: { game: GameState; world: World; good: Good; plan: Plan }) {
  const data = rulesFor(gameData, s, world.id);
  const colony = s.colonies[world.id];
  const flow = plan.flows[good.id];
  const makers = new Map<string, number>();
  for (const m of plan.running) if (cargoOf(data, m.cargo).makes?.[good.id]) makers.set(m.cargo, (makers.get(m.cargo) ?? 0) + 1);
  const store = colony.stores[good.id];
  const per = good.unit === 'person-months' ? ' people' : ` ${good.unit}`;
  return (
    <ul className="detail">
      <li>
        Needed this month: {good.unit === 'person-months' ? `enough for ${amount(flow.need)} people` : `${amount(flow.need)} ${good.unit}`}.
      </li>
      {[...makers].map(([id, n]) => {
        const kind = cargoOf(data, id);
        const ends = kind.wearsOutAfterMonths ? Math.min(...colony.machines.filter(m => m.cargo === id).map(m => m.arrived)) + kind.wearsOutAfterMonths : null;
        return (
          <li key={id}>
            {n} {n === 1 ? kind.name.toLowerCase() : kind.plural.toLowerCase()} can supply {amount(n * kind.makes![good.id])}
            {per}.{ends !== null && ` Counts as Earth, because it wears out (the first in ${monthName(data, ends)}) and only a ship can replace it.`}
          </li>
        );
      })}
      {good.id in world.stores && (
        <li>
          In store: {amount(store.earth)} from Earth and {amount(store.local)} made on {world.name}, out of {world.stores[good.id]} at most
          {good.unit === 'person-months' ? ` (${amount((store.earth + store.local) / Math.max(1, colony.people))} months for ${colony.people} people)` : ` ${good.unit}`}.
        </li>
      )}
      {good.localAtMostPercent < 100 && <li>Only {good.localAtMostPercent}% of any repair can use parts made on {world.name}. The rest, such as electronics, must come from Earth.</li>}
      <li>{good.note}</li>
    </ul>
  );
}

/** Before anyone lives there: what the first flight will cost, and whether you can pay for it. */
function RoadTo({ play, world, go }: { play: Play; world: World; go: (tab: 'company' | 'load') => void }) {
  const s = play.game;
  const data = rulesFor(gameData, s, world.id);
  const flying = s.flights.find(f => f.world === world.id);
  const window = nextWindow(world, s.month);
  const people = data.cargo.find(c => c.type === 'people' && c.onlyTo.includes(world.id));
  const firstLoad = people ? packEssentials(data, s, world, { [people.id]: data.settings.packing.firstFlightPeople }) : {};
  const price = flightPrice(data, world, firstLoad);
  const cashThen = expectedCash(data, s, window, true);
  const open = window === s.month;
  const four = data.settings.packing.firstFlightPeople;
  const steps = [
    { done: freePads(s).length === 0 || open, text: 'Put every launch pad to work.', more: 'Customers pay you every month.', where: 'company' as const },
    {
      done: s.cash >= price,
      text: `Save ${money(price)}.`,
      more: s.cash >= price ? 'You have enough.' : open ? `You have ${money(s.cash)}.` : `Keep every pad busy and you will have about ${money(cashThen)} when the window opens.`,
      where: 'company' as const,
    },
    { done: s.pads.some(p => !p.job || p.job.endsMonth <= window), text: `Have a pad free in ${monthName(data, window)}.`, more: 'Mars ships can only leave in that month.', where: 'company' as const },
    { done: false, text: `Load ${four} people and everything they need.`, more: open ? 'The window is open now.' : `They land ${world.travelMonths} months later.`, where: 'load' as const },
  ];
  return (
    <>
      <section>
        <Skyline game={s} world={world} />
        <h2 className="headline">{flying ? `${flying.ships.reduce((n, l) => n + peopleIn(data, l), 0)} people are on their way to ${world.name}.` : `Nobody lives on ${world.name} yet.`}</h2>
        {flying ? (
          <p className="lead">They land in {monthName(data, flying.lands)}. Until then, get the money ready for the next flight.</p>
        ) : (
          <>
            <p className="lead">Your goal is a colony that can live through a missed launch window without a single ship from Earth. It starts with one ship in {monthName(data, window)}.</p>
            <ol className="steps">
              {steps.map(x => (
                <li key={x.text} className={x.done ? 'done' : ''}>
                  <strong>{x.text}</strong> {x.done && <Tag tone="good">Ready</Tag>}
                  <p>
                    {x.more}{' '}
                    {!x.done && (x.where === 'company' || open) && (
                      <button type="button" className="link" onClick={() => go(x.where)}>
                        {x.where === 'load' ? 'Load the first ship' : 'Go to Company'}
                      </button>
                    )}
                  </p>
                </li>
              ))}
            </ol>
          </>
        )}
      </section>
      <section className="goods waiting">
        {data.goods.map(g => (
          <article className="vital" key={g.id}>
            <div>
              <h3>{g.name}</h3>
            </div>
            <p>Starts at 100% from Earth when people land.</p>
          </article>
        ))}
        <p className="lead">You win by bringing these down. Anything from Earth runs out on a date. Anything made on {world.name} keeps coming.</p>
      </section>
    </>
  );
}

