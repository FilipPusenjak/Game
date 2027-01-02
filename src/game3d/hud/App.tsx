// The cards on top of the picture. There are as few as possible, and only for what happens right now.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Play } from '../play';
import { words } from '../story/words';
import { tryout } from '../tryouts';
import type { View } from '../view';
import { BuildCard } from './build';
import { DriveCard, LookCard } from './drive';
import { Stars } from './faces';
import { FlightCard } from './flight';
import { Marks } from './marks';
import { Bubble, Choices, PageCard, Pause } from './pages';
import { Loud } from './parts';
import { WalkCard } from './walk';

export function App() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [play, setPlay] = useState<Play | null>(null);
  const [fault, setFault] = useState<string | null>(null);
  useEffect(() => {
    if (!canvas.current) return;
    try {
      const p = new Play(canvas.current);
      setPlay(p);
      const [how, part] = location.hash.slice(1).split('=');
      const only = part ? tryout(part) : null;
      if (only) p.tell(only(p));
      if (how === 'test') (window as unknown as { play: Play }).play = p;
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
      <Marks play={play} />
      {v.title ? <Title v={v} play={play} /> : <Corner v={v} play={play} />}
      {v.goal && !(c?.kind === 'drive' && c.behind !== null) && <div className="goal">{v.goal}</div>}
      {c?.kind === 'flight' && !talking && <FlightCard v={c} play={play} />}
      {c?.kind === 'build' && <BuildCard v={c} talking={talking} play={play} />}
      {c?.kind === 'drive' && !talking && <DriveCard v={c} goal={v.goal} play={play} />}
      {c?.kind === 'look' && !talking && <LookCard play={play} />}
      {c?.kind === 'walk' && !talking && <WalkCard v={c} hint={v.hint} play={play} />}
      {v.say && !v.title && <Bubble v={v.say} raised={c?.kind === 'build'} low={c?.kind === 'drive' || c?.kind === 'flight'} next={play.next} />}
      {v.choices && <Choices v={v.choices} play={play} />}
      {v.page && <PageCard v={v.page} play={play} />}
      {v.caption && <div className="caption" role="status"><b>{v.caption.big}</b>{v.caption.small && <span>{v.caption.small}</span>}</div>}
      {v.leave && v.goal && <button type="button" className="btn small quiet leave" onClick={play.goAway}>{v.leave}</button>}
      {v.skip && !v.choices && <button type="button" className="btn small quiet skip" onClick={play.skip}>Skip</button>}
      {v.paused && <Pause v={v} play={play} />}
    </>
  );
}

function Title({ v, play }: { v: View; play: Play }) {
  const { kept, open } = v.front!;
  const [sure, setSure] = useState(false);
  const [more, setMore] = useState(false);
  const t = words.title;
  return (
    <div className={`title${more ? ' wide' : ''}`}>
      <h1>Missed Window</h1>
      {!more && <>
        <p className="lead">{kept ?? t.lead}</p>
        <div className="row">
          {kept && <button type="button" className="btn huge" onClick={play.goOn}>{t.goOn}</button>}
          {!kept && <button type="button" className="btn huge" onClick={() => play.start('landing')}>{t.start}</button>}
          {kept && !sure && <button type="button" className="btn quiet" onClick={() => setSure(true)}>{t.again}</button>}
          {sure && <button type="button" className="btn quiet" onClick={() => play.start('landing')}>Yes, and forget this town</button>}
        </div>
      </>}
      {more && <div className="parts">
        {open.map(m => <button type="button" key={m.id} className="part" onClick={() => play.again(m.id)}><b>{m.name}</b>{m.stars !== null && <Stars n={m.stars} size={18} />}</button>)}
      </div>}
      {open.length > 0 && <button type="button" className="link" onClick={() => setMore(!more)}>{more ? 'Back' : t.parts}</button>}
      <p className="soft">{t.sound} <a href="/">The first game is still here</a>, with your save.</p>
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
