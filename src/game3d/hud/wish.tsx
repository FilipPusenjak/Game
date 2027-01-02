// The cards of the small things that one does with one's hands: rubbing, playing the piano, and the pot of soup on the roof.
import type { Play } from '../play';
import type { CardOf, Pot } from '../view';
import { Bar, Key } from './parts';

export function HandCard({ v, play }: { v: CardOf<'hand'>; play: Play }) {
  return (
    <>
      {v.hints.length > 0 && <div className="foot learn"><div className="card row">{v.hints.map(([key, what]) => <span key={key}><Key>{key}</Key> {what}</span>)}</div></div>}
      {v.buttons && <div className="does">{v.buttons.map(([code, key, label]) => <button type="button" key={code} className="pill" onClick={() => play.mode.press(code)}><Key>{key}</Key>{label}</button>)}</div>}
      {v.bar !== null && <div className="card rubs"><Bar value={v.bar} color="#1f8a9c" name="Done" /></div>}
      {v.pilot !== null && <div className="foot left"><button type="button" className="btn small quiet" onClick={play.togglePilot}>{v.pilot ? v.mine : v.helper}</button></div>}
    </>
  );
}

/** The pot from the side, cut open: how the soup stands, and how hot it still is. */
export function SoupPot({ v }: { v: Pot }) {
  const top = 92 - v.full * 58;
  const slope = Math.max(-26, Math.min(26, v.side * 34));
  const swell = Math.max(-9, Math.min(9, v.lean * 12));
  const at = (x: number) => Math.min(95, top + slope * ((x - 60) / 42));
  return (
    <div className={`card pot${v.spills > 0 ? ' over' : ''}`}>
      <svg viewBox="0 0 120 112" width="150" height="140" role="img" aria-label={`The pot is ${Math.round(v.full * 100)} percent full`}>
        <defs><clipPath id="pot"><path d="M17 30h86v48q0 19 -19 19H36q-19 0 -19 -19z" /></clipPath></defs>
        {[0, 1, 2].map(i => <path key={i} className="steam" style={{ animationDelay: `${i * -0.9}s`, opacity: v.hot }} d={`M${42 + i * 18} 22q-7 -6 0 -12t0 -12`} fill="none" stroke="#e6c3a4" strokeWidth="4" strokeLinecap="round" />)}
        <path d="M17 30h86v48q0 19 -19 19H36q-19 0 -19 -19z" fill="#6b4a52" />
        <g clipPath="url(#pot)">
          <path d={`M10 ${at(10)}Q60 ${at(60) + swell * 2} 110 ${at(110)}V110H10z`} fill="#f08a24" />
          <path d={`M10 ${at(10)}Q60 ${at(60) + swell * 2} 110 ${at(110)}`} fill="none" stroke="#ffd06a" strokeWidth="5" />
          {v.full > 0.08 && [[34, 9], [58, 15], [84, 8]].map(([x, d], i) => <rect key={i} x={x - 5} y={at(x) + d + swell * (i === 1 ? 1 : 0)} width="11" height="8" rx="3" fill={i === 1 ? '#6fae45' : '#e4572e'} transform={`rotate(${i * 40 + slope} ${x} ${at(x) + d})`} />)}
        </g>
        <path d="M17 30v48q0 19 19 19h48q19 0 19 -19V30" fill="none" stroke="#3a2b38" strokeWidth="5" strokeLinecap="round" />
        <path d="M11 30h12M97 30h12M9 48h8M103 48h8" stroke="#3a2b38" strokeWidth="6" strokeLinecap="round" />
      </svg>
      <b>{Math.round(v.full * 100)}<small>%</small></b>
    </div>
  );
}
