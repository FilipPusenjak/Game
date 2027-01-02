// The cards while one builds: what everybody needs, the boxes that wait, and the tags on Uma's four presents.
import { useState } from 'react';
import type { Building } from '../modes/building';
import type { Play } from '../play';
import { buildingOf, GOODS, WISHES, type Wish, type Wishes } from '../rules/town';
import { ICONS, LOUD } from '../scene/signs';
import type { CardOf, OnBench, Tip } from '../view';
import { Small } from './faces';
import { Bar } from './parts';

const NAMES = { beds: 'Beds', air: 'Air and water', food: 'Food', power: 'Power' };
const WANTS: Record<Wish, string> = { quiet: 'quiet', green: 'green', yard: 'yard' };
type Build = CardOf<'build'>;

export function BuildCard({ v, talking, play }: { v: Build; talking: boolean; play: Play }) {
  const mode = play.mode as Building;
  const b = v.picked ? buildingOf(v.picked) : null;
  const note = b && (v.first ? b.note : b.later ?? b.note);
  return (
    <>
      <Needs v={v} />
      {v.tip && !talking && <Label tip={v.tip} />}
      {v.atBench ? <Presents v={v} talking={talking} mode={mode} /> : (
        <div className="foot">
          {b && !talking && !v.moves && <p className="about">{note} {b.uses > 0 && <>Uses <b>{b.uses}</b> power.</>}</p>}
          {b && !talking && v.moves && <p className="about">Put it down anywhere. Escape puts it back where it was.</p>}
          {!b && !talking && v.left > 0 && !v.uma && <p className="about">{v.first ? 'Pick a crate. Drag to turn, use the wheel to come closer, and W A S D to move.' : 'Pick a box, or click on a building to move it.'}</p>}
          <div className="card row tray">
            {v.left > 0 && v.tray.map(({ id, n }, i) => (
              <button type="button" key={id} className={`crate${v.picked === id && !v.moves ? ' on' : ''}`} disabled={n <= 0} onClick={() => mode.pick(id)} aria-pressed={v.picked === id}>
                <Small of={id} size={44} /><span>{buildingOf(id).name}</span>{n > 1 && <em>{n}</em>}<kbd>{i + 1}</kbd>
              </button>
            ))}
            {v.uma ? <span className="hint">Uma is at work. She hums.</span> : <Words v={v} />}
            {v.back && <button type="button" className="btn small quiet" onClick={mode.back}>Give it back to Uma</button>}
            {v.toBench !== null && <button type="button" className={`btn small${v.toBench ? '' : ' quiet'}`} onClick={mode.toBench}>{v.toBench ? `Uma's bench: ${v.toBench} more` : 'Back to the bench'}</button>}
            {v.helper && !(v.first && (v.ready || v.left === 0)) && !v.moves && <button type="button" className="btn small quiet" onClick={mode.helper}>Let Uma build it</button>}
            {v.ready && !v.moves && <button type="button" className={`btn${v.first ? '' : ' small'}${v.toBench || (!v.first && v.left > 0) ? ' quiet' : ''}`} onClick={mode.finish}>{v.done}</button>}
          </div>
        </div>
      )}
    </>
  );
}

function Words({ v }: { v: Build }) {
  if (v.left > 0 && !v.moves) return null;
  if (v.moves) return <span className="hint">It is in your hand. Moving costs nothing.</span>;
  if (v.first) return <span className="hint">{v.ready ? 'Click on a building to move it. Drag to look around.' : v.sums.enough ? 'They are building.' : 'Something is missing. Click on a building to move it.'}</span>;
  return <span className="hint">{v.sums.enough ? 'Click on a building to move it. Drag to look around.' : 'Something is missing. Look at the red bar.'}</span>;
}

function Needs({ v }: { v: Build }) {
  const gold = v.homes.filter(Boolean).length;
  return (
    <div className="card needs">
      <h2>{v.people} people need</h2>
      {GOODS.map(g => {
        const [has, needs] = [v.sums.has[g], v.sums.needs[g]];
        const ok = has >= needs && needs > 0;
        // The line on the bar is what is enough today. Its end is for those who come with the next ship.
        const all = g === 'power' ? needs : Math.max(needs, (needs / v.people) * v.soon);
        return (
          <div key={g} className={`need${ok ? ' ok' : ''}`}>
            <Small of={g} /><span>{NAMES[g]}</span><b>{has}<small> / {needs}</small></b>
            <span className="upto"><Bar value={all ? has / all : 0} color={ok ? '#4f9a3f' : '#e4572e'} name={NAMES[g]} />{all > needs && <i style={{ left: `${(needs / all) * 100}%` }} />}</span>
          </div>
        );
      })}
      {v.soon > v.people && <p className="soon">Soon there are {v.soon} of you.</p>}
      {v.homes.length > 0 && (
        <div className="panes" role="img" aria-label={`${gold} of ${v.homes.length} homes have golden windows`}>
          {v.homes.map((on, i) => <svg key={i} width="17" height="20" viewBox="0 0 19 22" className={on ? 'lit' : ''}><path d="M2 21V9.500a7.500 7.500 0 0 1 15 0V21z" /><path d="M9.500 3v18M2.500 11.500h14" /></svg>)}
        </div>
      )}
    </div>
  );
}

const Lamps = ({ w }: { w: Wishes }) => (
  <span className="lamps">
    {WISHES.map(k => <span key={k} className={w[k] ? 'lit' : ''}><svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[k]} /></svg>{w[k] ? WANTS[k] : <s>{WANTS[k]}</s>}</span>)}
  </span>
);
function Label({ tip }: { tip: Tip }) {
  const wide = tip.lamps ? 290 : 260;
  return (
    <div className={`tip${tip.good ? '' : ' no'}`} style={{ left: Math.min(tip.x + 22, window.innerWidth - wide - 10), top: Math.max(10, Math.min(tip.y - 34, window.innerHeight - 290)), maxWidth: wide }}>
      <b>{tip.title}</b>
      {tip.lamps && <Lamps w={tip.lamps} />}
      {tip.lines.map(l => <span key={l.text} className={l.tone ?? ''}>{l.text}</span>)}
    </div>
  );
}

/** Four boxes stand on the table, and a tag hangs in front of each of them. */
function Presents({ v, talking, mode }: { v: Build; talking: boolean; mode: Building }) {
  const taken = v.bench?.filter(b => b.taken).length ?? 0;
  return (
    <>
      {!talking && v.bench?.map((b, k, all) => <Tag key={k} b={b} k={k} wide={Math.min(214, all[1].x - all[0].x - 8)} full={taken > 1} mode={mode} />)}
      {!talking && (
        <div className="foot bench">
          {v.bench && <div className="row">
            {v.uma ? <p className="about">Uma knows what she wants.</p> : <>
              <button type="button" className={`btn small${taken ? '' : ' quiet'}`} onClick={mode.toTown}>{taken ? 'To the town' : 'Look at the town first'}</button>
              <button type="button" className="btn small quiet" onClick={mode.helper}>Let Uma choose and build</button>
            </>}
          </div>}
        </div>
      )}
    </>
  );
}
/** What a building gives, eats and is good for, in pictures. */
function Facts({ of }: { of: string }) {
  const b = buildingOf(of);
  return (
    <span className="facts">
      {GOODS.map(g => b[g] ? <i key={g} title={NAMES[g]}><Small of={g} size={19} />{b[g]}</i> : null)}
      {b.helps?.map(w => <i key={w} className="lamp" title={WANTS[w]}><svg width="19" height="19" viewBox="0 0 24 24"><path d={ICONS[w]} /></svg></i>)}
      {b.loud && <i className="loud" title="It is loud"><svg width="19" height="19" viewBox="0 0 24 24"><path d={LOUD[0]} /><path d={LOUD[1]} /></svg></i>}
      {b.uses > 0 && <i className="eats" title="Power it uses"><Small of="power" size={19} />-{b.uses}</i>}
    </span>
  );
}
function Tag({ b, k, wide, full, mode }: { b: OnBench; k: number; wide: number; full: boolean; mode: Building }) {
  const [late] = useState(() => `${k * 0.09}s`);
  const it = buildingOf(b.id);
  return (
    <button type="button" className={`gift${b.taken ? ' taken' : ''}${full && !b.taken ? ' shut' : ''}`} style={{ left: b.x, top: b.y, width: wide, animationDelay: late }}
      onClick={() => mode.choose(k)} onPointerEnter={() => { mode.tag = k; }} onPointerLeave={() => { mode.tag = null; }} aria-pressed={b.taken}>
      <kbd>{k + 1}</kbd>
      <b>{it.name}</b>
      <span>{it.later ?? it.note}</span>
      <Facts of={b.id} />
      {b.most && !b.taken && <em>We need this most</em>}
      {b.taken && <em className="yours">Yours</em>}
    </button>
  );
}
