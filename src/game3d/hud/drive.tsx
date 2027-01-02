// The cards while one drives, and while one looks around.
import type { Driving } from '../modes/driving';
import type { Look } from '../modes/look';
import type { Play } from '../play';
import type { CardOf, Tow } from '../view';
import { Small, Stars } from './faces';
import { Bar, Key } from './parts';
import { SoupPot } from './wish';

/** A tiny picture: the rover, its load, and how tight the rope between them is. */
function TowRope({ v }: { v: Tow }) {
  const tight = Math.max(0, Math.min(1, v.tight / 3));
  const load = v.ahead ? 108 : 20;
  const from = v.ahead ? 78 : 58;
  // Where it hangs it makes a belly, and where it pulls it is a line.
  const gap = Math.max(0, 1 - v.out);
  const belly = v.tight > 0.05 ? 0 : 5 + gap * 22;
  const colour = tight > 0.75 ? '#d6240f' : tight > 0.3 ? '#e4772e' : '#9a7565';
  const word = v.winds ? 'The winch pulls' : v.stuck ? 'Caught on something' : v.ahead ? 'It has overtaken you' : v.comes ? 'It is catching up!' : v.tight > 0.05 ? tight > 0.75 ? 'Very tight' : 'Tight' : 'Slack';
  return (
    <div className={`tow${tight > 0.75 ? ' hard' : ''}${v.comes || v.stuck ? ' look' : ''}`}>
      <svg viewBox="0 7 128 30" width="162" height="38" role="img" aria-label={`The rope to ${v.name}: ${word}`}>
        <path d="M4 35.5h120" stroke="#e2c4ab" strokeWidth="2.5" strokeLinecap="round" />
        <path d={`M${from} 24 Q${(from + load) / 2} ${24 + belly} ${load} 25`} fill="none" stroke={colour} strokeWidth={3.4 - tight * 1.2} strokeLinecap="round" />
        <path d={`M${load - 11} 34.5 q-1 -15 11 -16 q13 1 11.500 16z`} fill="#ffb52e" stroke="#8c5a12" strokeWidth="1.6" />
        <rect x="58" y="19" width="21" height="9.500" rx="3.5" fill="#fbf0e2" stroke="#3a2b38" strokeWidth="1.6" />
        <path d="M66 19a6 6 0 0 1 11 0z" fill="#bfe6f2" stroke="#3a2b38" strokeWidth="1.6" />
        {[62, 68.5, 75].map(x => <circle key={x} cx={x} cy="31" r="3.4" fill="#3a2b38" />)}
      </svg>
      <b>{word}</b>
    </div>
  );
}

export function DriveCard({ v, goal, play }: { v: CardOf<'drive'>; goal: string | null; play: Play }) {
  const mode = play.mode as Driving;
  const close = v.behind !== null && v.behind < 45;
  return (
    <>
      {v.behind !== null && goal && (
        <div className={`goal storm${close ? ' close' : ''}`}>{goal}<b>{v.behind <= 0 ? 'It has got you!' : `${Math.round(v.behind)} m behind you`}</b></div>
      )}
      {v.soup && <SoupPot v={v.soup} />}
      {v.all > 0 && <div className="card stones"><Small of={v.icon ?? 'stone'} size={30} /><b>{v.stones}</b>{v.stars === undefined ? <small>of {v.all}</small> : <Stars n={v.stars} size={19} />}</div>}
      <div className="card speed">
        <div className="n">{Math.round(v.speed)}<small> km/h</small></div>
        {v.power !== null && <><label>Battery</label><Bar value={v.power} color={v.power < 0.3 ? '#cf4520' : '#4f9a3f'} name="Battery" /></>}
        {v.rope && <TowRope v={v.rope} />}
        {v.far !== null && <label>To {v.to}: <b>{Math.round(v.far)} m</b></label>}
      </div>
      <div className="foot left drives"><div className="card row">
        {v.soup ? <span className="hint"><Key>W A S D</Key> drive softly. <Key>Space</Key> brake.</span> : <span className="hint"><Key>W A S D</Key> {v.drag ? 'where you want to go' : 'drive'}. <Key>Space</Key> brake. {v.drag ? <><Key>drag</Key> turn the view. </> : v.rope ? <><Key>E</Key> let go. </> : <><Key>Q</Key> look back. </>}<Key>R</Key> back on the way.</span>}
        {v.free && !v.rope && <button type="button" className="btn small quiet" onClick={mode.getOut}><Key>F</Key> Get out</button>}
        {v.pilot !== null && <button type="button" className="btn small quiet" onClick={play.togglePilot}>{v.pilot ? 'I drive myself' : v.helper ?? 'Let Biscuit drive'}</button>}
      </div></div>
      {v.hook && !v.rope && (v.hook === 'yes'
        ? <button type="button" className="doit" onClick={mode.use}><Key>E</Key> Hook it</button>
        : <div className="doit no">Turn round. The hook is at the back</div>)}
      {v.air !== null && <div className="jumped" key={v.air}>{v.air.toFixed(1)}<small> seconds in the air</small></div>}
      {v.stuck && !v.hook && <div className="shout soft-shout">Stuck? Press R</div>}
    </>
  );
}

export const LookCard = ({ play }: { play: Play }) => (
  <div className="foot">
    <div className="card row"><span className="hint"><Key>drag</Key> turn <Key>wheel</Key> closer <Key>W A S D</Key> move. Click on somebody to talk.</span>
      <button type="button" className="btn small" onClick={(play.mode as Look).getIn}>Drive the rover</button><button type="button" className="btn small quiet" onClick={play.toTitle}>First page</button></div>
  </div>
);
