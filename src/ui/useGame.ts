// Holds the game being played, sends decisions to the rules, and saves after every change.
import { useCallback, useEffect, useRef, useState } from 'react';
import { advance, apply, fingerprint, fromCode, mustStop, newGame, openOld, playsTheSame, replay, STILL_OPEN, toCode, whyNot, type Action, type GameState, type Move, type News } from '../sim';
import { data, playAt } from './data';

export const SAVE = 'missed-window-save-2';
/** How long each month shows on the screen while time runs on. */
const TICK = { usual: 480, fast: 110 };
const LONGEST = 60;

/** Changes whenever the data files or the shape of a game change, so an old save never breaks a new version. */
const VERSION = fingerprint(data);

interface Run {
  version: string;
  game: GameState;
  moves: Move[];
  /** true for a game from an older version that would play out differently now, so it cannot go back or be shared */
  older?: boolean;
}

const randomLuck = () => String(Math.floor(1000 + Math.random() * 9000));
const fresh = (luck: string, level = data.level): Run => ({ version: VERSION, game: newGame(playAt(level), luck), moves: [] });

function load(): Run {
  try {
    const saved = localStorage.getItem(SAVE);
    if (saved) {
      const run = JSON.parse(saved) as Run;
      if (run.version === VERSION) {
        playAt(run.game.level, run.game);
        return run;
      }
      if (STILL_OPEN.includes(run.version)) {
        const rules = playAt(run.game.level);
        const game = openOld(rules, run.game);
        return { ...run, game, version: VERSION, older: !!run.older || !playsTheSame(rules, game, run.moves) };
      }
    }
  } catch {
    // No saved game, or the browser does not allow saving. Start afresh.
  }
  return fresh(randomLuck());
}

export function useGame() {
  const [run, setRun] = useState<Run>(load);
  playAt(run.game.level, run.game);
  const [running, setRunning] = useState(false);
  /** the month when time was last set going, so the screen can show what happened since */
  const [since, setSince] = useState(run.game.month);
  /** the reports that made the clock stop just now */
  const [why, setWhy] = useState<News[]>([]);
  const ticks = useRef(0);
  const [fast, setFast] = useState(false);

  useEffect(() => {
    if (running) return;
    try {
      localStorage.setItem(SAVE, JSON.stringify(run));
    } catch {
      // Saving is a convenience. The game still works without it.
    }
  }, [run, running]);

  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => {
      const next = advance(data, run.game);
      ticks.current += 1;
      arrive(next);
      if (mustStop(data, run.game, next) || ticks.current >= LONGEST) setRunning(false);
    }, fast ? TICK.fast : TICK.usual);
    return () => clearTimeout(timer);
  }, [run, running, fast]);

  const arrive = (next: GameState) => {
    const seen = new Set(run.game.news);
    setWhy(next.news.filter(n => n.stop && !seen.has(n)));
    setRun({ ...run, game: next });
  };

  /** Does what the player decided. A decision that is no longer possible, like a second press on the same button, changes nothing. */
  const act = useCallback((action: Action) => {
    setRun(r => (whyNot(data, r.game, action) ? r : { ...r, game: apply(data, r.game, action), moves: [...r.moves, { month: r.game.month, action }] }));
  }, []);
  /** Lets time run until something needs the player. */
  const go = () => {
    ticks.current = 0;
    setSince(run.game.month);
    setRunning(true);
  };
  const oneMonth = () => {
    setSince(run.game.month);
    arrive(advance(data, run.game));
  };
  const pause = () => setRunning(false);
  const start = (r: Run) => {
    playAt(r.game.level, r.game);
    setRunning(false);
    setWhy([]);
    setRun(r);
    setSince(r.game.month);
  };
  /** A new game, at the same level unless another one is given. */
  const restart = (luck?: string, level?: string) => start(fresh(luck?.trim() || randomLuck(), level));
  const goBack = (month: number) => start({ ...run, game: replay(data, run.game.luck, run.moves, month), moves: run.moves.filter(m => m.month < month) });
  const code = () => toCode(data, run.game, run.moves);
  /** Opens a game code. Returns what is wrong with it, or null if it worked. */
  const open = (text: string): string | null => {
    const read = fromCode(data, text);
    if ('problem' in read) return read.problem;
    start({ version: VERSION, ...read });
    return null;
  };

  return { game: run.game, older: !!run.older, moves: run.moves, running, since, why, fast, setFast, act, go, oneMonth, pause, restart, goBack, code, open };
}

export type Play = ReturnType<typeof useGame>;
