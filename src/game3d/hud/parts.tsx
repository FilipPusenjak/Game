// Small things that many cards use.
import { useSyncExternalStore, type ReactNode } from 'react';
import { change, getSettings, onChange } from '../../ui/sound/player';

export const Key = ({ children }: { children: ReactNode }) => <kbd>{children}</kbd>;
export const Bar = ({ value, color, name }: { value: number; color: string; name: string }) => (
  <span className="bar" role="img" aria-label={`${name}: ${Math.round(value * 100)} percent`}><i style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, background: color }} /></span>
);

export function Loud() {
  const on = useSyncExternalStore(onChange, () => getSettings().on);
  return (
    <button type="button" className="icon" aria-pressed={on} aria-label={on ? 'Sound is on' : 'Sound is off'} onClick={() => change({ on: !on })}>
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"><path d="M3 7.5h3L10.5 4v12L6 12.5H3z" fill="currentColor" stroke="none" />{on ? <path d="M13 7.3a4 4 0 0 1 0 5.4M15.3 5a7 7 0 0 1 0 10" /> : <path d="M13.5 8l4 4M17.5 8l-4 4" />}</svg>
    </button>
  );
}
