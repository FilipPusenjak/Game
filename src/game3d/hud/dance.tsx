// While one dances there is one key, and how high it has taken one.
import type { Play } from '../play';
import type { CardOf } from '../view';
import { Key } from './parts';

export function DanceCard({ v, play }: { v: CardOf<'dance'>; play: Play }) {
  return (
    <>
      <div className="foot"><div className={`card row dances${v.now ? ' now' : ''}`}>
        <span className="hint"><Key>Space</Key> {v.learns ? 'when your feet touch the ground' : ''}</span>
        {v.learns ? <span className="hint"><Key>W A S D</Key> float to the lanterns</span> : <b>{Math.round(v.best)} m</b>}
      </div></div>
      <div className="foot left"><button type="button" className="btn small quiet" onClick={play.togglePilot}>{v.pilot ? 'I dance myself' : 'Let your feet do it'}</button></div>
    </>
  );
}
