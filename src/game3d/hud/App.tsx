// The cards on top of the picture. There are as few as possible, and only for what happens right now.
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { change, getSettings, onChange } from '../../ui/sound/player';
import type { Building } from '../modes/building';
import type { Driving } from '../modes/driving';
import type { Look } from '../modes/look';
import { Play } from '../play';
import { SOFT } from '../rules/flight';
import { buildingOf, GOODS } from '../rules/town';
import type { CardOf, Page, View } from '../view';
import { jobOf, nameOf, Portrait, Small, Stars } from './faces';

const Key = ({ children }: { children: ReactNode }) => <kbd>{children}</kbd>;
const Bar = ({ value, color, name }: { value: number; color: string; name: string }) => (
  <span className="bar" role="img" aria-label={`${name}: ${Math.round(value * 100)} percent`}><i style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, background: color }} /></span>
);

export function App() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [play, setPlay] = useState<Play | null>(null);
  const [fault, setFault] = useState<string | null>(null);
  useEffect(() => {
    if (!canvas.current) return;
    try {
      const p = new Play(canvas.current);
      setPlay(p);
      if (location.hash === '#test') (window as unknown as { play: Play }).play = p;
      else p.run();
    } catch (e) {
      setFault(String(e));
    }
  }, []);
  return (
    <>
      <canvas ref={canvas} />
      {fault && (
        <div className="middle"><section className="card big">
          <h1>No 3D here</h1>
          <p>This browser cannot draw in 3D. Please try Chrome, Edge, Firefox or Safari on a computer, and check that "hardware acceleration" is on in its settings.</p>
          <p className="soft">{fault}</p>
          <a className="btn" href="/">Play the first game instead</a>
        </section></div>
      )}
      {play && <Screen play={play} />}
    </>
  );
}

function Screen({ play }: { play: Play }) {
  const v = useSyncExternalStore(play.subscribe, play.getView);
  const talking = !!v.say?.waits;
  const c = v.card;
  return (
    <>
      {v.title ? <Title v={v} play={play} /> : <Corner v={v} play={play} />}
      {v.goal && !(c?.kind === 'drive' && c.behind !== null) && <div className="goal">{v.goal}</div>}
      {c?.kind === 'flight' && !talking && <FlightCard v={c} play={play} />}
      {c?.kind === 'build' && <BuildCard v={c} talking={talking} play={play} />}
      {c?.kind === 'drive' && !talking && <DriveCard v={c} goal={v.goal} play={play} />}
      {c?.kind === 'look' && !talking && <LookCard play={play} />}
      {v.say && !v.title && <Bubble v={v.say} raised={c?.kind === 'build'} low={c?.kind === 'drive' || c?.kind === 'flight'} next={play.next} />}
      {v.choices && <Choices v={v.choices} play={play} />}
      {v.page && <PageCard v={v.page} play={play} />}
      {v.paused && <Pause v={v} play={play} />}
    </>
  );
}

function Title({ v, play }: { v: View; play: Play }) {
  const parts = [['landing', 'Land the ship', v.best.land], ['build', 'Build the town', v.best.town], ['drive', 'Race the storm', v.best.drive]] as const;
  return (
    <div className="title">
      <h1>Missed Window</h1>
      <p className="lead">A first day on Mars, in 3D. About ten minutes, and the controls are yours.</p>
      <button type="button" className="btn huge" onClick={() => play.start('landing')}>Start</button>
      <div className="parts">
        {parts.map(([id, name, n]) => (
          <button type="button" key={id} className="part" onClick={() => play.start(id)}><b>{name}</b><Stars n={n ?? 0} size={20} /></button>
        ))}
      </div>
      <p className="soft">Best on a computer with a mouse. Put the sound on. <a href="/">The first game is still here</a>, with your save.</p>
    </div>
  );
}

function Corner({ v, play }: { v: View; play: Play }) {
  return (
    <div className="corner">
      <Loud />
      {!v.page && <button type="button" className="icon" onClick={play.togglePause} aria-label="Pause"><svg width="20" height="20" viewBox="0 0 20 20"><path d="M5 3h3.6v14H5zM11.4 3H15v14h-3.6z" fill="currentColor" /></svg></button>}
    </div>
  );
}
function Loud() {
  const on = useSyncExternalStore(onChange, () => getSettings().on);
  return (
    <button type="button" className="icon" aria-pressed={on} aria-label={on ? 'Sound is on' : 'Sound is off'} onClick={() => change({ on: !on })}>
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"><path d="M3 7.5h3L10.5 4v12L6 12.5H3z" fill="currentColor" stroke="none" />{on ? <path d="M13 7.3a4 4 0 0 1 0 5.4M15.3 5a7 7 0 0 1 0 10" /> : <path d="M13.5 8l4 4M17.5 8l-4 4" />}</svg>
    </button>
  );
}

function Bubble({ v, raised, low, next }: { v: NonNullable<View['say']>; raised: boolean; low: boolean; next: () => void }) {
  const all = v.shown >= v.text.length;
  return (
    <div className={`bubble${raised ? ' raised' : ''}${v.waits ? '' : low ? ' radio low' : ' radio'}`} onClick={v.waits ? next : undefined} role={v.waits ? 'button' : undefined} aria-live="polite">
      <Portrait who={v.who} size={v.waits ? 84 : 58} />
      <div>
        <b>{nameOf(v.who)}</b> <span className="soft">{jobOf(v.who)}</span>
        <p><span aria-hidden="true">{v.text.slice(0, v.shown)}<i className="unsaid">{v.text.slice(v.shown)}</i></span><span className="sr">{v.text}</span></p>
      </div>
      {v.waits && <span className={`go${all ? ' on' : ''}`}><Key>Space</Key></span>}
    </div>
  );
}

function FlightCard({ v, play }: { v: CardOf<'flight'>; play: Play }) {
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

const NAMES = { beds: 'Beds', air: 'Air and water', food: 'Food', power: 'Power' };
function BuildCard({ v, talking, play }: { v: CardOf<'build'>; talking: boolean; play: Play }) {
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

function DriveCard({ v, goal, play }: { v: CardOf<'drive'>; goal: string | null; play: Play }) {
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

const LookCard = ({ play }: { play: Play }) => (
  <div className="foot">
    <div className="card row"><span className="hint"><Key>drag</Key> turn <Key>wheel</Key> closer <Key>W A S D</Key> move. Click on somebody to talk.</span>
      <button type="button" className="btn small" onClick={(play.mode as Look).getIn}>Drive the rover</button><button type="button" className="btn small quiet" onClick={play.toTitle}>First page</button></div>
  </div>
);

const Choices = ({ v, play }: { v: NonNullable<View['choices']>; play: Play }) => (
  <div className="middle low"><div className="choices">
    {v.map(c => <button type="button" key={c.id} className="card choice" onClick={() => play.choose(c.id)}><b>{c.title}</b><span>{c.note}</span></button>)}
  </div></div>
);

const PageCard = ({ v, play }: { v: Page; play: Play }) => (
  <div className="middle"><section className="card big">
    <h1>{v.title}</h1>
    {v.rows && <ul className="score">{v.rows.map(r => <li key={r.name}><span>{r.name}{r.note && <> <small>{r.note}</small></>}</span>{r.stars !== undefined && <Stars n={r.stars} />}</li>)}</ul>}
    {v.text && <p>{v.text}</p>}
    <div className="row">{v.buttons.map(b => <button type="button" key={b.id} className={`btn${b.quiet ? ' quiet' : ''}`} onClick={() => play.turn(b.id)}>{b.label}</button>)}</div>
  </section></div>
);

function Pause({ v, play }: { v: View; play: Play }) {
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
