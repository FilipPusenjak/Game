// Small pieces used on every screen.
import type { ReactNode } from 'react';
import { whyNot, type Action } from '../sim';
import { data } from './data';
import type { Play } from './useGame';

/** $114M, or $4.5M when small enough for the decimal to matter. */
export function money(x: number): string {
  const size = Math.abs(x);
  const text = size >= 20 || Number.isInteger(size) ? Math.round(size).toLocaleString('en-US') : size.toFixed(1);
  return `${x < 0 ? '\u2212' : ''}$${text}M`;
}
export const signed = (x: number) => (x > 0 ? '+' : '') + money(x);

/** A button that does one thing in the game, and says why if it cannot. */
export function Do({ play, action, children, quiet, then }: { play: Play; action: Action; children: ReactNode; quiet?: boolean; then?: () => void }) {
  const problem = whyNot(data, play.game, action);
  return (
    <span className="do">
      <button
        type="button"
        className={quiet ? 'btn quiet' : 'btn'}
        disabled={!!problem}
        onClick={() => {
          play.act(action);
          then?.();
        }}
      >
        {children}
      </button>
      {problem && <small>{problem}</small>}
    </span>
  );
}

/** Minus, a number, plus. */
export function Stepper({ label, value, most, onChange, why }: { label: string; value: number; most: number; onChange: (n: number) => void; why?: string | null }) {
  return (
    <span className="stepper">
      <button type="button" aria-label={`One fewer: ${label}`} disabled={value <= 0} onClick={() => onChange(value - 1)}>&minus;</button>
      <output>{value}</output>
      <button type="button" aria-label={`One more: ${label}`} title={value >= most && why ? why : undefined} disabled={value >= most} onClick={() => onChange(value + 1)}>+</button>
    </span>
  );
}

export function Panel({ title, note, onClose, children, wide }: { title: string; note?: ReactNode; onClose: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <section className={`card panel ${wide ? 'wide' : ''}`} aria-label={title}>
      <header>
        <h2>{title}</h2>
        <button type="button" className="close" aria-label={`Close ${title}`} onClick={onClose}>&times;</button>
      </header>
      {note && <p className="note">{note}</p>}
      <div className="body">{children}</div>
    </section>
  );
}
