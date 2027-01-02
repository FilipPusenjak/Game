// Holding on: a small bow with a bubble that the stream pushes about, and the two keys that bring it back.
import type { Play } from '../play';
import type { CardOf } from '../view';
import { Key } from './parts';

export function HoldCard({ v, play }: { v: CardOf<'hold'>; play: Play }) {
  const a = v.lean * 0.95;
  const [x, y] = [150 + Math.sin(a) * 118, 158 - Math.cos(a) * 118];
  const end = (k: number) => `${150 + Math.sin(k * 0.95) * 118} ${158 - Math.cos(k * 0.95) * 118}`;
  const danger = Math.abs(v.lean) > 0.62;
  const way = (k: number) => ({ 'data-on': v.press === k });
  const hold = (code: string) => ({
    onPointerDown: () => { play.hands.hold(code, true); }, onPointerUp: () => { play.hands.hold(code, false); }, onPointerLeave: () => { play.hands.hold(code, false); },
  });
  return (
    <>
      <div className={`hold${danger ? ' danger' : ''}`}>
        <button type="button" className="way" {...way(-1)} {...hold('KeyA')} aria-label="Left"><Key>A</Key></button>
        <svg width="300" height="96" viewBox="0 34 300 96" aria-hidden="true">
          <path className="bow" d={`M${end(-1)} A118 118 0 0 1 ${end(1)}`} />
          <path className="good" d={`M${end(-0.45)} A118 118 0 0 1 ${end(0.45)}`} />
          <circle className="drop" cx={x} cy={y} r="13" />
          <g transform="translate(150 104)">
            <circle className="lid" r="19" />
            <circle className="sticks" r="19" pathLength="100" strokeDasharray={`${v.done * 100} 100`} transform="rotate(-90)" />
            <path className="cross" d="M-7-7L7 7M7-7L-7 7" />
          </g>
        </svg>
        <button type="button" className="way" {...way(1)} {...hold('KeyD')} aria-label="Right"><Key>D</Key></button>
      </div>
      <div className="foot left"><button type="button" className="btn small quiet" onClick={play.togglePilot}>{v.pilot ? 'I hold on myself' : v.helper}</button></div>
    </>
  );
}
