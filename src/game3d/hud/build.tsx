// The cards while one builds.
import type { Building } from '../modes/building';
import type { Play } from '../play';
import { buildingOf, GOODS } from '../rules/town';
import type { CardOf } from '../view';
import { Small } from './faces';
import { Bar } from './parts';

const NAMES = { beds: 'Beds', air: 'Air and water', food: 'Food', power: 'Power' };
export function BuildCard({ v, talking, play }: { v: CardOf<'build'>; talking: boolean; play: Play }) {
  const mode = play.mode as Building;
  const b = v.picked ? buildingOf(v.picked) : null;
  return (
    <>
      <div className="card needs">
        <h2>{v.people} people need</h2>
        {GOODS.map(g => {
          const [has, needs] = [v.sums.has[g], v.sums.needs[g]];
          const ok = has >= needs && needs > 0;
          return (
            <div key={g} className={`need${ok ? ' ok' : ''}`}><Small of={g} /><span>{NAMES[g]}</span><b>{has}<small> / {needs}</small></b><Bar value={needs ? has / needs : 0} color={ok ? '#4f9a3f' : '#e4572e'} name={NAMES[g]} /></div>
          );
        })}
      </div>
      {v.tip && !talking && (
        <div className={`tip${v.tip.good ? '' : ' no'}`} style={{ left: Math.min(v.tip.x + 20, window.innerWidth - 250), top: Math.max(10, v.tip.y - 30) }}>
          <b>{v.tip.title}</b>{v.tip.lines.map(l => <span key={l} className={l.startsWith('+') ? 'plus' : ''}>{l}</span>)}
        </div>
      )}
      <div className="foot">
        {b && !talking && <p className="about">{b.note} {b.uses > 0 && <>Uses <b>{b.uses}</b> power.</>}</p>}
        {!b && !talking && v.left > 0 && <p className="about">Pick a crate. Drag to turn, use the wheel to come closer, and W A S D to move.</p>}
        <div className="card row tray">
          {v.left > 0 && v.tray.map(({ id, n }, i) => (
            <button type="button" key={id} className={`crate${v.picked === id ? ' on' : ''}`} disabled={n <= 0} onClick={() => mode.pick(id)} aria-pressed={v.picked === id}>
              <Small of={id} size={44} /><span>{buildingOf(id).name}</span>{n > 1 && <em>{n}</em>}<kbd>{i + 1}</kbd>
            </button>
          ))}
          {v.left === 0 && <span className="hint">{v.ready ? 'Click on a building to move it. Drag to look around.' : v.sums.enough ? 'They are building.' : 'Something is missing. Click on a building to move it.'}</span>}
          {v.ready ? <button type="button" className="btn" onClick={mode.finish}>{v.done}</button> : v.left > 0 && v.helper && <button type="button" className="btn small quiet" onClick={mode.helper}>Let Uma build it</button>}
        </div>
      </div>
    </>
  );
}
