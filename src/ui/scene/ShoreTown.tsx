// The town on Titan: its ground, the lake in front of it, its weather, what cold and warmth do to a building, and the ten buildings that stand only there.
import { airOf, pointsAt, feelsAt, standing, cargoOf, rulesFor, tideAt, worldOf, type Colony, type GameState, type World } from '../../sim';
import { data } from '../data';
import { at, points, type Point } from './iso';
import { Box, Dome, Shadow, type Draw } from './shapes';

const INK = '#3a2230';
const CREAM = '#fffaf4';
const RED = '#e4572e';
const GOLD = '#ffb52e';
const TEAL = '#1f8a9c';
const FROST = '#cfeaf5';

// ---------- the lake ----------

/** How far the lake reaches out in front of the town, in squares. */
export const SHORE = 1.55;
/** How high the lake stands, for low, usual and high water. */
const LEVEL = [-27, -15, -3];
export const tideNow = (s: GameState, world: World): number => tideAt(worldOf(rulesFor(data, s, world.id), world.id).lake!, s.month);

/** A small boat with a cabin and a lamp. It sails to the left. */
export const Boat = ({ paint = RED, lamp = true }: { paint?: string; lamp?: boolean }) => (
  <g>
    <path d="M-27 -5h50l-5 12q-2 4 -7 4h-25q-6 0 -8 -5z" fill={paint} /><path d="M-27 -5h50l-2 5h-46z" fill={CREAM} />
    <path d="M-4 -5v-14h17v14z" fill={CREAM} /><path d="M7 -19h6v14h-6z" fill="#dccfc8" /><path d="M-7 -19h23l-3 -5h-17z" fill={TEAL} />
    <circle cx={2} cy={-12} r={3} fill="#ffe08a" stroke={INK} strokeWidth={1.4} />
    <path d="M-15 -5v-22" stroke={INK} strokeWidth={2.2} strokeLinecap="round" />{lamp && <circle cx={-15} cy={-28} r={3} fill={GOLD} className="blink" />}
  </g>
);
const PAINTS = [RED, TEAL, '#8a4b8f', '#3f8a3a', '#d08a1e'];
export const boatPaint = (n: number) => PAINTS[n % PAINTS.length];

/** Dark fuel that lies in front of the town, with the orange sky in it. Boats that are at home lie in front of their houses. */
export function LakeFront({ game: s, world, c, still }: { game: GameState; world: World; c: Colony; still: boolean }) {
  const { wide, deep } = world.map;
  const tide = tideNow(s, world);
  const z = LEVEL[tide];
  const [from, to] = [deep - 1, deep - 1 + 1 + SHORE];
  const houses = standing(c).filter(m => cargoOf(data, m.cargo).boats);
  const out = (id: string) => c.lake!.trips.some(t => t.from === id);
  const glints: [number, number, number][] = [[0.7, 0.4, 30], [2.2, 1.1, 46], [3.9, 0.5, 34], [5.3, 1.5, 52], [6.9, 0.7, 30], [8, 1.9, 40], [1.2, 1.9, 36], [4.4, 2.1, 30]];
  return (
    <g className="nohit">
      <defs><linearGradient id="fuel-lake" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8a4f2a" /><stop offset="0.4" stopColor="#553049" /><stop offset="1" stopColor="#2c1c33" /></linearGradient></defs>
      {/* Its front edge is a cut through the lake, as thick as the ground. */}
      <polygon points={points([at(0, to, z), at(wide, to, z), at(wide, to, -46), at(0, to, -46)])} fill="#24162c" /><polygon points={points([at(wide, from, z), at(wide, to, z), at(wide, to, -46), at(wide, from, -46)])} fill="#1c1124" />
      <polygon points={points([at(0, from, z), at(wide, from, z), at(wide, to, z), at(0, to, z)])} fill="url(#fuel-lake)" />
      <path d={`M${at(0, from, z).join(' ')}L${at(wide, from, z).join(' ')}`} stroke="#ffd9a0" strokeWidth={3} opacity={0.6} />
      {glints.map(([u, v, long], i) => { const [a, b] = at(u, from + 0.25 + v, z); return <path key={u} d={`M${a - long / 2} ${b}q${long / 4} -4 ${long / 2} 0t${long / 2} 0`} fill="none" stroke={i % 2 ? '#e39a4c' : '#ffcf8a'} strokeWidth={2.6} strokeLinecap="round" opacity={0.5} className={still ? undefined : 'shimmer'} style={{ animationDelay: `${-i * 0.7}s` }} />; })}
      {houses.map((m, i) => {
        if (out(m.id) || m.repair) return null;
        const [a, b] = at((m.spot! % wide) + 0.5, from + 0.52, z);
        return <g key={m.id} transform={`translate(${a} ${b})`}><g className={still ? undefined : 'floats-a-bit'}><g transform="scale(0.82)"><Boat paint={boatPaint(i)} /></g></g></g>;
      })}
      {c.lake!.trips.slice(0, 3).map((t, i) => {
        // Boats that are on their way are small and far out.
        const [a, b] = at(1.4 + i * 2.7, from + 1.9 + (i % 2) * 0.28, z);
        const n = houses.findIndex(m => m.id === t.from);
        return <g key={t.from + t.left} transform={`translate(${a} ${b})`}><g className={still ? undefined : 'paces'}><path d="M-22 12q20 5 44 0" stroke="#ffcf8a" strokeWidth={2} fill="none" opacity={0.6} /><g transform="scale(0.56)"><Boat paint={boatPaint(Math.max(0, n))} /></g></g></g>;
      })}
    </g>
  );
}

/** At high water the low shore stands in the lake. */
export const Flooded = ({ x, y, z }: { x: number; y: number; z: number }) => <polygon points={points([at(x, y + 0.12, z + 2), at(x + 1, y + 0.12, z + 2), at(x + 1, y + 1, z + 2), at(x, y + 1, z + 2)])} fill="#553049" opacity={0.62} className="nohit" />;

// ---------- ground ----------

/** What lies on a square where nothing stands. */
export function GroundMarks({ kind, x, y, z }: { kind: string; x: number; y: number; z: number }) {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  const n = x * 7 + y * 5;
  switch (kind) {
    case 'duneSand':
      return <path d={`M${a - 32} ${b + 1}q16 -11 30 -3t32 -2M${a - 20} ${b + 9}q14 -9 26 -2t20 -3M${a - 16} ${b - 9}q12 -8 22 -2t16 -2`} fill="none" stroke="#a8825a" strokeWidth={2.8} strokeLinecap="round" />;
    case 'graniteIce':
      return <><path d={`M${a - 26} ${b + 3}l12 -9 9 6 14 -11M${a - 4} ${b + 9}l11 -7 13 3`} fill="none" stroke="#fffdf5" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" /><path d={`M${a + 20} ${b - 8}l1.800 4.600 4.800 1.800 -4.800 1.800 -1.800 4.600 -1.800 -4.600 -4.800 -1.800 4.800 -1.800z`} fill="#fff" /></>;
    case 'shoreLow':
      return <path d={`M${a - 30} ${b + 5}q10 -5 18 0t18 0 18 -1`} fill="none" stroke="#5d4326" strokeWidth={2.4} strokeLinecap="round" opacity={0.7} />;
    case 'shoreHigh':
      // Round pebbles of ice, as in the only photo that anybody ever took on this ground.
      return <>{[[-20, 2, 8], [-4, 8, 6], [12, 2, 9], [26, 6, 5], [-8, -6, 5], [6, -8, 6]].map(([dx, dy, r]) => <g key={dx}><ellipse cx={a + dx} cy={b + dy} rx={r} ry={r * 0.62} fill="#e9dcc0" /><path d={`M${a + dx - r} ${b + dy}a${r} ${r * 0.62} 0 0 0 ${2 * r} 0z`} fill="#b59c72" /></g>)}</>;
    default:
      return n % 4 === 0 ? <>{[[-14, 3, 5], [10, -4, 4], [18, 5, 3]].map(([dx, dy, r]) => <ellipse key={dx} cx={a + dx} cy={b + dy} rx={r} ry={r * 0.6} fill="#e6d3a8" />)}</> : null;
  }
}

// ---------- cold and warmth ----------

/** What warmth looks like: blue where things freeze, green where all is well, red where the ground melts. */
export const WARM = { frozen: '#2f7fb0', fine: '#3f8a3a', melts: '#cf3a1c' };
/** Above the building that it speaks of. */
export function Warmth({ x, y, z, n, feels, small }: { x: number; y: number; z: number; n: number; feels: keyof typeof WARM; /** for an empty square */ small?: boolean }) {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  const text = `${n < 0 ? '\u2212' : ''}${Math.abs(n)}`;
  return small ? (
    <g transform={`translate(${a} ${b})`} className="nohit"><circle r={11.5} fill={WARM[feels]} /><text y={5} textAnchor="middle" fontSize={15} fontWeight={800} fill="#fff">{text}</text></g>
  ) : (
    <g transform={`translate(${a - 24} ${b - 42})`} className="nohit">
      <path d="M-5 -14a5 5 0 0 1 10 0v13a8.500 8.500 0 1 1 -10 0z" fill={CREAM} stroke={WARM[feels]} strokeWidth={2.6} /><circle cy={6} r={5} fill={WARM[feels]} /><path d={`M0 6v${feels === 'melts' ? -19 : feels === 'fine' ? -12 : -4}`} stroke={WARM[feels]} strokeWidth={3.6} strokeLinecap="round" />
      <rect x={7} y={-15} width={text.length > 1 ? 28 : 20} height={21} rx={9} fill={WARM[feels]} /><text x={text.length > 1 ? 21 : 17} y={0.500} textAnchor="middle" fontSize={15} fontWeight={800} fill="#fff">{text}</text>
    </g>
  );
}

/** What every building and every free square would feel if this crate stood on a square. */
export function warmthWith(game: GameState, plain: World, c: Colony, placing: { machine: string; cargo: string } | null, ghost: number | null): { on: Map<number, { n: number; feels: keyof typeof WARM }>; free: Map<number, { n: number; feels: keyof typeof WARM }> } {
  const rules = rulesFor(data, game, plain.id);
  const world = worldOf(rules, plain.id);
  const heat = world.heat!;
  const others = placing ? { ...c, machines: c.machines.filter(m => m.id !== placing.machine) } : c;
  const moved = placing && ghost !== null ? { ...others, machines: [...others.machines, { ...c.machines.find(m => m.id === placing.machine)!, spot: ghost, outUntil: 0, repair: null }] } : others;
  const on = new Map<number, { n: number; feels: keyof typeof WARM }>();
  for (const m of standing(moved)) {
    const n = pointsAt(rules, world, moved, cargoOf(rules, m.cargo), m.spot!);
    on.set(m.spot!, { n: n + heat.outside, feels: feelsAt(heat, cargoOf(rules, m.cargo), c.map[m.spot!], n) });
  }
  const free = new Map<number, { n: number; feels: keyof typeof WARM }>();
  if (placing) c.map.forEach((kind, i) => {
    const item = cargoOf(rules, placing.cargo);
    const n = pointsAt(rules, world, others, item, i);
    free.set(i, { n: n + heat.outside, feels: feelsAt(heat, item, kind, n) });
  });
  return { on, free };
}

/** White caps and icicles on something that has frozen. */
export function Icy({ x, y, z }: { x: number; y: number; z: number }) {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  return (
    <g className="nohit">
      <ellipse cx={a} cy={b + 2} rx={42} ry={20} fill={FROST} opacity={0.5} />
      <path d={`M${a - 26} ${b - 26}q10 -12 26 -12t26 12q-4 7 -9 3 -4 7 -9 1 -5 8 -10 0 -4 6 -9 0 -6 5 -15 -4z`} fill="#fff" opacity={0.95} />
      {[[-18, 11], [-6, 15], [7, 13], [18, 10]].map(([dx, h]) => <path key={dx} d={`M${a + dx - 3} ${b - 23}h6l-3 ${h}z`} fill={FROST} stroke="#9fd0e6" strokeWidth={1} />)}
    </g>
  );
}
/** Water where there was hard ground. The further a building has sunk, the wider it is. */
export function Puddle({ x, y, z, sunk }: { x: number; y: number; z: number; sunk: number }) {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  const r = 30 + 3.5 * sunk;
  return <g className="nohit"><ellipse cx={a} cy={b + 4} rx={r} ry={r * 0.5} fill="#5f4a3a" /><ellipse cx={a} cy={b + 5} rx={r - 4} ry={r * 0.5 - 3} fill="#7fb4c4" /><path d={`M${a - r * 0.5} ${b + 11}q${r * 0.25} 4 ${r * 0.5} 0`} stroke="#d6f1f7" strokeWidth={2.4} fill="none" strokeLinecap="round" /></g>;
}
/** How a building stands after so many months on melting ground. */
export const tilted = (x: number, y: number, z: number, sunk: number): string | undefined => {
  if (sunk === 0) return undefined;
  const [a, b] = at(x + 0.5, y + 0.5, z);
  return `translate(0 ${sunk * 4}) rotate(${((x + y) % 2 ? 1 : -1) * sunk * 2.6} ${a.toFixed(1)} ${(b + 8).toFixed(1)})`;
};

// ---------- sky and weather ----------

/** Saturn behind the haze. On clear nights it hangs there with all its rings. */
export function SaturnSky({ deep, clear }: { deep: number; clear: boolean }) {
  return (
    <g className="nohit" transform={`translate(${-deep * 53 + 104} 18)`} opacity={clear ? 1 : 0.36}>
      {clear && [[-96, -40, 1.8], [-64, 56, 1.4], [92, -62, 2], [120, 6, 1.5], [60, 62, 1.7], [-120, 18, 1.5]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill="#fff2c9" />)}
      <Saturn />
    </g>
  );
}
export const Saturn = () => (
      <g transform="rotate(-17)">
        <path d="M-92 0a92 21 0 0 1 184 0" fill="none" stroke="#f7e3b4" strokeWidth={11} /><path d="M-72 0a72 15 0 0 1 144 0" fill="none" stroke="#c99a58" strokeWidth={5} />
        <circle r={45} fill="#f3d9a0" /><path d="M-44 -10q44 11 88 0v9q-44 11 -89 0zM-41 15q41 11 82 0l-5 10q-36 8 -72 0z" fill="#d9ae6c" /><path d="M16 -42a45 45 0 0 1 0 84a60 60 0 0 0 0 -84z" fill="#b98a4c" opacity={0.6} />
        <path d="M-92 0a92 21 0 0 0 184 0" fill="none" stroke="#f7e3b4" strokeWidth={11} /><path d="M-72 0a72 15 0 0 0 144 0" fill="none" stroke="#c99a58" strokeWidth={5} />
      </g>
);

/** Rain, fog, wind or a clear night over the town. */
export function TitanWeather({ id, middle, width, height, still }: { id: string; middle: number; width: number; height: number; still: boolean }) {
  const left = middle - width / 2;
  if (id === 'slowRain') return (
    <g className="nohit">
      {[0.16, 0.44, 0.76].map((u, i) => <path key={u} transform={`translate(${left + width * u} ${-62 + (i % 2) * 20}) scale(${1.25 - i * 0.1})`} d="M-70 12a22 20 0 0 1 20 -32a34 30 0 0 1 58 -6a26 24 0 0 1 42 12a18 17 0 0 1 6 26z" fill="#a8702f" opacity={0.7} />)}
      {Array.from({ length: 30 }, (_, i) => { const [x, y] = [left + width * (((i * 37) % 100) / 100), (height * ((i * 53) % 100)) / 100]; return <path key={i} className={still ? undefined : 'slow-drop'} style={{ animationDelay: `${-((i * 0.83) % 6)}s` }} d={`M${x} ${y}q7 9 0 14q-7 -5 0 -14z`} fill="#ffcf7a" stroke="#8a4f2a" strokeWidth={1.4} opacity={0.9} />; })}
    </g>
  );
  if (id === 'orangeFog') return (
    <g className="nohit">
      <defs><radialGradient id="titan-fog"><stop offset="0.2" stopColor="#e7a14a" stopOpacity={0.72} /><stop offset="1" stopColor="#e7a14a" stopOpacity={0} /></radialGradient></defs>
      {[[0.22, 0.34, 0.34], [0.6, 0.26, 0.36], [0.36, 0.72, 0.42], [0.8, 0.62, 0.34]].map(([u, v, r], i) => <ellipse key={u} className={still ? undefined : 'drifts'} style={{ animationDelay: `${-i * 3}s` }} cx={left + width * u} cy={height * v} rx={width * r} ry={height * r * 0.62} fill="url(#titan-fog)" />)}
    </g>
  );
  if (id === 'dryWind') return <g className="nohit">{[0.12, 0.3, 0.5, 0.68, 0.86].map((v, i) => <path key={v} className={still ? undefined : 'shimmer'} style={{ animationDelay: `${-i * 0.5}s` }} d={`M${left + width * (0.1 + (i % 3) * 0.1)} ${height * v}q${width * 0.14} ${i % 2 ? 20 : -20} ${width * 0.28} 0t${width * 0.26} 0`} fill="none" stroke="#fff0cf" strokeWidth={i % 2 ? 4 : 7} strokeLinecap="round" opacity={0.5} />)}</g>;
  return null;
}
/** The weather of today, if there is any. */
export const weatherNow = (s: GameState, world: World) => { const x = world.lake && airOf(data, s, world.id); return x?.here ? x.kind : null; };

// ---------- buildings ----------

const lakePump: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.45, z);
  const mouth = at(x + 0.5, y + 1.16, z - 14);
  return (
    <>
      <Shadow p={[a, b]} r={34} />
      <path d={`M${a - 4} ${b - 12}Q${mouth[0] + 24} ${mouth[1] - 32} ${mouth[0]} ${mouth[1]}`} fill="none" stroke={INK} strokeWidth={9} strokeLinecap="round" /><path d={`M${a - 4} ${b - 12}Q${mouth[0] + 24} ${mouth[1] - 32} ${mouth[0]} ${mouth[1]}`} fill="none" stroke="#8d86bd" strokeWidth={4.5} strokeLinecap="round" strokeDasharray="7 5" />
      <Box x={x + 0.26} y={y + 0.2} w={0.5} d={0.44} z={z} h={15} c={['#ffd98a', '#d98e22', '#b56f14']} />
      {/* A nodding beam, like those beside old roads in Texas. */}
      <path d={`M${a} ${b - 14}l8 -30 8 30`} fill="none" stroke={INK} strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" />
      <path d={`M${a - 22} ${b - 36}L${a + 36} ${b - 54}`} stroke={RED} strokeWidth={9} strokeLinecap="round" /><path d={`M${a - 28} ${b - 46}q-9 12 2 22l9 -4v-16z`} fill={RED} /><circle cx={a + 8} cy={b - 45} r={4.500} fill={GOLD} stroke={INK} strokeWidth={2} />
      <path d={`M${a + 36} ${b - 54}v28`} stroke={INK} strokeWidth={3} /><circle cx={a + 36} cy={b - 24} r={9} fill={INK} /><circle cx={a + 36} cy={b - 24} r={4} fill="#cbc4d2" />
    </>
  );
};

const boatHouse: Draw = (x, y, z) => {
  const [lo, hi, top] = [0.12, 0.88, z + 27];
  const roof = z + 50;
  const [a, b] = at(x + 0.5, y + 0.82, z);
  return (
    <>
      <Shadow p={at(x + 0.5, y + 0.5, z)} r={42} />
      <Box x={x + lo} y={y + 0.2} w={hi - lo} d={0.62} z={z} h={27} c={['#c9744a', '#c25f38', '#9c4526']} />
      {/* The gable looks at the lake. */}
      <polygon points={points([at(x + lo - 0.03, y + 0.16, top), at(x + 0.5, y + 0.16, roof), at(x + 0.5, y + 0.86, roof), at(x + lo - 0.03, y + 0.86, top)])} fill="#2b7f8e" />
      <polygon points={points([at(x + hi + 0.03, y + 0.16, top), at(x + 0.5, y + 0.16, roof), at(x + 0.5, y + 0.86, roof), at(x + hi + 0.03, y + 0.86, top)])} fill={TEAL} />
      <polygon points={points([at(x + lo, y + 0.82, top), at(x + 0.5, y + 0.82, roof - 3), at(x + hi, y + 0.82, top)])} fill="#d98054" />
      <polygon points={points([at(x + 0.26, y + 0.82, z), at(x + 0.74, y + 0.82, z), at(x + 0.74, y + 0.82, z + 23), at(x + 0.26, y + 0.82, z + 23)])} fill={INK} />
      <polygon points={points([at(x + 0.28, y + 0.82, z), at(x + 0.72, y + 0.82, z), at(x + 0.66, y + 1, z - 4), at(x + 0.34, y + 1, z - 4)])} fill="#8a5a34" />
      <g transform={`translate(${a + 1} ${b - 37})`}><circle r={7.500} fill="none" stroke={CREAM} strokeWidth={5} /><circle r={7.500} fill="none" stroke={RED} strokeWidth={5} strokeDasharray="5.9 5.9" /></g>
      <path d={`M${at(x + 0.5, y + 0.5, roof).join(' ')}v-20`} stroke={INK} strokeWidth={2.4} /><path d={`M${at(x + 0.5, y + 0.5, roof + 20).join(' ')}q10 -4 18 1v10q-9 -5 -18 0z`} fill={GOLD} />
    </>
  );
};

const refinery: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  const column = (dx: number, dy: number, h: number, c: [string, string], n: number) => (
    <g key={dx}><path d={`M${a + dx - 9} ${b + dy}v${-h}a9 7 0 0 1 18 0v${h}a9 4.500 0 0 1 -18 0z`} fill={c[0]} /><path d={`M${a + dx + 2} ${b + dy + 4}v${-h - 10}q7 2 7 6v${h}q0 3 -7 4z`} fill={c[1]} />{Array.from({ length: n }, (_, i) => <path key={i} d={`M${a + dx - 9} ${b + dy - 11 - i * 14}a9 4.500 0 0 0 18 0`} fill="none" stroke={CREAM} strokeWidth={2.6} />)}</g>
  );
  return (
    <>
      <Shadow p={[a, b]} r={44} />
      <Box x={x + 0.1} y={y + 0.14} w={0.8} d={0.72} z={z} h={5} c={['#8d8394', '#6f667a', '#5b5470']} />
      {column(-4, -12, 56, ['#ffb52e', '#d98e22'], 3)}{column(17, -3, 42, ['#e4572e', '#b93e1c'], 2)}
      <path d={`M${a - 4} ${b - 68}q12 -12 21 14M${a + 26} ${b - 26}h13v22`} fill="none" stroke="#cbc4d2" strokeWidth={4} />
      <circle cx={a - 25} cy={b - 11} r={15} fill="#4fa37a" /><path d={`M${a - 25} ${b - 26}a15 15 0 0 1 0 30q9 -15 0 -30z`} fill="#37805c" /><path d={`M${a - 35} ${b - 15}q2 -7 8 -8`} stroke="#bfe9cf" strokeWidth={3} fill="none" strokeLinecap="round" />
      <path d={`M${a + 39} ${b - 2}v-44`} stroke={INK} strokeWidth={4} strokeLinecap="round" /><path d={`M${a + 39} ${b - 47}q-9 -9 1 -20q9 9 -1 20z`} fill="#ff8a2e" className="glow" /><path d={`M${a + 39} ${b - 48}q-4 -5 1 -11q4 5 -1 11z`} fill="#ffe08a" />
      {/* Crates of coloured crumbs wait for the tanker. */}
      {[['#4fa3c7', -4, 15], ['#ffb52e', 9, 9], ['#8a4b8f', 7, 19]].map(([c, dx, dy]) => <g key={c as string}><ellipse cx={a + (dx as number)} cy={b + (dy as number)} rx={7.500} ry={4} fill={INK} opacity={0.5} /><path d={`M${a + (dx as number) - 7} ${b + (dy as number) - 1}q7 -12 14 0q-7 4 -14 0z`} fill={c as string} /></g>)}
    </>
  );
};

const fillingStation: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.72, y + 0.24, z);
  const [p, q] = at(x + 0.34, y + 0.72, z);
  return (
    <>
      <Shadow p={at(x + 0.5, y + 0.5, z)} r={44} />
      <path d={`M${a - 17} ${b + 2}l5 -18M${a + 17} ${b + 2}l-5 -18`} stroke="#6f6579" strokeWidth={4} /><circle cx={a} cy={b - 28} r={23} fill="#eaf4f7" /><path d={`M${a + 4} ${b - 51}a23 23 0 0 1 0 46q12 -23 0 -46z`} fill="#b7d0da" /><path d={`M${a - 23} ${b - 28}a23 9 0 0 0 46 0`} fill="none" stroke={RED} strokeWidth={4.500} />
      <path d={`M${a - 15} ${b - 41}q5 -8 14 -8`} stroke="#fff" strokeWidth={4} fill="none" strokeLinecap="round" />
      {/* A roof on two posts, and a pump under it as at any other filling station. */}
      {[[0.12, 0.9], [0.6, 0.9]].map(([u, v]) => <path key={u} d={`M${at(x + u, y + v, z).join(' ')}V${at(x + u, y + v, z + 40)[1]}`} stroke="#cbc4d2" strokeWidth={4} />)}
      <path d={`M${p - 9} ${q + 2}v-25q0 -4 4 -4h10q4 0 4 4v25z`} fill={RED} /><path d={`M${p - 6} ${q - 23}h12v8h-12z`} fill="#dff1f6" /><path d={`M${p + 9} ${q - 6}q9 5 9 -6t-6 -12`} fill="none" stroke={INK} strokeWidth={2.8} strokeLinecap="round" />
      <Box x={x + 0.04} y={y + 0.5} w={0.64} d={0.46} z={z + 40} h={8} c={['#fff3dd', RED, '#b93e1c']} />
      <path d={`M${at(x + 0.36, y + 0.72, z + 48).join(' ')}q-6 -8 0 -15q6 7 0 15z`} fill={GOLD} />
    </>
  );
};

const glowStove: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  return (
    <>
      <ellipse cx={a} cy={b + 2} rx={42} ry={21} fill="#ff9a3c" opacity={0.3} className="glow" /><Shadow p={[a, b]} r={28} />
      <path d={`M${a + 8} ${b - 42}v-26q0 -8 8 -8h6`} fill="none" stroke="#4a4356" strokeWidth={9} /><path d={`M${a - 15} ${b + 9}l-4 7M${a + 15} ${b + 9}l4 7`} stroke={INK} strokeWidth={5} strokeLinecap="round" />
      <path d={`M${a - 23} ${b - 16}q0 -30 23 -30t23 30q0 27 -23 27t-23 -27z`} fill="#4a4356" /><path d={`M${a + 7} ${b - 45}q16 5 16 29 0 24 -16 27q11 -28 0 -56z`} fill="#332c40" />
      <ellipse cx={a} cy={b - 44} rx={17} ry={6} fill="#6b6478" />
      <rect x={a - 14} y={b - 29} width={25} height={23} rx={7} fill="#ff7a22" stroke="#cbc4d2" strokeWidth={3} /><path className="glow" d={`M${a - 9} ${b - 9}q-2 -10 5 -15q0 7 4 6q3 -4 2 -7q7 8 4 16z`} fill="#ffe08a" />
      <path d={`M${a - 11} ${b + 1}h19`} stroke="#ff9a3c" strokeWidth={3} strokeDasharray="4 3" />
    </>
  );
};

const coolFins: Draw = (x, y, z) => (
  <>
    <Shadow p={at(x + 0.5, y + 0.5, z)} r={40} />
    <Box x={x + 0.12} y={y + 0.3} w={0.76} d={0.4} z={z} h={6} c={['#8fb0bd', '#63889a', '#4d7184']} />
    {[0.16, 0.29, 0.42, 0.55, 0.68, 0.81].map((u, i) => (
      <g key={u}><polygon points={points([at(x + u, y + 0.24, z + 6), at(x + u, y + 0.76, z + 6), at(x + u, y + 0.7, z + 46 - (i % 2) * 5), at(x + u, y + 0.3, z + 46 - (i % 2) * 5)])} fill={i % 2 ? '#b8dbe6' : '#d6edf4'} stroke="#7aa6b8" strokeWidth={1.8} strokeLinejoin="round" /><path d={`M${at(x + u, y + 0.5, z + 8).join(' ')}L${at(x + u, y + 0.5, z + 38).join(' ')}`} stroke="#7aa6b8" strokeWidth={1.6} /></g>
    ))}
    <path d={`M${at(x + 0.1, y + 0.72, z + 6).join(' ')}L${at(x + 0.9, y + 0.72, z + 6).join(' ')}`} stroke="#fff" strokeWidth={3} strokeLinecap="round" />
  </>
);

const steamHouse: Draw = (x, y, z) => {
  const wall = (k: number) => [at(x + 0.14, y + 0.84, z + 4 + k * 7), at(x + 0.86, y + 0.84, z + 4 + k * 7)] as Point[];
  const [a, b] = at(x + 0.36, y + 0.84, z + 13);
  const top = z + 28;
  return (
    <>
      <Shadow p={at(x + 0.5, y + 0.5, z)} r={42} />
      <Box x={x + 0.14} y={y + 0.2} w={0.72} d={0.64} z={z} h={28} c={['#b9814e', '#a9693a', '#8a5230']} />
      {[0, 1, 2, 3].map(k => <path key={k} d={`M${wall(k)[0].join(' ')}L${wall(k)[1].join(' ')}`} stroke="#7a4626" strokeWidth={2} />)}
      <polygon points={points([at(x + 0.08, y + 0.14, top), at(x + 0.92, y + 0.14, top), at(x + 0.92, y + 0.52, top + 21), at(x + 0.08, y + 0.52, top + 21)])} fill="#d8c8b8" />
      <polygon points={points([at(x + 0.08, y + 0.9, top - 2), at(x + 0.92, y + 0.9, top - 2), at(x + 0.92, y + 0.52, top + 21), at(x + 0.08, y + 0.52, top + 21)])} fill={CREAM} />
      <polygon points={points([at(x + 0.86, y + 0.2, top), at(x + 0.86, y + 0.84, top), at(x + 0.86, y + 0.52, top + 19)])} fill="#8a5230" />
      <circle cx={a} cy={b} r={6.500} fill="#ffd36b" stroke="#7a4626" strokeWidth={2.6} className="glow" /><circle cx={a} cy={b} r={6} fill="#ffcf5a" stroke="#7a4626" strokeWidth={2.6} />
      <polygon points={points([at(x + 0.56, y + 0.84, z), at(x + 0.76, y + 0.84, z), at(x + 0.76, y + 0.84, z + 21), at(x + 0.56, y + 0.84, z + 21)])} fill={RED} />
      <path d={`M${at(x + 0.32, y + 0.4, top + 15).join(' ')}v-17`} stroke="#6f6579" strokeWidth={8} />
    </>
  );
};

const iceRink: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  return (
    <>
      <ellipse cx={a} cy={b + 2} rx={47} ry={24} fill="#4f8aa0" /><ellipse cx={a} cy={b - 3} rx={47} ry={24} fill={RED} /><ellipse cx={a} cy={b - 5} rx={47} ry={24} fill={CREAM} /><ellipse cx={a} cy={b - 3} rx={42} ry={20} fill="#c5e9f3" />
      <path d={`M${a - 30} ${b - 1}q14 -12 29 -3t27 -5M${a - 20} ${b + 7}q17 -10 36 -1`} fill="none" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" />
      {[[-16, -2, RED], [13, 3, TEAL], [6, -11, '#8a4b8f']].map(([dx, dy, c], i) => (
        <g key={c as string} transform={`translate(${a + (dx as number)} ${b + (dy as number)}) scale(${i === 1 ? -1 : 1} 1)`}><path d="M-3 0l3 -9 5 8M0 -9l2 -10" fill="none" stroke={INK} strokeWidth={2.6} strokeLinecap="round" /><path d="M-3 -10l3 -11h6l-1 11z" fill={c as string} /><path d="M1 -18l-10 3M5 -18l9 -4" stroke={c as string} strokeWidth={3} strokeLinecap="round" /><circle cx={4} cy={-25} r={4.200} fill="#f0c19a" /><path d="M0 -26a4.200 4.200 0 0 1 8 -1z" fill={c as string} /></g>
      ))}
      <path d={`M${a - 44} ${b - 8}v-30M${a + 44} ${b - 8}v-30`} stroke={INK} strokeWidth={2.4} /><path d={`M${a - 44} ${b - 37}q44 20 88 0`} fill="none" stroke={INK} strokeWidth={1.6} />{[-30, -15, 0, 15, 30].map((dx, i) => <circle key={dx} cx={a + dx} cy={b - 28 + Math.round((dx * dx) / 120) * -1} r={3.200} fill={[GOLD, '#8ff5d2', '#ff9fb0'][i % 3]} className="blink" style={{ animationDelay: `${-i * 0.5}s` }} />)}
    </>
  );
};

/** Somebody with wings made of tent. */
export const Flyer = ({ paint = RED }: { paint?: string }) => (
  <g>
    <path d="M-3 0q-22 -15 -38 -4q14 2 18 8q6 -3 11 1q4 -2 9 1zM3 0q22 -15 38 -4q-14 2 -18 8q-6 -3 -11 1q-4 -2 -9 1z" fill={GOLD} stroke="#a8700f" strokeWidth={1.4} strokeLinejoin="round" />
    <path d="M-4 -4h8l-1 15h-6z" fill={paint} /><path d="M-2 11l-3 9M2 11l3 9" stroke={INK} strokeWidth={3} strokeLinecap="round" /><circle cy={-9} r={5} fill="#f0c19a" /><path d="M-5 -10a5 5 0 0 1 10 0z" fill={CREAM} />
  </g>
);
const wingTower: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  return (
    <>
      <Shadow p={[a, b]} r={34} />
      <path d={`M${a - 20} ${b + 6}L${a - 9} ${b - 66}M${a + 20} ${b + 6}L${a + 9} ${b - 66}M${a} ${b + 13}V${b - 62}`} stroke="#a9773f" strokeWidth={5} strokeLinecap="round" /><path d={`M${a - 18} ${b - 8}l18 8 18 -8M${a - 15} ${b - 28}l15 7 15 -7M${a - 12} ${b - 47}l12 6 12 -6`} fill="none" stroke="#8a5a34" strokeWidth={3} strokeLinejoin="round" />
      <ellipse cx={a} cy={b - 64} rx={22} ry={10} fill="#8a5a34" /><ellipse cx={a} cy={b - 67} rx={22} ry={10} fill="#d9ad74" /><path d={`M${a + 12} ${b - 66}l23 11 7 -3 -22 -11z`} fill="#d9ad74" stroke="#8a5a34" strokeWidth={1.6} />
      <path d={`M${a - 13} ${b - 70}v-27`} stroke={INK} strokeWidth={2.4} /><path d={`M${a - 13} ${b - 97}l21 5 -21 7z`} fill={TEAL} />
      <ellipse cx={a + 30} cy={b + 9} rx={15} ry={7} fill="#f3d9a0" /><ellipse cx={a + 30} cy={b + 7} rx={11} ry={4.500} fill="#fff3dd" />
    </>
  );
};

const mouldShop: Draw = (x, y, z) => {
  const brick = (u: number, v: number, h: number, c: [string, string, string]) => (
    <g key={`${u}${v}${h}`}><Box x={x + u} y={y + v} w={0.24} d={0.24} z={z + h} h={10} c={c} />{[[0.07, 0.07], [0.17, 0.07], [0.07, 0.17], [0.17, 0.17]].map(([p, q]) => { const [a, b] = at(x + u + p, y + v + q, z + h + 10); return <g key={`${p}${q}`}><ellipse cx={a} cy={b} rx={3} ry={1.700} fill={c[1]} /><ellipse cx={a} cy={b - 1.800} rx={3} ry={1.700} fill={c[0]} /></g>; })}</g>
  );
  const [a, b] = at(x + 0.36, y + 0.36, z + 30);
  return (
    <>
      <Shadow p={at(x + 0.5, y + 0.5, z)} r={44} />
      <Box x={x + 0.1} y={y + 0.1} w={0.56} d={0.56} z={z} h={30} c={['#fff3dd', '#f0b53c', '#cf9220']} />
      <polygon points={points([at(x + 0.2, y + 0.66, z), at(x + 0.5, y + 0.66, z), at(x + 0.5, y + 0.66, z + 20), at(x + 0.2, y + 0.66, z + 20)])} fill={INK} /><path d={`M${at(x + 0.24, y + 0.66, z + 15).join(' ')}L${at(x + 0.46, y + 0.66, z + 15).join(' ')}`} stroke="#ff8a3c" strokeWidth={4} />
      {/* Crumbs of plastics go in at the top, and bricks come out at the side. */}
      <path d={`M${a - 21} ${b - 21}h42l-14 21h-14z`} fill={TEAL} /><path d={`M${a + 6} ${b - 21}h15l-14 21h-6z`} fill="#17707f" /><ellipse cx={a} cy={b - 21} rx={21} ry={7} fill="#17707f" />
      {[[-11, -23, RED], [-2, -26, GOLD], [8, -23, '#8a4b8f'], [2, -20, '#4fa37a']].map(([dx, dy, c]) => <circle key={c as string} cx={a + (dx as number)} cy={b + (dy as number)} r={4.600} fill={c as string} />)}
      {brick(0.68, 0.42, 0, [RED, '#b93e1c', '#98300f'])}{brick(0.66, 0.68, 0, ['#4fa3c7', '#377f9f', '#2b6883'])}{brick(0.4, 0.72, 0, ['#4fa37a', '#37805c', '#2a6548'])}{brick(0.67, 0.56, 10, [GOLD, '#d98e22', '#b56f14'])}
    </>
  );
};

export const TITAN_DRAWINGS: Record<string, Draw> = { lakePump, boatHouse, refinery, fillingStation, glowStove, coolFins, steamHouse, iceRink, wingTower, mouldShop };

/** The long hose: from the shore up into the haze, held up by balloons. */
export const hose = () => (
  <>
    <path d="M-34 96h68l12 16h-92z" fill="#6f6579" /><path d="M-22 74h44v24h-44z" fill={RED} /><path d="M6 74h16v24H6z" fill="#b93e1c" /><circle cx={-8} cy={86} r={6} fill="#ffe08a" stroke={INK} strokeWidth={2} />
    <path d="M0 74C-34 40 34 12 0 -24S-30 -84 4 -116 20 -150 8 -166" fill="none" stroke={INK} strokeWidth={11} strokeLinecap="round" /><path d="M0 74C-34 40 34 12 0 -24S-30 -84 4 -116 20 -150 8 -166" fill="none" stroke="#f3a93c" strokeWidth={6} strokeDasharray="11 5" />
    {[[-9, 42, 30, '#8a4b8f'], [14, -2, -30, TEAL], [-12, -58, 32, '#3f8a3a'], [6, -118, -32, RED]].map(([x, y, dx, c]) => { const [X, Y] = [(x as number) + (dx as number), (y as number) - 20]; return <g key={y as number}><path d={`M${x} ${y}L${X} ${Y + 10}`} stroke={INK} strokeWidth={2.4} /><path d={`M${X - 17} ${Y - 6}a17 17 0 1 1 34 0q-2 11 -17 19q-15 -8 -17 -19z`} fill={c as string} /><path d={`M${X - 9} ${Y - 9}q2 -7 8 -8`} stroke="#fff" strokeWidth={3.400} fill="none" strokeLinecap="round" opacity={0.7} /></g>; })}
    {/* Somebody sits at the top end with a hand on the tap. */}
    <path d="M-20 -166h56l-7 12h-42z" fill={CREAM} /><path d="M-20 -166h56l-2 4h-52z" fill="#cbc4d2" /><path d="M20 -168v-13h9M12 -181h16" stroke={INK} strokeWidth={4} strokeLinecap="round" fill="none" /><path d="M-8 -166v-11q0 -5 6 -5t6 5v11z" fill={RED} /><circle cx={-2} cy={-187} r={5.500} fill="#f0c19a" /><path d="M-8 -188a6 6 0 0 1 12 0z" fill={TEAL} /><path d="M3 -177l10 -3" stroke={RED} strokeWidth={4} strokeLinecap="round" />
  </>
);

/** For small pictures: one dome that is frozen and one that sinks. */
export const ColdAndWarm = ({ size = 96 }: { size?: number }) => (
  <svg width={size} height={size * 0.6} viewBox="0 0 120 72" aria-hidden="true" className="coldwarm"><rect width={120} height={72} rx={12} fill="#c9a56a" /><Dome p={[32, 50]} r={19} light="#fff" main="#eaf4f7" /><path d="M14 40q6 -12 18 -12t18 12q-4 6 -8 2 -4 6 -9 1 -5 6 -9 -1 -5 4 -10 -2z" fill="#fff" /><ellipse cx={88} cy={56} rx={26} ry={10} fill="#7fb4c4" /><g transform="rotate(14 88 54)"><Dome p={[88, 54]} r={19} light="#fff" main="#fbf3ea" /></g></svg>
);
