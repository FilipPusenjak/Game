// The small lamps that show where something is to be done. They follow the picture, so they are moved in every moment by hand.
import { useEffect, useRef } from 'react';
import type { Play } from '../play';

const MOST = 3;
export function Marks({ play }: { play: Play }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let on = true;
    // Each lamp appears and goes softly, and glides when it moves from the picture to the edge.
    const seen = Array.from({ length: MOST }, () => ({ a: 0, x: 0, y: 0, edge: false }));
    const frame = () => {
      if (!on) return;
      requestAnimationFrame(frame);
      const v = play.getView();
      const all = v.marks.length ? play.mode.lamps() : [];
      for (let i = 0; i < MOST; i++) {
        const e = box.current?.children[i] as HTMLElement | undefined;
        if (!e) continue;
        const s = seen[i];
        const m = all[i];
        if (m) {
          const edge = m.edge !== null;
          // From one place to quite another it does not fly across the picture: it goes out here and comes on there.
          const off = Math.hypot(m.x - s.x, m.y - s.y);
          if (off > 130 && s.a > 0.03) { s.a *= 0.72; e.style.opacity = s.a.toFixed(3); continue; }
          if (s.a <= 0.03) { s.x = m.x; s.y = m.y; }
          s.edge = edge;
          s.x += (m.x - s.x) * (edge ? 0.25 : 1);
          s.y += (m.y - s.y) * (edge ? 0.25 : 1);
          e.className = `mark ${m.kind}${edge ? ' edge' : ''}`;
          e.style.setProperty('--way', `${m.edge ?? 0}rad`);
          const text = `${m.far < 10 ? Math.round(m.far) : Math.round(m.far / 5) * 5} m`;
          const b = e.lastElementChild!;
          if (b.textContent !== text) b.textContent = text;
        }
        s.a += ((m ? 1 : 0) - s.a) * 0.14;
        e.style.opacity = s.a.toFixed(3);
        // Far away they are smaller, so that they never cover much.
        const size = m && m.edge === null ? 0.84 + 0.3 * Math.exp(-m.far / 40) : 1;
        e.style.transform = `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px) scale(${size.toFixed(2)})`;
      }
    };
    requestAnimationFrame(frame);
    return () => { on = false; };
  }, [play]);
  return (
    <div ref={box} aria-hidden="true">
      {Array.from({ length: MOST }, (_, i) => (
        <div key={i} className="mark" style={{ opacity: 0 }}>
          <i />
          <svg width="30" height="38" viewBox="-15 -19 30 38">
            <path className="ray" d="M17 0 L10 -6.5 L10 6.5 Z" />
            <path className="body" d="M0 13 C-3.4 8.6 -9 5.6 -9 -1.2 A9 9 0 0 1 9 -1.2 C9 5.6 3.4 8.6 0 13 Z" />
            <circle className="body round" r="9.5" />
            <circle className="core" cy="-1" r="4.2" />
          </svg>
          <b />
        </div>
      ))}
    </div>
  );
}
