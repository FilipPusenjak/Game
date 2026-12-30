// Holds the game being played, sends decisions to the rules, and saves after every change.
import { useCallback, useEffect, useState } from 'react';
import { advance, apply, fingerprint, fromCode, gameData as data, newGame, replay, skip, toCode, type Action, type GameState, type Move } from '../sim';

const SAVE = 'missed-window-save';

/** Changes whenever the data files or the shape of a game change, so an old save never breaks a new version. */
const VERSION = fingerprint(data);

interface Run {
  version: string;
  game: GameState;
  moves: Move[];
}

const randomLuck = () => String(Math.floor(1000 + Math.random() * 9000));
const fresh = (luck: string): Run => ({ version: VERSION, game: newGame(data, luck), moves: [] });

function load(): Run {
  try {
    const saved = localStorage.getItem(SAVE);
    if (saved) {
      const run = JSON.parse(saved) as Run;
      if (run.version === VERSION) return run;
    }
  } catch {
    // No saved game, or the browser does not allow saving. Start afresh.
  }
  return fresh(randomLuck());
}

export function useGame() {
  const [run, setRun] = useState<Run>(load);

  useEffect(() => {
    try {
      localStorage.setItem(SAVE, JSON.stringify(run));
    } catch {
      // Saving is a convenience. The game still works without it.
    }
  }, [run]);

  const act = useCallback((action: Action) => {
    setRun(r => ({ ...r, game: apply(data, r.game, action), moves: [...r.moves, { month: r.game.month, action }] }));
  }, []);
  const next = useCallback(() => setRun(r => ({ ...r, game: advance(data, r.game) })), []);
  const skipAhead = useCallback(() => setRun(r => ({ ...r, game: skip(data, r.game) })), []);
  const restart = useCallback((luck?: string) => setRun(fresh(luck?.trim() || randomLuck())), []);

  const goBack = useCallback((month: number) => setRun(r => ({ ...r, game: replay(data, r.game.luck, r.moves, month), moves: r.moves.filter(m => m.month < month) })), []);
  const code = () => toCode(data, run.game, run.moves);
  /** Opens a game code. Returns what is wrong with it, or null if it worked. */
  const open = (text: string): string | null => {
    const read = fromCode(data, text);
    if ('problem' in read) return read.problem;
    setRun({ version: VERSION, ...read });
    return null;
  };

  return { game: run.game, moves: run.moves, act, next, skipAhead, restart, goBack, code, open };
}

export type Play = ReturnType<typeof useGame>;
