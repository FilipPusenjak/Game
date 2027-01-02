// Things that stand in the world only for one moment of the story. Whoever puts them there says how they go away again,
// so that nothing is left behind when somebody goes to the first page in the middle of it.
const left = new Set<() => void>();
/** Gives back a function that takes them away now. */
export function until(away: () => void) {
  const go = () => { if (left.delete(go)) away(); };
  left.add(go);
  return go;
}
export const tidyUp = () => [...left].forEach(go => go());
