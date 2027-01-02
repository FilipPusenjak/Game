// The cards of the long dark: one bar for the lamps of the town, what to do in a gust, and a button for somebody else's hands.
import type { Play } from '../play';
import type { Card } from '../view';
import { Key } from './parts';

const Lamp = ({ off }: { off?: boolean }) => (
  <svg width="15" height="18" viewBox="0 0 15 18" aria-hidden="true"><path d="M7.5 1a5.4 5.4 0 0 0-3 9.9c.6.5.9 1 .9 1.7h4.2c0-.7.3-1.2.9-1.7A5.4 5.4 0 0 0 7.5 1z" fill={off ? 'none' : '#ffb52e'} stroke={off ? '#b79a9f' : '#3a2230'} strokeWidth="1.5" /><path d="M5.6 15h3.8M6.3 17h2.4" stroke="#3a2230" strokeWidth="1.5" strokeLinecap="round" /></svg>
);

export function DarkCard({ v, hint, play }: { v: Extract<Card, { kind: 'dark' }>; hint: string | null; play: Play }) {
  if (v.at === 'lamps') {
    if (v.quiet) return null;
    const share = (n: number) => `${Math.min(100, (n / v.all) * 100)}%`;
    const over = v.uses > v.gets + 0.01;
    return (
      <>
        <section className={`card power${v.much ? ' much' : ''}${v.out ? ' out' : ''}`} aria-label={`${v.words.uses} ${v.uses} lamps. ${v.words.gives} ${Math.floor(v.gets)}.`}>
          <div className="row"><span>{v.words.uses} <b className={over ? 'bad' : ''}>{v.uses}</b> lamps</span><i className="rounds">{[0, 1, 2].map(i => <i key={i} className={i < v.rounds ? 'done' : i === v.rounds ? 'on' : ''} />)}</i><span>{v.words.gives} <b>{Math.floor(v.gets + 0.01)}</b></span></div>
          <div className="lampbar">
            <i className="gets" style={{ width: share(v.gets) }} />
            {over && <i className="over" style={{ left: share(v.gets), width: `calc(${share(v.uses)} - ${share(v.gets)})` }} />}
            <i className="uses" style={{ left: share(v.uses) }} />
          </div>
          {v.much && <p className="bad">{v.words.much}</p>}
        </section>
        {v.tip && (
          <div className={`tip lamptip${v.tip.lamps ? '' : ' no'}`} style={{ left: Math.min(v.tip.x + 18, window.innerWidth - 250), top: Math.max(96, v.tip.y - 30) }}>
            <b>{v.tip.title}{v.tip.guests ? <small> + {v.tip.guests}</small> : null}</b>
            <span>{v.tip.text}</span>
            {v.tip.lamps > 0 && <span className="saves">{Array.from({ length: v.tip.lamps }, (_, i) => <Lamp key={i} />)}</span>}
          </div>
        )}
        <div className="foot left"><button type="button" className="btn small quiet" onClick={play.togglePilot}>{v.pilot ? 'I choose myself' : v.auto}</button></div>
      </>
    );
  }
  return (
    <>
      <div className="does">{hint && <button type="button" key={hint} className="pill" onClick={() => play.mode.press('KeyE')}><Key>E</Key>{hint}</button>}</div>
      {v.at === 'rope' && v.gust && <div className={`firmly ${v.gust}${v.firm ? ' firm' : ''}`}><Key>Space</Key>{v.words.wind}</div>}
      {v.at === 'rope' && v.hand && !v.gust && (
        <div className="hands">{(['left', 'right'] as const).map(h => <span key={h} className={v.hand === h ? 'next' : ''}><Key>{h === 'left' ? 'A' : 'D'}</Key></span>)}{v.learns && <b>{v.words.hands}</b>}</div>
      )}
      {v.at !== 'do' && v.keys && !hint && (
        <div className="foot learn"><div className="card row">
          <span><Key>{v.at === 'rope' ? 'W A S D' : 'W'}</Key> walk</span>
          {v.at === 'rope' ? <span><Key>Space</Key> hold it in the wind</span> : <span><Key>A D</Key> look round</span>}
        </div></div>
      )}
      {v.at !== 'do' && <div className="foot left"><button type="button" className="btn small quiet" onClick={play.togglePilot}>{v.pilot ? 'I walk myself' : 'Show me'}</button></div>}
    </>
  );
}
