// The card while a ship comes down.
import type { Play } from '../play';
import { SOFT } from '../rules/flight';
import type { CardOf } from '../view';
import { Bar, Key } from './parts';

export function FlightCard({ v, play }: { v: CardOf<'flight'>; play: Play }) {
  const fine = v.sink <= SOFT;
  return (
    <>
      <div className="card gauges">
        <div className="tall" role="img" aria-label={`Height ${Math.round(v.high)} metres`}><i style={{ height: `${Math.min(100, (v.high / 175) * 100)}%` }} /></div>
        <dl>
          <dt>Height</dt><dd>{Math.round(v.high)} <small>m</small></dd>
          <dt>Falling</dt><dd className={fine ? 'good' : v.burn ? 'bad' : ''}>{v.sink.toFixed(1)}</dd>
          <dt>Sideways</dt><dd className={v.side < 4 ? 'good' : ''}>{v.side.toFixed(1)}</dd>
          <dt>To the ring</dt><dd className={v.off < 12 ? 'good' : ''}>{Math.round(v.off)} <small>m</small></dd>
        </dl>
        <label>Fuel</label><Bar value={v.fuel} color={v.fuel < 0.25 ? '#cf4520' : '#ffb52e'} name="Fuel" />
      </div>
      {v.burn && !v.pilot && <div className="shout">Burn!</div>}
      <div className="foot left"><div className="card row">
        <span className="hint"><Key>Space</Key> or the mouse button: burn. <Key>W A S D</Key> lean. Touch down slower than <b>{SOFT}</b>.</span>
        <button type="button" className="btn small quiet" onClick={play.togglePilot}>{v.pilot ? 'I fly myself' : 'Let Biscuit fly'}</button>
      </div></div>
    </>
  );
}
