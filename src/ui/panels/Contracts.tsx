// Long contracts: those that run now with a row of rockets to count, and new ones to sign.
import { useState } from 'react';
import {
  wantsCustomers, contractLeaves, contractOf, contractPlan, customerOf, fits, missionOf, onPads, rocketFor, rocketStats, shortMonth, stillToStart,
  type Contract, type ContractOffer, type LongContract,
} from '../../sim';
import { data } from '../data';
import { After, Do, money, More } from '../parts';
import type { Play } from '../useGame';
import { Asks, DrawOne, JobIcon, RocketPick } from './RocketPick';

export function Contracts({ play, draw }: { play: Play; draw: () => void }) {
  const s = play.game;
  const { most } = data.contracts;
  return (
    <>
      <div className="jobs">
        {s.contracts.map(c => <Running key={c.id} play={play} contract={c} />)}
        {[...s.contractOffers].sort((a, b) => a.place - b.place).map(o => <Offered key={o.id} play={play} offer={o} draw={draw} />)}
      </div>
      {s.contracts.length >= most && <p className="note">You have {most} contracts, and more you cannot promise. New customers come when one is done.</p>}
    </>
  );
}

function Top({ kind, right, small, wanted }: { kind: LongContract; right: string; small: string; /** the month in which the other company signs it */ wanted?: number }) {
  const customer = customerOf(data, kind.customer);
  return (
    <>
      <p className="customer" style={{ background: customer.colour }}>{customer.name}</p>
      {wanted !== undefined && <p className="ribbon">{data.rival.short} signs this in {shortMonth(data, wanted)}</p>}
      <header>
        <JobIcon id={kind.mission} />
        <h4>{kind.name}</h4>
        <p className="keep"><b>{right}</b><small>{small}</small></p>
      </header>
    </>
  );
}

/** One small rocket for every flight: flown, standing on a pad, or still to come. */
function Row({ all, flown, ready }: { all: number; flown: number; ready: number }) {
  return (
    <div className="flightrow" role="img" aria-label={`${flown} of ${all} rockets have flown, ${ready} ${ready === 1 ? 'stands' : 'stand'} on a launch pad`}>
      {Array.from({ length: all }, (_, i) => (
        <svg key={i} viewBox="0 0 20 34" className={i < flown ? 'flown' : i < flown + ready ? 'ready' : ''}><path d="M10 2c5 5 6 10 6 15v7H4v-7C4 12 5 7 10 2zM4 18l-3 8h3zM16 18l3 8h-3z" />{i < flown && <path className="tick" d="M6.5 15.5l2.6 3 4.6 -6" />}</svg>
      ))}
    </div>
  );
}

const Prize = ({ kind, bonus }: { kind: LongContract; bonus: number }) => <p className="bonus"><b>At the end: {money(bonus)}</b><span>{kind.done.gives}.</span></p>;

/** When it would be done, and whether that is soon enough. */
function When({ ends, until }: { ends: number | null; until: number }) {
  if (ends !== null && ends <= until) return <small>Done in about {shortMonth(data, ends)}. They allow until {shortMonth(data, until)}.</small>;
  return <small className="problem">Too slow: {ends === null ? 'it would take many years' : `done in about ${shortMonth(data, ends)}`}, and they allow until {shortMonth(data, until)}. More free pads would help.</small>;
}

function Offered({ play, offer, draw }: { play: Play; offer: ContractOffer; draw: () => void }) {
  const s = play.game;
  const kind = contractOf(data, offer.kind);
  const job = missionOf(data, kind.mission);
  const [chosen, setChosen] = useState<number | null>(null);
  const best = rocketFor(data, s, offer.kind);
  const design = s.designs.find(d => d.id === chosen) ?? best ?? s.designs[0];
  const stats = rocketStats(data, s, design.build);
  const sign = { do: 'contract', offer: offer.id, design: design.id } as const;
  return (
    <article className="job contract">
      <Top kind={kind} right={money(contractLeaves(data, s, offer, design))} small="for you" wanted={offer.wanted} />
      <ul className="chips">
        <li>{kind.flights} flights</li>
        <li>{kind.atOnce === 1 ? 'one at a time' : `${kind.atOnce} at a time`}</li>
        <li>{job.months} months each</li>
      </ul>
      <Asks play={play} kind={job} design={design} />
      <Prize kind={kind} bonus={offer.bonus} />
      {best || fits(data, s, job, design.build, stats) ? (
        <>
          <When ends={contractPlan(data, s, offer)[offer.id]} until={s.month + kind.months} />
          <Do play={play} action={sign} then={() => setChosen(null)}>Sign with {design.name}</Do>
        </>
      ) : <DrawOne draw={draw} />}
      <More label="Details and other rockets">
        <p>{kind.note}</p>
        <RocketPick play={play} kind={job} chosen={design.id} choose={setChosen} />
        <dl className="sums">
          <div><dt>They pay for each flight</dt><dd>{money(offer.pay)}</dd></div>
          <div><dt>{design.name} costs</dt><dd>{money(-stats.price)}</dd></div>
          <div><dt>Bonus when all have flown</dt><dd>{money(offer.bonus)}</dd></div>
          <div><dt>A pad earns each month, about</dt><dd>{money(contractLeaves(data, s, offer, design) / (kind.flights * job.months))}</dd></div>
          <div><dt>Fails</dt><dd>{stats.risk} in 100</dd></div>
          <div><dt>Too late, and you lose</dt><dd>{data.contracts.lateConfidence} confidence</dd></div>
          {offer.wanted !== undefined && <div><dt>If {data.rival.short} signs it</dt><dd>the customer stays there for {data.rival.customers.keepMonths / 12} years, and {data.rival.short} is {data.rival.customers.months} months faster</dd></div>}
          <div><dt>They wait until</dt><dd>{shortMonth(data, offer.until)}</dd></div>
        </dl>
        <p>The pay stays the same for all flights, also when prices fall. A rocket that is lost does not count, and you may fly another one.</p>
        <After play={play} action={sign} />
      </More>
    </article>
  );
}

function Running({ play, contract: c }: { play: Play; contract: Contract }) {
  const s = play.game;
  const [asking, setAsking] = useState(false);
  const kind = contractOf(data, c.kind);
  const job = missionOf(data, kind.mission);
  const design = s.designs.find(d => d.id === c.design);
  const ready = onPads(s, c.id);
  return (
    <article className="job contract signed">
      <Top kind={kind} right={`${c.flown} of ${kind.flights}`} small="flown" />
      <Row all={kind.flights} flown={c.flown} ready={ready} />
      <Prize kind={kind} bonus={c.bonus} />
      <When ends={contractPlan(data, s)[c.id]} until={c.until} />
      {!s.office && stillToStart(data, s, c) > 0 && ready < kind.atOnce && <Do play={play} action={{ do: 'contractFly', contract: c.id }}>Fly the next one</Do>}
      {design && !fits(data, s, job, design.build) && <small className="problem">{design.name} no longer fits. Choose another rocket.</small>}
      <More label={`Flies with ${design?.name ?? 'nothing'}`}>
        <RocketPick play={play} kind={job} chosen={c.design} choose={id => play.act({ do: 'contractRocket', contract: c.id, design: id })} />
        <p>{money(c.pay)} for each flight. {s.office ? 'Your sales office sends the next rocket when a pad is free, and leaves the pads you want for the next window.' : 'Your sales office sleeps, so you send every rocket yourself.'}</p>
        {asking ? (
          <>
            <p>You lose the bonus and {data.contracts.lateConfidence} confidence. Rockets on a pad still fly.{wantsCustomers(data, s) && ` The customer goes to ${data.rival.short}.`}</p>
            <Do play={play} action={{ do: 'contractEnd', contract: c.id }} quiet>Leave this contract</Do>
          </>
        ) : <button type="button" className="link" onClick={() => setAsking(true)}>Leave this contract</button>}
      </More>
    </article>
  );
}
