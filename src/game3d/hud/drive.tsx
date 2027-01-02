// The cards while one drives, and while one looks around.
import type { Driving } from '../modes/driving';
import type { Look } from '../modes/look';
import type { Play } from '../play';
import type { CardOf } from '../view';
import { Small } from './faces';
import { Bar, Key } from './parts';

export function DriveCard({ v, goal, play }: { v: CardOf<'drive'>; goal: string | null; play: Play }) {
  const mode = play.mode as Driving;
  const close = v.behind !== null && v.behind < 45;
  return (
    <>
      {v.behind !== null && goal && (
        <div className={`goal storm${close ? ' close' : ''}`}>{goal}<b>{v.behind <= 0 ? 'It has got you!' : `${Math.round(v.behind)} m behind you`}</b></div>
      )}
      {v.all > 0 && <div className="card stones"><Small of="stone" size={30} /><b>{v.stones}</b><small>of {v.all}</small></div>}
      <div className="card speed">
        <div className="n">{Math.round(v.speed)}<small> km/h</small></div>
        {v.power !== null && <><label>Battery</label><Bar value={v.power} color={v.power < 0.3 ? '#cf4520' : '#4f9a3f'} name="Battery" /></>}
        {v.far !== null && <label>To {v.to}: <b>{Math.round(v.far)} m</b></label>}
      </div>
      <div className="foot left"><div className="card row">
        <span className="hint"><Key>W A S D</Key> drive. <Key>Space</Key> brake. <Key>Q</Key> look back. <Key>R</Key> back on the way.{v.free && <> <Key>F</Key> get out.</>}</span>
        {v.free && <button type="button" className="btn small quiet" onClick={mode.getOut}>Get out</button>}
        {v.pilot !== null && <button type="button" className="btn small quiet" onClick={play.togglePilot}>{v.pilot ? 'I drive myself' : 'Let Biscuit drive'}</button>}
      </div></div>
      {v.stuck && <div className="shout soft-shout">Stuck? Press R</div>}
    </>
  );
}

export const LookCard = ({ play }: { play: Play }) => (
  <div className="foot">
    <div className="card row"><span className="hint"><Key>drag</Key> turn <Key>wheel</Key> closer <Key>W A S D</Key> move. Click on somebody to talk.</span>
      <button type="button" className="btn small" onClick={(play.mode as Look).getIn}>Drive the rover</button><button type="button" className="btn small quiet" onClick={play.toTitle}>First page</button></div>
  </div>
);
