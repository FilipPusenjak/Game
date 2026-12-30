// The short list at the top of every screen: what the player might be missing.
import { useMemo } from 'react';
import { gameData, needsYou, type GameState, type Need } from '../sim';

const GO: Record<Need['where'], string> = { company: 'Go to Company', world: 'Go to Mars', load: 'Load the ships', research: 'Go to Research' };

export function NeedsYou({ game, here, go }: { game: GameState; here: string; go: (where: Need['where']) => void }) {
  const list = useMemo(() => needsYou(gameData, game), [game]);
  if (list.length === 0) return null;
  return (
    <section className="needs" aria-label="Needs you now">
      <h2>Needs you now</h2>
      <ul>
        {list.map(n => (
          <li key={n.id} className={n.urgent ? 'urgent' : ''}>
            <span>{n.text}</span>
            {n.where !== here && (
              <button type="button" className="link" onClick={() => go(n.where)}>
                {GO[n.where]}
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
