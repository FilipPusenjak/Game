// Somebody needs help: which rocket goes, how, and who leads it.
import { useState } from 'react';
import { crewAt, fits, flawOf, freePads, grounded, nextBigWindow, rocketStats, shortMonth, specialOf, specialRisk, type Result } from '../../sim';
import { data } from '../data';
import { After, Do, money, More } from '../parts';
import { Face } from '../scene/Face';
import { Picture } from '../scene/Picture';
import type { Play } from '../useGame';
import { talents } from './Crew';
import { sure } from './Decision';
import { Asks, DrawOne, RocketPick } from './RocketPick';

export function Special({ play, close, draw, pads }: { play: Play; close: () => void; draw: () => void; pads: () => void }) {
  const s = play.game;
  const kind = specialOf(data, s.special!.id);
  const [way, setWay] = useState(kind.ways[0].id);
  const [chosen, setChosen] = useState<number | null>(null);
  const [leader, setLeader] = useState<number | null>(null);
  const [asking, setAsking] = useState(false);
  const able = s.designs.filter(d => fits(data, s, kind, d.build)).sort((a, b) => rocketStats(data, s, a.build).price - rocketStats(data, s, b.build).price);
  const design = s.designs.find(d => d.id === chosen) ?? able[0] ?? s.designs[0];
  const stats = rocketStats(data, s, design.build);
  const people = stats.seats > 0 ? crewAt(s, null).filter(p => !flawOf(data, p.flaw).staysOnEarth) : [];
  const who = people.some(p => p.id === leader) ? leader : null;
  const send = { do: 'special', way, design: design.id, who } as const;
  const busy = freePads(s).length === 0 ? Math.min(...s.pads.map(p => Math.max(p.readyMonth, p.job?.endsMonth ?? 0, grounded(s) ?? 0))) : null;
  return (
    <section className="card decision special" role="dialog" aria-label={kind.name}>
      <div className="scenery"><Picture art={kind.art} /></div>
      <h2>{kind.name}</h2>
      <p className="story">{kind.text}</p>
      <ul className="chips">
        {kind.payMillions > 0 && <li>pays {money(kind.payMillions)}</li>}
        <li>they wait until {shortMonth(data, s.special!.until)}</li>
      </ul>
      <div className="answers ways" role="group" aria-label="How">
        {kind.ways.map(w => (
          <button key={w.id} type="button" className={w.id === way ? 'on' : ''} aria-pressed={w.id === way} onClick={() => setWay(w.id)}>
            <b>{w.name}</b>
            <span>{w.note}</span>
            <span className="tags">
              <i className="plain">{w.months} months</i>
              {s.month + w.months > nextBigWindow(data, s) && <i className="no">its pad misses the next window</i>}
              <i className={specialRisk(data, s, w, design.build) > 6 ? 'no' : 'plain'}>lost {specialRisk(data, s, w, design.build)} in 100</i>
              {w.helps ? <i className="ok">+{w.helps} better odds there</i> : null}
            </span>
          </button>
        ))}
      </div>
      {able.length === 0 ? <><Asks play={play} kind={kind} design={design} /><DrawOne draw={draw} /></> : (
        <>
          <RocketPick play={play} kind={kind} chosen={design.id} choose={setChosen} />
          <Asks play={play} kind={kind} design={design} />
          {people.length > 0 && (
            <div className="aboard">
              <b>Who leads it? <small>+{data.specials.leaderHelps} better odds there, but they could die.</small></b>
              <div className="pick">
                <button type="button" className={who === null ? 'on' : ''} aria-pressed={who === null} onClick={() => setLeader(null)}><span className="nobody" aria-hidden="true" /><span>Nobody</span></button>
                {people.map(p => (
                  <button key={p.id} type="button" className={who === p.id ? 'on' : ''} aria-pressed={who === p.id} title={`${talents(p).join('. ')}. ${flawOf(data, p.flaw).name}`} onClick={() => setLeader(p.id)}>
                    <Face look={p.look} size={38} /><span>{p.name.split(' ')[0]}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          <More label="What it does to your cash"><After play={play} action={send} /></More>
        </>
      )}
      <div className="row stay">
        {able.length > 0 && (busy === null ? <Do play={play} action={send} then={close}>Send {design.name}, {money(-stats.price)}</Do> : (
          <span className="no-help">
            <small className="problem">{busy <= s.special!.until ? `${grounded(s) ? 'Nobody may launch from Earth now' : 'Every launch pad is busy'}. The next one is free in ${shortMonth(data, busy)}, and is kept for this.` : `No launch pad is free before ${shortMonth(data, busy)}.${grounded(s) ? '' : ' You could call off a job.'}`}</small>
            <button type="button" className="btn" onClick={pads}>Look at the pads</button>
          </span>
        ))}
        {asking ? (
          <span className="no-help">
            <span className="tags"><Costs r={kind.missed} /></span>
            <button type="button" className="btn quiet" onClick={() => { play.act({ do: 'special', way: null, design: design.id, who: null }); close(); }}>Tell them no</button>
          </span>
        ) : <><button type="button" className="link" onClick={close}>Decide later</button><button type="button" className="link" onClick={() => setAsking(true)}>We cannot help</button></>}
      </div>
    </section>
  );
}

/** What it costs if nobody goes. */
function Costs({ r }: { r: Result }) {
  const list = sure({ label: '', note: '', now: r });
  return list.length === 0 ? <i className="plain">costs nothing</i> : <>{list.map(x => <i key={x.text} className={x.good ? 'ok' : 'no'}>{x.text}</i>)}</>;
}
