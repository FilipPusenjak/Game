// What the browser remembers between two evenings.
export interface Kept {
  v: 1;
  /** how the ship came down. Without it nobody can play the night */
  down?: { x: number; z: number; hull: number; hard: boolean; touch: number };
  /** how the night ended */
  night?: { dead: string[]; park: boolean; warm: number };
  /** how the way to the water ended: how much there is, and who did not come back */
  water?: { litres: number; dead: string[] };
  /** what the storm has left: who died in it, if the garden lives, how much water there is, and if anybody heard Earth */
  dark?: { dead: string[]; garden: boolean; litres: number; heard: boolean };
  sound: number;
  /** how finely the picture is painted, or -1 for what the game finds best */
  fine: number;
  mouse: number;
  numbers: boolean;
}
const KEY = 'missed-window-fleet';
const fresh = (): Kept => ({ v: 1, sound: 0.8, fine: -1, mouse: 1, numbers: false });
const num = (x: unknown, lo: number, hi: number) => typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi;
/** A broken game is thrown away, and the wishes stay. */
export function check(x: unknown): Kept {
  const k = fresh();
  if (!x || typeof x !== 'object') return k;
  const o = x as Record<string, unknown>;
  if (num(o.sound, 0, 1)) k.sound = o.sound as number;
  if (num(o.fine, -1, 3)) k.fine = Math.round(o.fine as number);
  if (num(o.mouse, 0.1, 4)) k.mouse = o.mouse as number;
  if (typeof o.numbers === 'boolean') k.numbers = o.numbers;
  const d = o.down as Record<string, unknown> | undefined;
  if (d && num(d.x, -18000, 18000) && num(d.z, -18000, 18000) && num(d.hull, 0, 1) && typeof d.hard === 'boolean' && num(d.touch, 0, 30)) k.down = { x: d.x as number, z: d.z as number, hull: d.hull as number, hard: d.hard, touch: d.touch as number };
  const n = o.night as Record<string, unknown> | undefined;
  if (k.down && n && Array.isArray(n.dead) && n.dead.every(q => typeof q === 'string') && typeof n.park === 'boolean' && num(n.warm, 0, 2000)) k.night = { dead: n.dead as string[], park: n.park, warm: n.warm as number };
  const w = o.water as Record<string, unknown> | undefined;
  if (k.night && w && num(w.litres, 0, 5000) && Array.isArray(w.dead) && w.dead.every(q => typeof q === 'string')) k.water = { litres: w.litres as number, dead: w.dead as string[] };
  const s = o.dark as Record<string, unknown> | undefined;
  if (k.water && s && num(s.litres, 0, 5000) && typeof s.garden === 'boolean' && typeof s.heard === 'boolean' && Array.isArray(s.dead) && s.dead.every(q => typeof q === 'string')) k.dark = { dead: s.dead as string[], garden: s.garden, litres: s.litres as number, heard: s.heard };
  return k;
}
/** Somebody wants to play a later mission at once. What they have not played counts as gone well, and what they have played stays. */
export const ahead = (k: Kept): Pick<Kept, 'down' | 'night'> => ({ down: k.down ?? { x: 200, z: -500, hull: 1, hard: false, touch: 4 }, night: k.night ?? { dead: [], park: true, warm: 100 } });
/** The same for the storm. */
export const further = (k: Kept): Pick<Kept, 'down' | 'night' | 'water'> => ({ ...ahead(k), water: k.water ?? { litres: 800, dead: [] } });
export const KEEP = {
  read(): Kept { try { return check(JSON.parse(localStorage.getItem(KEY) ?? 'null')); } catch { return fresh(); } },
  write(k: Kept) { try { localStorage.setItem(KEY, JSON.stringify(k)); } catch { /* then it is only for today */ } },
};
