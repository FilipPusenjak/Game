// One button in a picture, and the last page.
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import type { Climbing } from '../modes/climbing';
import type { Press } from '../modes/press';
import type { Play } from '../play';
import type { CardOf, Page } from '../view';
import { Portrait } from './faces';
import { Key } from './parts';

export function PressCard({ v, play }: { v: CardOf<'press'>; play: Play }) {
  const mode = play.mode as Press | Climbing;
  const touch = (on: boolean) => () => mode.touch(on);
  return (
    <>
      {v.count && <div className="steps" key={v.count} aria-live="polite">{v.count}</div>}
      <div className="does">
        <button
          type="button" className={`pill press${v.hold !== null ? ' hold' : ''}${v.held ? ' held' : ''}`} style={{ '--k': v.hold ?? 0 } as CSSProperties}
          onPointerDown={touch(true)} onPointerUp={touch(false)} onPointerLeave={touch(false)} onPointerCancel={touch(false)} onClick={() => mode.press('KeyE')}
        ><Key>{v.key}</Key>{v.says}</button>
      </div>
      {v.pilot !== null && <div className="foot left"><button type="button" className="btn small quiet" onClick={play.togglePilot}>{v.pilot ? 'I do it myself' : v.helper}</button></div>}
    </>
  );
}

/** Three things and a letter, which have become something too. */
const THINGS: Record<string, { name: string; back: string; is: ReactNode }> = {
  piano: { name: 'The piano', back: '#f6d9b0', is: <><path d="M20 30h60v34H20z" fill="#8e4a2b" /><path d="M16 58h68v14H16z" fill="#6b3a22" /><path d="M20 60h60v9H20z" fill="#fffaf4" /><path d="M29 60v9M38 60v9M47 60v9M65 60v9M74 60v9" stroke="#3a2b38" strokeWidth={1.6} /><path d="M26 60h5v5h-5zM35 60h5v5h-5zM62 60h5v5h-5z" fill="#3a2b38" /><path d="M24 72v16M76 72v16" stroke="#6b3a22" strokeWidth={6} /><path d="M58 24v-10l10 -2v9" stroke="#3a2b38" strokeWidth={2.6} fill="none" /><circle cx={55.5} cy={24.5} r={3.4} fill="#3a2b38" /><circle cx={65.5} cy={22} r={3.4} fill="#3a2b38" /></> },
  present: { name: 'The statue', back: '#e6d9f2', is: <><path d="M26 84h48v12H26z" fill="#8d8790" /><path d="M36 84c0 -22 4 -30 14 -30s14 8 14 30z" fill="#e3b04b" /><circle cx={50} cy={38} r={13} fill="#e3b04b" /><path d="M39 30q11 -14 22 0" fill="#c98f2e" /><path d="M37 53q13 7 26 0l2 8q-15 7 -30 0z" fill="#e4572e" /><path d="M58 58l8 18 -8 2 -4 -16z" fill="#e4572e" /><path d="M64 60l14 -16" stroke="#e3b04b" strokeWidth={6} strokeLinecap="round" /></> },
  cup: { name: 'The cup', back: '#f9e2bd', is: <><path d="M30 28h40c0 26 -6 36 -20 38c-14 -2 -20 -12 -20 -38z" fill="#d9dee2" /><path d="M30 34H19c0 14 6 20 15 20M70 34h11c0 14 -6 20 -15 20" stroke="#d9dee2" strokeWidth={5} fill="none" /><ellipse cx={50} cy={29} rx={20} ry={5} fill="#9a5b2c" /><path d="M46 64h8v12h-8z" fill="#b9c1c7" /><path d="M34 76h32v9H34z" fill="#8e4a2b" /><path d="M44 20q-3 -5 1 -9M55 20q-3 -5 1 -9" stroke="#b9a48e" strokeWidth={2.4} fill="none" strokeLinecap="round" /></> },
  gerald: { name: 'A letter', back: '#dbe8ec', is: <><path d="M18 32h64v42H18z" fill="#fffaf4" stroke="#d9bfa8" strokeWidth={2} /><path d="M18 33l32 25 32 -25" stroke="#d9bfa8" strokeWidth={3} fill="none" /><circle cx={50} cy={58} r={7} fill="#6d3fa9" /><path d="M66 37h11v10H66z" fill="#1f8a9c" /></> },
};
const Picture = ({ of }: { of: string }) => {
  const t = THINGS[of];
  return t ? <svg className="face thing" width={58} height={58} viewBox="0 0 100 100" role="img" aria-label={t.name}><circle cx={50} cy={50} r={50} fill={t.back} />{t.is}</svg> : <Portrait who={of} size={58} />;
};

/** What has become of everybody. It goes by slowly by itself, and whoever takes the wheel reads as they like. */
export function LastPage({ v, play }: { v: Page; play: Play }) {
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const el = list.current;
    if (!el) return;
    let own = false;
    let at = 0;
    let last = performance.now();
    let id = 0;
    const stop = () => { own = true; };
    const frame = (now: number) => {
      at += Math.min(0.1, (now - last) / 1000) * 24;
      last = now;
      if (own) return;
      el.scrollTop = Math.max(0, at - 60);
      id = requestAnimationFrame(frame);
    };
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) id = requestAnimationFrame(frame);
    for (const e of ['wheel', 'pointerdown', 'keydown'] as const) el.addEventListener(e, stop, { passive: true });
    return () => cancelAnimationFrame(id);
  }, []);
  return (
    <div className="last">
      <section>
        <h1>{v.title}</h1>
        <p className="soup">{v.text}</p>
        <dl>{v.fates!.numbers.map(x => <div key={x.of}><dt>{x.of}</dt><dd>{x.n}</dd></div>)}</dl>
        <div className="row">{v.buttons.map(b => <button type="button" key={b.id} className={`btn${b.quiet ? ' quiet' : ''}`} onClick={() => play.turn(b.id)}>{b.label}</button>)}</div>
      </section>
      <ul ref={list} tabIndex={0} aria-label="What became of everybody">
        {v.fates!.people.map(x => <li key={x.name}><Picture of={x.who} /><div><b>{x.name}</b><p>{x.text}</p></div></li>)}
      </ul>
    </div>
  );
}
