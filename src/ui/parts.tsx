// Small pieces used on every screen.
import type { ReactNode } from 'react';
import { whyNot, gameData as data, type Action } from '../sim';
import type { Play } from './useGame';

/** $114M, or $4.5M when small enough for the decimal to matter. */
export function money(x: number): string {
  const size = Math.abs(x);
  const text = size >= 100 || Number.isInteger(size) ? Math.round(size).toLocaleString('en-US') : size.toFixed(1);
  return `${x < 0 ? '\u2212' : ''}$${text}M`;
}
export const signed = (x: number) => (x > 0 ? '+' : '') + money(x);

/** A button that does one thing in the game, and says why if it cannot. */
export function Do({ play, action, children, quiet }: { play: Play; action: Action; children: ReactNode; quiet?: boolean }) {
  const problem = whyNot(data, play.game, action);
  return (
    <span className="do">
      <button type="button" className={quiet ? 'quiet' : ''} disabled={!!problem} onClick={() => play.act(action)}>
        {children}
      </button>
      {problem && <small>{problem}</small>}
    </span>
  );
}

export function Tag({ tone, children }: { tone?: 'good' | 'bad' | 'plain'; children: ReactNode }) {
  return <span className={`tag ${tone ?? 'plain'}`}>{children}</span>;
}
