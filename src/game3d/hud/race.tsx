// What one needs to know in a race, and nothing that one would have to read.
import type { Play } from '../play';
import { LANE, laneAt, RAMP } from '../rules/race';
import type { CardOf } from '../view';
import { Key } from './parts';

/** The lane from above, drawn once. */
const way = `M${LANE.filter((_, i) => i % 6 === 0).map(p => `${p.x.toFixed(0)} ${p.z.toFixed(0)}`).join('L')}Z`;
const line = laneAt(0);
const ramp = laneAt(RAMP.s + RAMP.long);
function Map({ v }: { v: CardOf<'race'> }) {
  return (
    <svg className="lane" viewBox="-276 286 212 146" width="196" height="135" role="img" aria-label="The lane from above">
      <path d={way} fill="none" stroke="#3a2230" strokeOpacity="0.55" strokeWidth="17" strokeLinejoin="round" />
      <path d={way} fill="none" stroke="#fff6ea" strokeWidth="10.500" strokeLinejoin="round" />
      <path d={`M${line.x} ${line.z - 7}v14`} stroke="#3a2230" strokeWidth="4.500" strokeDasharray="3.500 2" />
      <path d={`M${ramp.x - 6} ${ramp.z - 5}l6 5l-6 5`} fill="none" stroke="#e4572e" strokeWidth="3.200" strokeLinecap="round" strokeLinejoin="round" />
      {v.ghost && <circle cx={v.ghost[0]} cy={v.ghost[1]} r="6.500" fill="#1fa7a8" stroke="#e8fffb" strokeWidth="2.400" />}
      <circle cx={v.her[0]} cy={v.her[1]} r="7.500" fill="#7b3fc4" stroke="#ffc54a" strokeWidth="2.600" />
      <circle cx={v.me[0]} cy={v.me[1]} r="8.500" fill="#e4572e" stroke="#fff" strokeWidth="3" />
    </svg>
  );
}

const clock = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
export function RaceCard({ v, play }: { v: CardOf<'race'>; play: Play }) {
  const runs = v.state === 'race';
  return (
    <>
      {(runs || v.state === 'done') && <div className="race-map">
        <Map v={v} />
        <div className="race-clock"><b>{clock(v.time)}</b>{v.best !== null && <small> best {clock(v.best)}</small>}</div>
      </div>}
      {runs && <div className={`race-place${v.first ? ' first' : ''}`}>
        <b>{v.first ? '1st' : '2nd'}</b>
        <span>{v.gap < 3 ? 'side by side' : v.gap > 250 ? (v.first ? 'far in front' : 'far behind her') : `${Math.round(v.gap)} m ${v.first ? 'in front' : 'behind her'}`}<i>Round {v.round} of {v.rounds}</i></span>
      </div>}
      {v.tip && !v.wrong && (
        <div className={`race-tip l${v.level}`}>
          {v.tip === 'gas' ? <><Key>W</Key> go</> : v.tip === 'go' ? <b>Let go!</b> : v.tip === 'spin' ? <><Key>Space</Key> spin</> : v.tip === 'hold'
            ? <><b>Keep sliding</b><span className="race-ripe"><i style={{ width: `${v.charge * 100}%` }} /></span></>
            : <><Key>Space</Key> + <Key>{v.tip === 'left' ? 'A' : 'D'}</Key> hold both, and slide</>}
        </div>
      )}
      {runs && (v.wrong || v.off) && <div className="shout soft-shout">{v.wrong ? 'The other way round' : 'Press R: back on the lane'}</div>}
      {v.toast && <div className="jumped race-toast" key={v.toast.n}>{v.toast.text}{v.toast.small && <small>{v.toast.small}</small>}</div>}
      {v.state !== 'done' && <div className="foot left drives"><div className="card row">
        {(!v.learnt || v.state !== 'race') && <span className="hint"><Key>W A S D</Key> drive. <Key>Space</Key> in a bend: slide. Let go when it is blue.</span>}
        {v.learnt && runs && <span className="hint"><Key>R</Key> back on the lane</span>}
        {v.helper && <button type="button" className="btn small quiet" onClick={e => { e.currentTarget.blur(); play.togglePilot(); }}>{v.pilot ? 'I drive myself' : v.helper}</button>}
      </div></div>}
    </>
  );
}
