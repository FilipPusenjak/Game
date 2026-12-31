// Going back to an earlier window, sharing a game as a code, and starting again.
import { useState } from 'react';
import { monthName, windowOpen } from '../../sim';
import { data } from '../data';
import { money, Panel } from '../parts';
import type { Play } from '../useGame';
import { SoundSettings } from './Sound';

const world = data.worlds[0];

const OLDER = 'This game began in an older version. You can play on, but it cannot go back in time or be shared as a code.';

/** Every window so far, newest first. Going back undoes everything decided from that month on. */
export function EarlierWindows({ play }: { play: Play }) {
  const s = play.game;
  const past = s.history.filter(h => h.month + 1 < s.month + (s.outcome ? 1 : 0) && windowOpen(world, h.month + 1)).reverse();
  if (past.length === 0) return null;
  if (play.older) return <p className="note">{OLDER}</p>;
  return (
    <div className="past">
      <p>Go back to the start of a window. Everything you decided after that is undone.</p>
      <ul>
        {past.map(h => (
          <li key={h.month}>
            <button type="button" className="link" onClick={() => play.goBack(h.month + 1)}>
              {monthName(data, h.month + 1)}
            </button>{' '}
            <small>
              {h.people} {h.people === 1 ? 'person' : 'people'} on {world.name}, {money(h.cash)}
            </small>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Menu({ play, close }: { play: Play; close: () => void }) {
  const [luck, setLuck] = useState('');
  const [code, setCode] = useState('');
  const [told, setTold] = useState('');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(play.code());
      setTold('Copied. Paste it anywhere to keep or share this game.');
    } catch {
      setCode(play.code());
      setTold('Your browser does not allow copying. The code is in the box below, so you can select it yourself.');
    }
  };
  return (
    <Panel title="This game" note={`${data.levels.find(l => l.id === play.game.level)!.name} game, luck number ${play.game.luck}. The same number and the same decisions give exactly the same game.`} onClose={close}>
      <SoundSettings />
      {!play.game.outcome && play.game.month > world.windows.firstMonth && (
        <details>
          <summary>Go back in time</summary>
          <EarlierWindows play={play} />
        </details>
      )}
      <details>
        <summary>Start a new game</summary>
        <form
          onSubmit={e => {
            e.preventDefault();
            play.restart(luck);
            setLuck('');
          }}
        >
          <label htmlFor="luck">Luck number</label>
          <input id="luck" value={luck} onChange={e => setLuck(e.target.value)} placeholder="random" maxLength={24} />
          <button type="submit" className="btn quiet">
            Start new game
          </button>
        </form>
      </details>
      <details>
        <summary>Save or share this game as a code</summary>
        <form
          onSubmit={e => {
            e.preventDefault();
            const problem = play.open(code);
            setTold(problem ?? 'Game opened.');
            if (!problem) setCode('');
          }}
        >
          {play.older ? <p className="note">{OLDER}</p> : (
            <button type="button" className="btn quiet" onClick={copy}>
              Copy this game’s code
            </button>
          )}
          <label htmlFor="code">Open a code</label>
          <input id="code" value={code} onChange={e => setCode(e.target.value)} placeholder="MW4/…" />
          <button type="submit" className="btn quiet" disabled={!code.trim()}>
            Open this game
          </button>
        </form>
        <p role="status">{told}</p>
      </details>
    </Panel>
  );
}
