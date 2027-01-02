// Single parts of the game that can be started on their own: "#try=name" behind the address, or "#test=name" for a script.
// Every file in this folder gives one or more of them.
import type { Scene } from '../flow';
import type { Play } from '../play';

export type Tryout = (p: Play) => Scene;
const files = import.meta.glob<{ tryouts?: Record<string, Tryout> }>('./*.ts', { eager: true });
export const tryout = (name: string): Tryout | null => {
  for (const f of Object.values(files)) if (f.tryouts?.[name]) return f.tryouts[name];
  return null;
};
