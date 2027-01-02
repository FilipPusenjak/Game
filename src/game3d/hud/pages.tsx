// What people say, what one can choose, and pages in the middle of the screen.
import { useSyncExternalStore } from 'react';
import { change, getSettings, onChange } from '../../ui/sound/player';
import type { Play } from '../play';
import type { Page, View } from '../view';
import { jobOf, Portrait, Stars } from './faces';
import { Key } from './parts';

export function Bubble({ v, raised, low, next }: { v: NonNullable<View['say']>; raised: boolean; low: boolean; next: () => void }) {
  const all = v.shown >= v.text.length;
  return (
    <div className={`bubble${raised ? ' raised' : ''}${v.waits ? '' : low ? ' radio low' : ' radio'}`} onClick={v.waits ? next : undefined} role={v.waits ? 'button' : undefined} aria-live="polite">
      <Portrait who={v.who} size={v.waits ? 84 : 58} />
      <div>
        <b>{v.name}</b> <span className="soft">{jobOf(v.who)}</span>
        <p><span aria-hidden="true">{v.text.slice(0, v.shown)}<i className="unsaid">{v.text.slice(v.shown)}</i></span><span className="sr">{v.text}</span></p>
      </div>
      {v.waits && <span className={`go${all ? ' on' : ''}`}><Key>Space</Key></span>}
    </div>
  );
}

export const Choices = ({ v, play }: { v: NonNullable<View['choices']>; play: Play }) => (
  <div className="middle low"><div className="choices">
    {v.map(c => <button type="button" key={c.id} className="card choice" onClick={() => play.choose(c.id)}><b>{c.title}</b><span>{c.note}</span></button>)}
  </div></div>
);

export const PageCard = ({ v, play }: { v: Page; play: Play }) => (
  <div className={`middle${v.low ? ' low' : ''}`}><section className="card big">
    <h1>{v.title}</h1>
    {v.rows && <ul className="score">{v.rows.map(r => <li key={r.name}><span>{r.name}{r.note && <> <small>{r.note}</small></>}</span>{r.stars !== undefined && <Stars n={r.stars} />}</li>)}</ul>}
    {v.text && <p>{v.text}</p>}
    {v.input && <input
      className="name" type="text" autoFocus maxLength={v.input.most} placeholder={v.input.empty} aria-label={v.title} spellCheck={false} autoComplete="off"
      onChange={e => { play.typed = e.target.value; }} onKeyDown={e => { if (e.key === 'Enter') play.turn(v.buttons[0].id); }}
    />}
    <div className="row">{v.buttons.map(b => <button type="button" key={b.id} className={`btn${b.quiet ? ' quiet' : ''}`} onClick={() => play.turn(b.id)}>{b.label}</button>)}</div>
  </section></div>
);

export function Pause({ v, play }: { v: View; play: Play }) {
  const s = useSyncExternalStore(onChange, getSettings);
  return (
    <div className="middle dark"><section className="card big">
      <h1>Pause</h1>
      <div className="sliders">
        <label>Music <input type="range" min={0} max={10} value={s.music} onChange={e => change({ music: Number(e.target.value) })} /></label>
        <label>Sounds <input type="range" min={0} max={10} value={s.sounds} onChange={e => change({ sounds: Number(e.target.value) })} /></label>
      </div>
      {v.simple && <p className="soft">The picture was made a little simpler, so that it moves smoothly on this computer.</p>}
      <div className="row"><button type="button" className="btn" onClick={play.togglePause}>Go on</button><button type="button" className="btn quiet" onClick={() => { play.togglePause(); play.toTitle(); }}>Back to the first page</button></div>
    </section></div>
  );
}
