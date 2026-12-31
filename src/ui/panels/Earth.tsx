// Beside the launch site: who fills the pads, and what each one is doing.
import { freePads, grounded, matters, padIsBuilt, satelliteIncome, shortMonth } from '../../sim';
import { data } from '../data';
import { After, Do, money, More, Stepper } from '../parts';
import { padWork } from '../scene/Spaceport';
import type { Play } from '../useGame';

/** The sales office picks jobs by itself, so that the clock need not stop for each one. */
export function Office({ play }: { play: Play }) {
  const { office, pads } = play.game;
  const { officeFeePercent, officeAtStart } = data.settings.missions;
  const set = (keep: typeof office) => play.act({ do: 'office', keep });
  return (
    <section className="office">
      <label className="switch">
        <input type="checkbox" role="switch" checked={!!office} onChange={() => set(office ? null : officeAtStart ?? { now: 1, window: 2 })} />
        <span><b>Sales office</b> <small>{office ? `Flies your contracts, and picks small jobs for ${officeFeePercent}% of the pay.` : 'Asleep. You send every rocket.'}</small></span>
      </label>
      {office && (
        <More label={`Small jobs leave ${office.now} ${office.now === 1 ? 'pad' : 'pads'} free. At a window, ${office.window} ${office.window === 1 ? 'is' : 'are'} free`}>
          <ul className="keepfree">
            <li><span>Pads that small jobs leave free</span><Stepper label="pads left for you" value={office.now} most={pads.length} onChange={now => set({ ...office, now })} /></li>
            <li><span>{data.worlds.some((w, i) => i > 0 && !w.of && w.windows.everyMonths > 1 && matters(play.game, w)) ? 'Free at the next window' : `Free when the ${data.worlds[0].name} window opens`}</span><Stepper label="pads free at the window" value={office.window} most={pads.length} onChange={window => set({ ...office, window })} /></li>
          </ul>
        </More>
      )}
    </section>
  );
}

/** A new pad, or why there is no room for one. */
export function NewPad({ play, label }: { play: Play; label: string }) {
  const { most, priceMillions } = data.settings.pads;
  if (play.game.pads.length < most) return <><Do play={play} action={{ do: 'buildPad' }} quiet>{label}, {money(priceMillions)}</Do><After play={play} action={{ do: 'buildPad' }} /></>;
  const yard = data.cargo.find(c => c.port);
  const from = data.worlds.find(w => w.id === yard?.onlyTo[0]);
  return <p className="note">All {most} pads are built.{yard && from ? ` Ships from a ${yard.name.toLowerCase()} on ${from.name} need none.` : ''}</p>;
}

export function EarthCard({ play, jobs, satellite }: { play: Play; jobs: () => void; satellite: () => void }) {
  const s = play.game;
  const free = freePads(s).length;
  const sky = satelliteIncome(data, s);
  const closed = grounded(s);
  return (
    <section className="card earth">
      <h2>Launch site</h2>
      <ul className="padlist">
        {s.pads.map(p => (
          <li key={p.id} className={p.job || closed ? '' : 'free'}>
            <i>{p.id}</i>
            <span>{padWork(p) ?? (padIsBuilt(s, p) ? (closed ? 'Nobody may launch' : 'Free') : `Being built, ready in ${shortMonth(data, p.readyMonth)}`)}</span>
            {p.job ? <small>{shortMonth(data, p.job.endsMonth)}</small> : closed && <small>until {shortMonth(data, closed)}</small>}
          </li>
        ))}
      </ul>
      <div className="row">
        <button type="button" className="btn" onClick={jobs}>{free > 0 ? 'Choose a job' : 'See the jobs'}</button>
        <button type="button" className="btn quiet" onClick={satellite}>Build a satellite</button>
      </div>
      {s.satellites.length > 0 && <p className="note">Your {s.satellites.length} {s.satellites.length === 1 ? 'satellite earns' : 'satellites earn'} {money(sky)} a month.</p>}
      <Office play={play} />
      <NewPad play={play} label="Build a new pad" />
    </section>
  );
}
