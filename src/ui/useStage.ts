// What the player hears and sees when something happens: the music, the sounds and the big scenes.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useStill } from './scene/moving';
import { showFor, type Show } from './scene/shows';
import { moodOf, soundsOf } from './sound/listen';
import { change, getSettings, onChange, play as sound, setMood, type Settings } from './sound/player';
import type { Play } from './useGame';

export const useSettings = (): [Settings, typeof change] => [useSyncExternalStore(onChange, getSettings), change];

/** The big scene to show now, and how to end it. "place" is what the map shows. */
export function useStage(play: Play, place: string): [Show | null, () => void] {
  const { game, running, fast } = play;
  const still = useStill();
  const before = useRef({ game, running });
  const [show, setShow] = useState<Show | null>(null);
  useEffect(() => {
    const was = before.current;
    before.current = { game, running };
    if (was.game === game) return;
    const next = still ? null : showFor(was.game, game, getSettings().shows, running);
    if (next || game.luck !== was.game.luck) setShow(next);
    soundsOf(was.game, game, was.running && !running)
      // The big scene brings its own sound.
      .filter(x => !next || !['launch', 'land', 'triumph', 'loss', 'coins', 'bigCrisis', 'hold'].includes(x))
      .forEach((x, i) => sound(x, { after: i * 0.55, loud: (x === 'launch' && place !== 'earth' ? 0.45 : 1) * (fast && running ? 0.6 : 1) }));
  }, [game, running]);
  const mood = moodOf(game, place);
  useEffect(() => setMood(mood), [mood]);
  return [show, useCallback(() => setShow(null), [])];
}
