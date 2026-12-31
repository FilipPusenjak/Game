// The launch site: what stands on every pad, and the customers who want something flown.
import { useState } from 'react';
import {
  bestRocket, contractOf, endsIfSigned, fits, freeForWindow, freePads, grounded, halves, likelyEachMonth, missionOf, padIsBuilt, payPercent, rocketStats, shortMonth, specialOf,
  type Offer, type Pad,
} from '../../sim';
import { data } from '../data';
import { Do, money, More, Panel } from '../parts';
import { RocketPicture } from '../scene/Rocket';
import { padWork } from '../scene/Spaceport';
import { Contracts } from './Contracts';
import { NewPad, Office } from './Earth';
import { Asks, DrawOne, JobIcon, RocketPick } from './RocketPick';
import type { Play } from '../useGame';

export function Missions({ play, close, draw, help }: { play: Play; close: () => void; draw: () => void; /** opens the special mission */ help: () => void }) {
  const s = play.game;
  const free = freePads(s).length;
  const { missions } = data.settings;
  const pay = payPercent(data, s);
  const jobs = [...s.offers].sort((a, b) => a.place - b.place).map(o => <Job key={o.id} play={play} offer={o} draw={draw} free={free > 0} />);
  return (
    <Panel wide title="Missions" note={free ? `${free} ${free === 1 ? 'pad is' : 'pads are'} free.` : grounded(s) ? `Nobody may launch until ${shortMonth(data, grounded(s)!)}.` : 'Every pad is busy.'} onClose={close}>
      {s.special && (
        <div className="calls">
          <span><b>{specialOf(data, s.special.id).name}</b><small>A special mission. They wait until {shortMonth(data, s.special.until)}.</small></span>
          <button type="button" className="btn" onClick={help}>Look</button>
        </div>
      )}
      <ul className="site">
        {s.pads.map(p => <PadCard key={p.id} play={play} pad={p} />)}
        <li className="pad new"><NewPad play={play} label="New pad" /></li>
      </ul>
      <h3>Long contracts{pay < 100 && <small> New customers pay {pay}% of the first prices. Each person on {data.worlds[0].name} wins back {missions.fameForEachPersonPercent}%.</small>}</h3>
      <Contracts play={play} draw={draw} />
      {s.office ? <More label={`${jobs.length} small ${jobs.length === 1 ? 'job' : 'jobs'}. Your sales office picks them.`}><div className="jobs">{jobs}</div></More> : <><h3>Small jobs</h3><div className="jobs">{jobs}</div></>}
      <Office play={play} />
    </Panel>
  );
}

function PadCard({ play, pad }: { play: Play; pad: Pad }) {
  const s = play.game;
  const [asking, setAsking] = useState(false);
  const { job } = pad;
  if (!job) {
    return (
      <li className="pad">
        <div className="ground" />
        <div>
          <b>Pad {pad.id}</b>
          <span>{padIsBuilt(s, pad) ? grounded(s) ? 'Empty. Nobody may launch.' : `Free. It earns ${money(data.settings.pads.smallJobsMillions)} a month.` : `Ready in ${shortMonth(data, pad.readyMonth)}`}</span>
        </div>
      </li>
    );
  }
  const contract = job.kind === 'mission' && s.contracts.find(c => c.id === job.contract);
  const name = contract ? contractOf(data, contract.kind).name : padWork(pad);
  const done = Math.min(1, Math.max(0.04, (s.month - job.signed) / Math.max(1, job.endsMonth - job.signed)));
  return (
    <li className="pad">
      <div className="ground"><RocketPicture parts={job.rocket.build} paint={job.rocket.paint} height={82} /></div>
      <div>
      <b>{name}</b>
      <i className="bar"><i style={{ width: `${100 * done}%` }} /></i>
      <span>{job.kind === 'mission' ? `${money(job.toCome)} in ${shortMonth(data, job.endsMonth)}` : `Flies in ${shortMonth(data, job.endsMonth)}`}</span>
      {job.kind === 'mission' && (asking ? (
        <>
          <span>You pay back {money(job.paid)} and lose the rocket.</span>
          <Do play={play} action={{ do: 'callOff', pad: pad.id }} then={() => setAsking(false)} quiet>Call it off</Do>
        </>
      ) : <button type="button" className="link" onClick={() => setAsking(true)}>Call it off</button>)}
      </div>
    </li>
  );
}

function Job({ play, offer, draw, free }: { play: Play; offer: Offer; draw: () => void; /** there is a pad for it */ free: boolean }) {
  const s = play.game;
  const kind = missionOf(data, offer.mission);
  const best = bestRocket(data, s, offer);
  const [chosen, setChosen] = useState<number | null>(null);
  const design = s.designs.find(d => d.id === chosen) ?? best?.design ?? s.designs[0];
  const stats = rocketStats(data, s, design.build);
  const ok = fits(data, s, kind, design.build, stats);
  const { first, rest } = halves(data, offer.pay);
  const ends = endsIfSigned(data, s, offer);
  const intime = freeForWindow(data, s, offer);
  const last = offer.until === s.month;
  return (
    <article className="job">
      <header>
        <JobIcon id={kind.id} />
        <div><h4>{kind.name}</h4><small>{ends - s.month} months{intime ? '' : <b className="late">, misses the Mars window</b>}</small></div>
        <p className="keep"><b>{money(offer.pay - stats.price)}</b><small>for you</small></p>
      </header>
      <Asks play={play} kind={kind} design={design} />
      {likelyEachMonth(data, s, offer, stats) < data.settings.pads.smallJobsMillions && <small className="problem">An empty pad earns more than this job.</small>}
      {last && <small className="problem">They leave at the end of this month.</small>}
      {best || ok ? (free && <Do play={play} action={{ do: 'fly', offer: offer.id, design: design.id }} then={() => setChosen(null)}>Fly it with {design.name}</Do>) : <DrawOne draw={draw} />}
      <More label="Details and other rockets">
        <p>{kind.note}{kind.done?.science ? ` Brings ${kind.done.science} science if it flies.` : ''}</p>
        <RocketPick play={play} kind={kind} chosen={design.id} choose={setChosen} />
        <dl className="sums">
          <div><dt>They pay now</dt><dd>{money(first)}</dd></div>
          <div><dt>And if it flies</dt><dd>{money(rest)}</dd></div>
          <div><dt>{design.name} costs</dt><dd>{money(-stats.price)}</dd></div>
          <div><dt>Left each month, about</dt><dd>{money(likelyEachMonth(data, s, offer, stats))}</dd></div>
          <div><dt>Fails</dt><dd>{stats.risk} in 100</dd></div>
          <div><dt>Pad free again</dt><dd>{shortMonth(data, ends)}</dd></div>
          <div><dt>They wait until</dt><dd>{shortMonth(data, offer.until)}</dd></div>
        </dl>
      </More>
    </article>
  );
}
