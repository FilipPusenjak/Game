// The big projects, drawn around the map. While one is being built it grows, and its plan shines through.
import { hose } from './ShoreTown';
import type { ReactNode } from 'react';
import { data } from '../data';
import { bodyOf, finished, isFinished, monthsBuilt, projectsOn, type GameState, type World } from '../../sim';
import { whale } from './CloudTown';
import { at, points, type Point } from './iso';
import { floating } from './Liner';
import { harbour } from './PortBuildings';
import { flower } from './RailTown';
import { Box } from './shapes';
import { Train } from './Wares';

interface Art {
  /** left, top, width and height of the part that is seen growing, measured from its own middle */
  box: [number, number, number, number];
  /** what a small picture on a card shows, if that is less */
  small?: [number, number, number, number];
  /** it grows from left to right and not from the ground up */
  across?: boolean;
  /** drawn before the ground, so the town stands in front of it */
  behind?: boolean;
  /** how large it is on the map */
  size?: number;
  /** where on the map its middle is */
  spot: (wide: number, deep: number) => Point;
  draw: () => ReactNode;
  /** only when it is finished */
  extra?: (wide: number, deep: number) => ReactNode;
}

const CREAM = '#fffaf4';
const RED = '#e4572e';
const INK = '#3a2230';

const express = () => (
  <>
    <path className="glow" d="M-118 0l-60 -13q18 13 0 26z" fill="#b9a4ff" opacity={0.8} />
    <path d="M-96 -13l-24 -9v44l24 -9z" fill="#6f6579" /><path d="M-96 4l-24 9v9l24 -9z" fill="#574e63" />
    <path d="M-96 -4H92v8H-96z" fill="#b9b0c2" /><path d="M-96 1H92v3H-96z" fill="#8f8699" />
    {[-62, -24].map(x => (
      <g key={x}>
        <rect x={x - 17} y={-24} width={34} height={48} rx={15} fill={CREAM} />
        <path d={`M${x + 4} -24h-2q15 0 15 15v18q0 15 -15 15h2q13 0 13 -15v-18q0 -15 -13 -15z`} fill="#dccfc8" />
        <rect x={x - 17} y={-4} width={34} height={8} fill={RED} />
      </g>
    ))}
    {[-1, 1].map(k => (
      <g key={k} transform={`translate(-4 0) scale(1 ${k})`}>
        <path d="M-3 24h6v10h-6z" fill="#8f8699" /><path d="M-32 34h64l-6 22h-64z" fill="#2f63b5" /><path d="M-35 45h64M-14 34l-6 22M10 34l-6 22" stroke="#bcd7f5" strokeWidth={1.6} fill="none" />
      </g>
    ))}
    <ellipse cx={34} cy={0} rx={19} ry={50} fill="none" stroke="#5b6f9a" strokeWidth={15} />
    <ellipse cx={34} cy={0} rx={19} ry={50} fill="none" stroke={CREAM} strokeWidth={10} />
    <ellipse cx={34} cy={0} rx={19} ry={50} fill="none" stroke="#ffb52e" strokeWidth={3.4} strokeDasharray="5 10" />
    <path d="M34 -46v92" stroke="#b9b0c2" strokeWidth={4} />
    <path d="M66 -21h24q34 4 40 21q-6 17 -40 21h-24z" fill={CREAM} /><path d="M66 6h62q-8 12 -38 15h-24z" fill="#dccfc8" />
    <path d="M100 -13q18 4 23 11h-23z" fill="#4fb0d0" /><path d="M66 -21h8v42h-8z" fill="#1f8a9c" />
    {[80, 90].map(x => <circle key={x} cx={x} cy={-7} r={3.2} fill="#ffcf6b" />)}
  </>
);

const lift = () => (
  <>
    <Box x={-0.42} y={-0.42} w={0.84} d={0.84} z={-34} h={34} c={['#d9d6de', '#928d9b', '#7d7886']} />
    <path d="M-7 -4L-3 -118H3L7 -4z" fill="#8f8699" /><path d="M0 -118H3L7 -4H0z" fill="#746b80" />
    <path d="M-24 6L-3 -86M24 6L3 -86M-16 -26H16M-10 -50H10" stroke={RED} strokeWidth={4.4} strokeLinecap="round" />
    <path d="M0 -112V-1400" stroke="#f4eefb" strokeWidth={3.4} /><path d="M1.2 -112V-1400" stroke="#b7a9d0" strokeWidth={1.2} />
    <circle cx={0} cy={-120} r={5.5} fill="#ffb52e" />
    <g className="ride"><g transform="translate(0 -170)">
      <rect x={-15} y={-20} width={30} height={40} rx={11} fill={CREAM} /><path d="M4 -20q11 0 11 11v18q0 11 -11 11z" fill="#dccfc8" />
      <rect x={-10} y={-11} width={20} height={11} rx={4} fill="#4fb0d0" /><rect x={-15} y={5} width={30} height={5} fill={RED} />
    </g></g>
  </>
);

const petals = Array.from({ length: 12 }, (_, i) => i * 30);
const sun = () => (
  <>
    <circle r={68} fill="none" stroke="#8f6a2a" strokeWidth={4} />
    {petals.map(a => (
      <g key={a} transform={`rotate(${a})`}>
        <path d="M0 -20L15 -62Q0 -70 -15 -62z" fill={a % 60 ? '#ffd36b' : '#ffe39b'} stroke="#e0992b" strokeWidth={1.6} strokeLinejoin="round" />
      </g>
    ))}
    <circle r={21} fill="#fff3cf" stroke="#e0992b" strokeWidth={3} /><path d="M-11 -5a13 13 0 0 1 9 -9" stroke="#fff" strokeWidth={4} strokeLinecap="round" fill="none" />
    {[[-1, 0], [1, 0]].map(([x]) => <path key={x} d={`M${x * 68} -5h${x * 13}v10h${x * -13}z`} fill="#6f6579" />)}
  </>
);

/** An arch across the valley, at a place along it. */
const arch = (x: number, y1: number, y2: number, z: number, high: number) => {
  const [a, b] = [at(x, y1, z), at(x, y2, z)];
  return { a, b, up: `C${a[0]} ${a[1] - high} ${b[0]} ${b[1] - high} ${b[0]} ${b[1]}`, back: `C${b[0]} ${b[1] - high} ${a[0]} ${a[1] - high} ${a[0]} ${a[1]}` };
};
const TREES: [number, number, number][] = [[0.4, 0.4, 1], [1.05, 0.3, 0.8], [1.7, 0.42, 1.15], [2.5, 0.3, 0.9], [3.2, 0.42, 1.1], [0.8, 1.2, 0.8], [1.9, 1.25, 1], [2.9, 1.2, 0.85], [3.6, 1.15, 0.7]];
const valley = () => {
  const [L, D] = [4, 1.6];
  const stops = [0, 0.8, 1.6, 2.4, 3.2, 4].map(x => arch(x - L / 2, -D / 2, D / 2, 0, 74));
  const p = (x: number, y: number) => at(x - L / 2, y - D / 2);
  const river = [p(0, 0.86), p(1, 0.66), p(2, 0.98), p(3, 0.7), p(4, 0.88)];
  return (
    <>
      <Box x={-L / 2 - 0.16} y={-D / 2 - 0.16} w={L + 0.32} d={D + 0.32} z={-26} h={26} c={['#c9633b', '#a8472a', '#8f3820']} />
      <polygon points={points([p(0, 0), p(L, 0), p(L, D), p(0, D)])} fill="#8ecf6c" />
      <path d={`M${river[0]}Q${p(0.5, 0.6)} ${river[1]}T${river[2]}T${river[3]}T${river[4]}`} fill="none" stroke="#5cc0e0" strokeWidth={13} />
      <path d={`M${river[0]}Q${p(0.5, 0.6)} ${river[1]}T${river[2]}T${river[3]}T${river[4]}`} fill="none" stroke="#d5f1fa" strokeWidth={2.4} strokeDasharray="16 12" />
      {TREES.map(([x, y, k]) => {
        const [a, b] = p(x, y);
        return <g key={`${x}${y}`} transform={`translate(${a} ${b}) scale(${k})`}><path d="M-2 0v-13h4v13z" fill="#7a4a2c" /><circle cy={-21} r={12} fill={k > 0.95 ? '#4f9d46' : '#3f8a4e'} /><circle cx={-4} cy={-25} r={4} fill="#fff" opacity={0.28} /></g>;
      })}
      {stops.slice(1).map((s, i) => <path key={i} d={`M${stops[i].a}${stops[i].up}L${s.b}${s.back}z`} fill="#eafaff" opacity={0.17} />)}
      {stops.map((s, i) => <path key={i} d={`M${s.a}${s.up}`} fill="none" stroke="#fff" strokeWidth={3.4} opacity={0.88} />)}
      {[0.27, 0.5, 0.73].map(t => {
        const top = ({ a, b }: { a: Point; b: Point }): Point => [a[0] + (b[0] - a[0]) * (3 * t * t - 2 * t * t * t), a[1] + (b[1] - a[1]) * (3 * t * t - 2 * t * t * t) - 3 * t * (1 - t) * 74];
        return <path key={t} d={`M${top(stops[0])}L${top(stops[stops.length - 1])}`} stroke="#fff" strokeWidth={2.4} opacity={0.7} />;
      })}
    </>
  );
};

const printer = () => {
  const beam: [string, string, string] = ['#ffd36b', '#e8a32c', '#c98420'];
  const [a, b] = at(0.05, 0);
  return (
    <>
      <Box x={-1.7} y={-0.86} w={3.4} d={1.72} z={-22} h={22} c={['#c9633b', '#a8472a', '#8f3820']} />
      {[-0.72, 0.62].map(y => <Box key={y} x={-1.55} y={y} w={3.1} d={0.1} z={0} h={5} c={['#b9b0c2', '#8f8699', '#746b80']} />)}
      <ellipse cx={a} cy={b + 3} rx={41} ry={20} fill="#3a1410" opacity={0.2} />
      <path d={`M${a - 36} ${b}v-13a36 30 0 0 1 72 0v13a36 17 0 0 1 -72 0z`} fill="#e9a27c" />
      {[0, 8, 16, 24].map(y => <path key={y} d={`M${a - 36 + y * 0.35} ${b - y}a${36 - y * 0.35} ${17 - y * 0.2} 0 0 0 ${72 - y * 0.7} 0`} fill="none" stroke="#c97a52" strokeWidth={2.4} />)}
      <path d={`M${a - 11} ${b + 15}v-19a11 11 0 0 1 22 0v19z`} fill={INK} opacity={0.75} />
      <g className="slide">
        <Box x={-0.1} y={-0.76} w={0.2} d={0.18} z={5} h={118} c={beam} />
        <path d={`M${at(0.05, 0, 118)}V${at(0.05, 0, 66)[1]}`} stroke="#6f6579" strokeWidth={7} />
        <path d={`M${at(0.05, 0, 72).map((v, i) => (i ? v : v - 11))}h22l-7 18h-8z`} fill={RED} />
        <Box x={-0.1} y={0.58} w={0.2} d={0.18} z={5} h={118} c={beam} />
        <Box x={-0.16} y={-0.84} w={0.32} d={1.68} z={118} h={20} c={beam} />
        <path d={`M${at(0.16, -0.7, 128)}L${at(0.16, 0.7, 128)}`} stroke={INK} strokeWidth={5} strokeDasharray="10 9" opacity={0.6} />
      </g>
    </>
  );
};

/** A roof of glass over a whole map: highest in the middle, and down to the ground at the edges. */
function glass(wide: number, deep: number) {
  const n = 8;
  const high = 205;
  const p = (i: number, k: number) => {
    const [u, v] = [(2 * i) / n - 1, (2 * k) / n - 1];
    return at((wide * i) / n, (deep * k) / n, high * (1 - u * u * u * u) * (1 - v * v * v * v));
  };
  const cells = Array.from({ length: n * n }, (_, i) => [i % n, Math.floor(i / n)]);
  return (
    <>
      {cells.map(([i, k]) => <polygon key={`${i}.${k}`} points={points([p(i, k), p(i + 1, k), p(i + 1, k + 1), p(i, k + 1)])} fill="#e8f8ff" fillOpacity={(i + k) % 5 === 0 ? 0.13 : 0.06} stroke="#fff" strokeOpacity={0.5} strokeWidth={1.7} strokeLinejoin="round" />)}
      <path d={`M${p(1, 6)}L${p(1, 4)}L${p(2, 2)}`} fill="none" stroke="#fff" strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" opacity={0.55} />
    </>
  );
}
const homeMap = data.worlds[0].map;

/** A very long rail up a slope. It throws metal at Earth, politely. */
const cannon = () => {
  const on = (f: number): Point => [-140 + 300 * f, 62 - 150 * f * f * 0.72 - 18 * f];
  const rail = Array.from({ length: 13 }, (_, i) => on(i / 12));
  return (
    <>
      <path d="M-150 74L150 74 168 -40 120 -28 60 10 -30 48z" fill="#c9714a" /><path d="M150 74L168 -40 120 -28 92 74z" fill="#ad5a38" />
      {[1, 3, 5, 7, 9, 11].map(i => <path key={i} d={`M${rail[i][0]} ${rail[i][1]}v${16 + i}`} stroke="#6f6579" strokeWidth={5} />)}
      <polyline points={points(rail)} fill="none" stroke="#5b5470" strokeWidth={17} strokeLinecap="round" strokeLinejoin="round" />
      <polyline points={points(rail.map(([a, b]) => [a, b - 5]))} fill="none" stroke={CREAM} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
      {rail.filter((_, i) => i % 2 === 0).map(([a, b]) => <circle key={a} cx={a} cy={b - 2} r={11} fill="none" stroke="#ffb52e" strokeWidth={4.5} />)}
      <g transform={`translate(${on(0.3)[0]} ${on(0.3)[1] - 7}) rotate(-12)`}><rect x={-19} y={-10} width={38} height={19} rx={8} fill={RED} /><rect x={-5} y={-10} width={9} height={19} fill={CREAM} /></g>
      <path d="M-152 76v-34h34v34z" fill={CREAM} /><path d="M-118 76v-34l12 -7v34z" fill="#cbc4d2" /><path d="M-152 42l12 -7h34l-12 7z" fill={RED} /><rect x={-144} y={52} width={10} height={10} rx={2} fill="#3f8fc0" stroke={INK} strokeWidth={1.5} />
    </>
  );
};

/** A great hall of glass where every road and every ship line ends. The clock is always right. */
const grandHall = () => (
  <>
    <path d="M-160 62L-96 40H130L160 54V70L102 100H-120L-160 76z" fill="#a84e2c" /><path d="M-160 62L-96 40H130L160 54 102 84H-120z" fill="#dd7a48" />
    {[-96, 96].map(x => <g key={x}><path d={`M${x - 34} 66V6a34 34 0 0 1 68 0v60z`} fill="#8a4b8f" /><path d={`M${x - 25} 66V8a25 25 0 0 1 50 0v58z`} fill="#c9ecf5" /><path d={`M${x} -17v83M${x - 25} 8h50M${x - 25} 34h50`} stroke="#8a4b8f" strokeWidth={3.4} /></g>)}
    <path d="M-66 66V-16a66 66 0 0 1 132 0V66z" fill={CREAM} /><path d="M30 -75a66 66 0 0 1 36 59V66H30z" fill="#dccfc8" />
    <path d="M-50 66V-14a50 50 0 0 1 100 0V66z" fill="#bfe6f2" /><path d="M-50 -14a50 50 0 0 1 100 0z" fill="#e6f7fb" />
    <path d="M0 -64v130M-50 -14h100M-50 22h100M-35 -50l70 72M35 -50l-70 72" stroke="#8a4b8f" strokeWidth={3.6} fill="none" opacity={0.85} />
    <circle cx={0} cy={-22} r={20} fill={CREAM} stroke="#8a4b8f" strokeWidth={6} /><path d="M0 -22v-12M0 -22l8 5" stroke={INK} strokeWidth={3.6} strokeLinecap="round" />
    <path d="M-20 66V46a20 20 0 0 1 40 0v20z" fill={INK} opacity={0.8} />
    {[-118, 0, 118].map(x => <g key={x}><path d={`M${x} ${x === 0 ? -82 : -28}v-26`} stroke="#6f6579" strokeWidth={3.4} /><path d={`M${x + 1} ${x === 0 ? -107 : -53}q11 -5 22 0v13q-11 -4 -22 0z`} fill={RED} /></g>)}
    <path d="M-148 70H152" stroke="#4a3a48" strokeWidth={9} strokeLinecap="round" /><path d="M-144 70H148" stroke="#cbc4d2" strokeWidth={6} strokeDasharray="2.5 7" />
    <g transform="translate(-22 70) scale(0.95)"><Train fast /></g>
  </>
);

/** Lamps on the floor of the sea, around every warm spring. */
const LAMPS = ['#9ff5d6', '#ffd98a', '#c9b4ff', '#8fd8ff', '#ff9fb0'];
const lampPost = (x: number, y: number, h: number, c: string, n: number) => <g key={`${x}.${y}`}><path d={`M${x} ${y}v${-h}`} stroke="#8d97a3" strokeWidth={2.4} strokeLinecap="round" /><circle className="alive" cx={x} cy={y - h} r={11} fill={c} opacity={0.3} style={{ animationDelay: `${-n * 0.6}s` }} /><circle cx={x} cy={y - h} r={4.6} fill={c} /></g>;
export const LampGarden = ({ spots }: { spots: [number, number][] }) => <g className="nohit">{spots.flatMap(([x, y], k) => [-74, -52, -36, 36, 54, 76].map((dx, i) => lampPost(x + dx, y - 2 - (i % 2) * 3, 16 + ((i * 7 + k * 5) % 14), LAMPS[(i + k) % LAMPS.length], i + k * 3)))}</g>;
const garden = () => (
  <>
    <path d="M-120 -76h240v142q-118 26 -240 0z" fill="#0a1c30" /><path d="M-120 40q60 -18 120 -6t120 -4v36q-118 26 -240 0z" fill="#241f33" />
    <path d="M-20 42l10 -62 10 2 7 -16 9 14 9 -2 9 62z" fill="#3a2838" /><ellipse cx={2} cy={-24} rx={12} ry={4.5} fill="#ffb04a" /><path d="M-4 -30q-10 -14 2 -26t0 -18M9 -32q10 -12 0 -24t4 -18" stroke="#8a6a72" strokeWidth={6} fill="none" strokeLinecap="round" opacity={0.6} />
    {[[-104, 50, 44], [-84, 54, 66], [-62, 48, 40], [-42, 54, 54], [48, 50, 46], [68, 54, 70], [90, 48, 42], [108, 54, 56]].map(([x, y, h], i) => lampPost(x, y, h, LAMPS[i % 5], i))}
    {[[-70, -30], [-96, -50], [58, -46], [92, -28], [34, -56], [-34, -58]].map(([x, y], i) => <circle key={x} className="alive" cx={x} cy={y} r={3.4} fill={i % 2 ? '#9ff5d6' : '#c9b4ff'} style={{ animationDelay: `${-i * 0.8}s` }} />)}
  </>
);

const ART: Record<string, Art> = {
  // The town in the ice draws its own lamps, in the sea below it.
  lampGarden: { box: [-120, -76, 240, 154], spot: () => [0, 0], draw: garden },
  floatingHotel: { box: [-122, -104, 244, 170], behind: true, size: 0.72, spot: (wide, deep) => [(wide - deep) * 26 - 40, -76], draw: floating },
  grandStation: { box: [-162, -112, 324, 214], across: true, behind: true, size: 0.66, spot: (_, deep) => [-deep * 53 + 109, -19], draw: grandHall },
  marsCannon: { box: [-174, -84, 330, 164], across: true, behind: true, size: 0.72, spot: (_, deep) => [-deep * 53 + 126, 104], draw: () => <g transform="scale(-1 1)">{cannon()}</g> },
  marsExpress: { box: [-134, -62, 268, 124], across: true, behind: true, size: 0.82, spot: (_, deep) => [-deep * 53 + 156, -50], draw: express },
  longHose: { box: [-66, -198, 132, 312], small: [-96, -200, 192, 314], behind: true, size: 0.78, spot: wide => [wide * 53 - 60, 40], draw: hose },
  moonLift: { box: [-54, -196, 108, 252], small: [-86, -196, 172, 246], behind: true, spot: wide => [wide * 53 - 62, 60], draw: lift },
  secondSun: {
    box: [-84, -72, 168, 144], behind: true, spot: wide => [wide * 53 - 74, -14], draw: sun,
    extra: (wide, deep) => <path d={`M${wide * 53 - 130} 26L${-deep * 53} ${deep * 27.5}L${(wide - deep) * 53} ${(wide + deep) * 27.5}L${wide * 53 - 20} 26z`} fill="#ffe9a8" opacity={0.17} />,
  },
  greenValley: { box: [-176, -104, 352, 220], across: true, spot: () => [-196, 432], draw: valley },
  giantPrinter: { box: [-150, -152, 300, 252], spot: () => [330, 452], draw: printer },
  silverWhale: { box: [-146, -80, 328, 160], across: true, behind: true, size: 0.9, spot: (wide, deep) => [(wide - deep) * 26 - 20, -64], draw: whale },
  sunflower: { box: [-84, -84, 168, 236], small: [-92, -88, 184, 190], behind: true, size: 0.9, spot: (_, deep) => [-deep * 53 + 62, 38], draw: flower },
  greatHarbour: { box: [-130, -96, 260, 172], across: true, behind: true, size: 0.86, spot: wide => [wide * 53 - 96, -8], draw: harbour },
  glassCity: { box: [-homeMap.deep * 53 - 8, -60, (homeMap.wide + homeMap.deep) * 53 + 16, 510], across: true, spot: () => [0, 0], draw: () => glass(homeMap.wide, homeMap.deep) },
};

/** The whale carries the town instead of its first balloon. */
export const whaleDone = (s: GameState) => finished(data, s).some(p => p.id === 'silverWhale');

/** Everything large that is seen from this town. "behind" is what the town stands in front of. */
export function GreatWorks({ game: s, world, behind }: { game: GameState; world: World; behind: boolean }) {
  const { wide, deep } = world.map;
  return (
    <g className="nohit">
      {projectsOn(data, s, bodyOf(world)).filter(p => (!world.of || p.everyTown) && ART[p.id] && !!ART[p.id].behind === behind && monthsBuilt(s, p.id) > 0).map(p => {
        const art = ART[p.id];
        const [x, y, w, h] = art.box;
        const [a, b] = art.spot(wide, deep);
        if (isFinished(s, p)) return <g key={p.id} className="great"><g transform={`translate(${a} ${b}) scale(${art.size ?? 1})`}><g className={`is-${p.id}`}>{art.draw()}</g></g>{art.extra?.(wide, deep)}</g>;
        const share = monthsBuilt(s, p.id) / p.months;
        const [px, py] = art.across ? [x + w * share, y + h / 2] : [x + w / 2, y + h * (1 - share)];
        return (
          <g key={p.id} transform={`translate(${a} ${b}) scale(${art.size ?? 1})`} className="growing">
            <defs>
              <clipPath id={`done-${p.id}`}>{art.across ? <rect x={x} y={y} width={w * share} height={h} /> : <rect x={x} y={y + h * (1 - share)} width={w} height={h * share} />}</clipPath>
              <clipPath id={`plan-${p.id}`}><rect x={x} y={y} width={w} height={h} /></clipPath>
            </defs>
            <g clipPath={`url(#plan-${p.id})`} opacity={0.2}>{art.draw()}</g>
            <g clipPath={`url(#done-${p.id})`}>{art.draw()}</g>
            <g transform={`translate(${px} ${py})`}><rect x={-23} y={-12} width={46} height={24} rx={12} fill={INK} /><text y={5} textAnchor="middle" fontSize={14.5} fontWeight={800} fill="#ffcf7a">{Math.floor(share * 100)}%</text></g>
          </g>
        );
      })}
    </g>
  );
}

/** A small picture of a big project, for cards. */
export function ProjectPicture({ id, width }: { id: string; width: number }) {
  const art = ART[id];
  if (!art) return null;
  const [x, y, w, h] = art.small ?? art.box;
  return <svg className="greatpic" width={width} height={(width * h) / w} viewBox={`${x} ${y} ${w} ${h}`} aria-hidden="true">{id === 'glassCity' && <polygon points={points([at(0, 0), at(homeMap.wide, 0), at(homeMap.wide, homeMap.deep), at(0, homeMap.deep)])} fill="#dd7a48" />}{art.draw()}</svg>;
}
