// While one is on foot there is nearly nothing on the screen: what the E key does, and at the very beginning the keys.
import type { Walking } from '../modes/walking';
import type { Play } from '../play';
import type { CardOf } from '../view';
import { Key } from './parts';

export function WalkCard({ v, hint, play }: { v: CardOf<'walk'>; hint: string | null; play: Play }) {
  const mode = play.mode as Walking;
  const k = v.keys;
  return (
    <>
      <div className="does">
        {hint && <button type="button" key={hint} className="pill" onClick={() => mode.press('KeyE')}><Key>E</Key>{hint}</button>}
        {v.rover && <button type="button" className={`pill${hint ? ' second' : ''}`} onClick={mode.getIn}><Key>F</Key>Get in</button>}
      </div>
      {k && (
        <div className="foot learn"><div className="card row">
          <span className={k.walk ? 'known' : ''}><Key>W A S D</Key> walk</span>
          <span className={k.run ? 'known' : ''}><Key>Shift</Key> run</span>
          <span className={k.jump ? 'known' : ''}><Key>Space</Key> jump, hold it to jump higher</span>
          <span className={k.look ? 'known' : ''}><Key>drag</Key> look round</span>
        </div></div>
      )}
      {v.pilot !== null && <div className="foot left"><button type="button" className="btn small quiet" onClick={play.togglePilot}>{v.pilot ? 'I walk myself' : 'Show me'}</button></div>}
    </>
  );
}

/** Hanging under an umbrella: three keys, and only until they are known. */
export function SailCard({ v, play }: { v: CardOf<'sail'>; play: Play }) {
  return (
    <>
      {v.keys && (
        <div className="foot learn"><div className="card row">
          <span><Key>A</Key> <Key>D</Key> steer</span>
          <span><Key>W</Key> fast and down</span>
          <span><Key>S</Key> slow and high</span>
          <span><Key>Space</Key> twirl</span>
        </div></div>
      )}
      <div className="foot left"><button type="button" className="btn small quiet" onClick={play.togglePilot}>{v.pilot ? 'I steer myself' : 'Let the wind do it'}</button></div>
    </>
  );
}
