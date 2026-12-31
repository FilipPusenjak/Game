// The launch site: what stands on every pad, and the customers who want something flown.
import { useState } from 'react';
import {
  bestRocket, checkFit, endsIfSigned, freeForWindow, freePads, halves, likelyEachMonth, missionOf, padIsBuilt, payPercent, rocketStats, satelliteStats, shortMonth,
  type Offer, type Pad,
} from '../../sim';
import { data } from '../data';
import { Do, money, More, Panel } from '../parts';
import { RocketPicture } from '../scene/Rocket';
import { NewPad, Office } from './Earth';
import type { Play } from '../useGame';

const ICONS: Record<string, string> = {
  phoneSatellites: 'M11 11h8v8h-8zM2 12h7v6H2zM21 12h7v6h-7zM15 19v6M10 25h10',
  studentSatellites: 'M4 6h8v8H4zM17 4h8v8h-8zM8 18h8v8H8zM21 17h6v6h-6z',
  stationSupplies: 'M4 9l11 -5 11 5v12l-11 5 -11 -5zM4 9l11 5 11 -5M15 14v12',
  stationRoom: 'M5 9h20v12H5zM2 12v6M28 12v6M11 9v12M19 9v12',
  moonTourists: 'M20 4a11 11 0 1 0 6 16A9 9 0 0 1 20 4z',
  spaceTelescope: 'M3 17l17 -9 4 8 -17 9zM20 8l5 -2 3 7 -4 3M12 21l-3 7M14 20l5 8',
  moonLander: 'M9 8h12v9H9zM15 8V3M9 17l-5 9M21 17l5 9M2 26h5M23 26h5M12 21h6',
  governmentAstronauts: 'M15 4a9 9 0 1 0 .01 0M9 12h12v5a6 3 0 0 1 -12 0zM8 22l-3 6M22 22l3 6',
  spaceJunk: 'M6 9h18l-2 18H8zM3 9h24M12 9V5h6v4M12 14v8M18 14v8',
  secretBox: 'M5 12h20v14H5zM10 12V9a5 5 0 0 1 10 0v3M15 17v4',
  rushJob: 'M17 2L6 17h8l-2 11 12 -16h-9z',
  sunProbe: 'M15 9a6 6 0 1 0 .01 0M15 2v3M15 25v3M2 15h3M25 15h3M6 6l2 2M22 22l2 2M24 6l-2 2M8 22l-2 2',
  spaceMedicine: 'M12 4h6v6h6v8h-6v6h-6v-6H6v-8h6z',
  hotelGuests: 'M4 7v17M4 19h22v5M26 19a7 5 0 0 0 -7 -5h-7v5M8 12a2 2 0 1 0 .01 0',
  filmCrew: 'M3 9h16v13H3zM19 14l8 -5v13l-8 -5M8 5a2 2 0 1 0 .01 0M14 5a2 2 0 1 0 .01 0',
};
const plain = 'M15 4a11 11 0 1 0 .01 0';

export function Missions({ play, close, draw }: { play: Play; close: () => void; draw: () => void }) {
  const s = play.game;
  const free = freePads(s).length;
  const { missions } = data.settings;
  const pay = payPercent(data, s);
  return (
    <Panel wide title="Missions" note={free ? `${free} ${free === 1 ? 'pad is' : 'pads are'} free. Choose a job.` : 'Every pad is busy, so you cannot sign now.'} onClose={close}>
      <ul className="site">
        {s.pads.map(p => <PadCard key={p.id} play={play} pad={p} />)}
        <li className="pad new"><NewPad play={play} label="New pad" /></li>
      </ul>
      <Office play={play} />
      <h3>Customers{pay < 100 && <small> pay {pay}% of the first prices. Each person on {data.worlds[0].name} wins back {missions.fameForEachPersonPercent}%.</small>}</h3>
      <div className="jobs">
        {[...s.offers].sort((a, b) => a.place - b.place).map(o => <Job key={o.id} play={play} offer={o} draw={draw} free={free > 0} />)}
      </div>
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
          <span>{padIsBuilt(s, pad) ? 'Free. Small jobs only.' : `Ready in ${shortMonth(data, pad.readyMonth)}`}</span>
        </div>
      </li>
    );
  }
  const name = job.kind === 'mission' ? missionOf(data, job.mission).name : job.kind === 'satellite' ? `Your satellite: ${satelliteStats(data, job.satellite).job.name.toLowerCase()}` : job.what;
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
  const checks = checkFit(data, s, kind, design.build, stats);
  const ok = checks.every(c => c.ok);
  const { first, rest } = halves(data, offer.pay);
  const ends = endsIfSigned(data, s, offer);
  const intime = freeForWindow(data, s, offer);
  const last = offer.until === s.month;
  return (
    <article className="job">
      <header>
        <svg width={44} height={44} viewBox="0 0 30 30" aria-hidden="true"><path d={ICONS[kind.id] ?? plain} fill="none" stroke="currentColor" strokeWidth={2.1} strokeLinejoin="round" strokeLinecap="round" /></svg>
        <div><h4>{kind.name}</h4><small>{ends - s.month} months{intime ? '' : <b className="late">, misses the Mars window</b>}</small></div>
        <p className="keep"><b>{money(offer.pay - stats.price)}</b><small>for you</small></p>
      </header>
      <ul className="asks" aria-label={`What the job needs, compared with ${design.name}`}>
        {checks.map(c => <li key={c.words} className={c.ok ? '' : 'no'}>{c.words}</li>)}
      </ul>
      {likelyEachMonth(data, s, offer, stats) < data.settings.pads.smallJobsMillions && <small className="problem">An empty pad earns more than this job.</small>}
      {last && <small className="problem">They leave at the end of this month.</small>}
      {best || ok ? (free && <Do play={play} action={{ do: 'fly', offer: offer.id, design: design.id }} then={() => setChosen(null)}>Fly it with {design.name}</Do>) : (
        <span className="do"><button type="button" className="btn quiet" onClick={draw}>Draw a rocket for it</button><small>None of your rockets can do this.</small></span>
      )}
      <More label="Details and other rockets">
        <p>{kind.note}{kind.done?.science ? ` Brings ${kind.done.science} science if it flies.` : ''}</p>
        <div className="pick" role="group" aria-label="Rocket">
          {s.designs.map(d => {
            const fine = checkFit(data, s, kind, d.build).every(c => c.ok);
            return (
              <button key={d.id} type="button" className={`${d.id === design.id ? 'on' : ''} ${fine ? '' : 'unfit'}`} aria-pressed={d.id === design.id} title={fine ? d.name : `${d.name} does not fit`} onClick={() => setChosen(d.id)}>
                <RocketPicture parts={d.build} paint={d.paint} height={48} />
                <span>{d.name}</span>
              </button>
            );
          })}
        </div>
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
