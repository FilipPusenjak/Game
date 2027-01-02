// What the browser remembers: the best stars of every part, and later the chapter that is being played.
const KEY = 'missed-window-3d';
type Kept = Record<string, unknown>;

const read = (): Kept => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Kept;
  } catch {
    return {};
  }
};
const write = (k: Kept) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(k));
  } catch { /* A browser that keeps nothing can still play. */ }
};
const number = (x: unknown) => (typeof x === 'number' ? x : 0);

/** The most stars anybody got in each part. The names land, town and drive are from the first version. */
export const bestStars = (): Record<string, number> => Object.fromEntries(Object.entries(read()).filter(([, v]) => typeof v === 'number')) as Record<string, number>;
export const keepStars = (part: string, stars: number) => {
  const k = read();
  write({ ...k, [part]: Math.max(number(k[part]), stars) });
};
/** True only once, and never again in this browser. */
export const firstTime = (what: string): boolean => {
  const k = read();
  const seen = (k.seen ?? {}) as Record<string, boolean>;
  if (!seen[what]) write({ ...k, seen: { ...seen, [what]: true } });
  return !seen[what];
};
export const keepGame = (game: unknown) => write({ ...read(), game });
export const keptGame = (): unknown => read().game ?? null;
export const forgetGame = () => {
  const { game: _, ...k } = read();
  write(k);
};

/** One's own best flights in the simulator, as lists of places. */
export interface KeptFlight { trace: number[]; time: number; stars: number }
const flights = () => (read().flights ?? {}) as Record<string, KeptFlight | undefined>;
export const keptFlight = (kind: string): KeptFlight | null => flights()[kind] ?? null;
export const keepFlight = (kind: string, f: KeptFlight) => write({ ...read(), flights: { ...flights(), [kind]: f } });
