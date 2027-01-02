// The card while a ship comes down, and the three cards of the moment when it is too heavy.
import type { Choice } from '../flow';
import type { Play } from '../play';
import { SOFT } from '../rules/flight';
import type { CardOf } from '../view';
import { Bar, Key } from './parts';

export function FlightCard({ v, play }: { v: CardOf<'flight'>; play: Play }) {
  const fine = v.sink <= SOFT;
  const lead = v.lead ?? null;
  if (v.cargo) return <>{v.remote && <Remote how={v.remote} />}<CargoCards {...v.cargo} pick={n => play.mode.press(`Digit${n}`)} /></>;
  return (
    <>
      {v.remote && <Remote how={v.remote} />}
      <div className="card gauges">
        <div className="tall" role="img" aria-label={`Height ${Math.round(v.high)} metres`}><i style={{ height: `${Math.min(100, (v.high / 175) * 100)}%` }} /></div>
        <dl>
          <dt>Height</dt><dd>{Math.round(v.high)} <small>m</small></dd>
          <dt>Falling</dt><dd className={fine ? 'good' : v.burn ? 'bad' : ''}>{v.sink.toFixed(1)}</dd>
          {!v.bare && <>
            <dt>Sideways</dt><dd className={v.side < 4 ? 'good' : ''}>{v.side.toFixed(1)}</dd>
            <dt>To the ring</dt><dd className={v.off < 12 ? 'good' : ''}>{Math.round(v.off)} <small>m</small></dd>
          </>}
        </dl>
        <label>Fuel</label><Bar value={v.fuel} color={v.fuel < 0.25 ? '#cf4520' : '#ffb52e'} name="Fuel" />
      </div>
      {v.time !== undefined && <div className="card clock"><b>{v.time.toFixed(1)}</b><small>seconds</small>{lead !== null && Math.abs(lead) >= 0.05 && <em className={lead > 0 ? 'good' : 'bad'}>{lead > 0 ? `${lead.toFixed(1)} ahead of you` : `${(-lead).toFixed(1)} behind you`}</em>}</div>}
      {v.wind && !v.pilot && <div className={`gust${v.wind.now ? ' now' : ''}`} style={{ left: `calc(50% ${v.wind.x > 0 ? '-' : '+'} min(25vw, 300px))` }}><svg width="74" height="74" viewBox="-37 -37 74 74" style={{ transform: `rotate(${Math.atan2(-v.wind.y, v.wind.x)}rad)` }}><path d="M-26 -9H6V-22L30 0 6 22V9H-26z" fill="currentColor" stroke="#3a2230" strokeWidth="3" strokeLinejoin="round" /></svg><b>Wind</b></div>}
      {v.burn && !v.pilot && <div className="shout">Burn!</div>}
      <div className="foot left"><div className="card row">
        {!v.still && <span className="hint"><Key>Space</Key> or the mouse button: burn. <Key>W A S D</Key> lean. Touch down slower than <b>{SOFT}</b>.</span>}
        <button type="button" className="btn small quiet" onClick={play.togglePilot}>{v.pilot ? 'I fly myself' : v.helper ?? 'Let Biscuit fly'}</button>
      </div></div>
    </>
  );
}

const Remote = ({ how }: { how: 'on' | 'snow' }) => <div className={`screen ${how}`} aria-hidden="true"><span>Ship two</span></div>;

const CargoCards = ({ left, cards, pick }: { left: number; cards: Choice[]; pick: (n: number) => void }) => (
  <div className="cargo">
    <div className="fuse" role="img" aria-label={`${Math.ceil(left * 3)} seconds left`}><i style={{ width: `${left * 100}%` }} /></div>
    {cards.map((c, i) => (
      <button type="button" key={c.id} className="card" onPointerDown={() => pick(i + 1)} onClick={() => pick(i + 1)}>
        <Key>{i + 1}</Key><CargoPicture id={c.id} /><b>{c.title}</b><span>{c.note}</span>
      </button>
    ))}
  </div>
);

const INK = '#3a2230';
/** Big enough to be understood without reading. */
function CargoPicture({ id }: { id: string }) {
  const line = { stroke: INK, strokeWidth: 3.4, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
  return (
    <svg width="128" height="96" viewBox="0 0 128 96" aria-hidden="true">
      {id === 'piano' && <g {...line}>
        <path d="M20 14h88v44H20z" fill="#5b3a50" /><path d="M16 9h96v8H16z" fill="#6f4861" /><path d="M14 56h100v13H14z" fill="#fffaf4" />
        {[26, 38, 50, 62, 74, 86, 98].map(x => <path key={x} d={`M${x} 56v13`} strokeWidth="2.2" />)}{[32, 44, 68, 80, 92].map(x => <path key={x} d={`M${x} 57v6`} strokeWidth="5" />)}
        <path d="M14 69h100v8H14z" fill="#5b3a50" /><path d="M22 77v12M106 77v12" strokeWidth="6" /><path d="M46 23h36v22H46z" fill="#ffe9cf" /><path d="M54 31h14M54 37h20" strokeWidth="2.2" />
      </g>}
      {id === 'hens' && <g {...line}>
        <path d="M30 62c-10-14-12-26-20-30 12-3 20 1 26 8 8 4 18 2 24-6 2-12 10-20 20-18 9 2 13 9 12 17-2 26-12 44-34 44-12 0-22-6-28-15z" fill="#fffaf4" />
        <path d="M91 30l14 5-13 6z" fill="#ffb52e" /><path d="M68 17c-1-8 5-10 8-5 2-6 9-6 9 1 5-2 8 3 4 7" fill="#e4572e" /><path d="M93 43c3 5 1 10-3 9-3-1-3-5-1-8" fill="#e4572e" /><circle cx="82" cy="29" r="2.4" fill={INK} />
        <path d="M40 48c6 10 18 12 27 5" fill="none" /><path d="M48 77v11l-7 3M48 88l7 3M62 76v12l-7 3M62 88l7 3" fill="none" stroke="#d98a1e" />
      </g>}
      {id === 'present' && <g {...line}>
        <path d="M28 40h72v48H28z" fill="#7b3fc4" /><path d="M23 27h82v15H23z" fill="#8d52d6" /><path d="M56 27h16v61H56z" fill="#ffc54a" />
        <path d="M64 26C52 26 40 20 42 11c2-8 17-5 22 15zM64 26c12 0 24-6 22-15-2-8-17-5-22 15z" fill="#ffc54a" /><path d="M78 52h18v13H78z" fill="#fffaf4" transform="rotate(-6 87 58)" />
      </g>}
    </svg>
  );
}
