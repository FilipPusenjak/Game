// The town that hangs in the clouds of Venus: its buildings, its balloons, the sky at every height, and the weather.
import type { ReactNode } from 'react';
import { at, type Point } from './iso';
import { Box, Shadow, type Draw } from './shapes';

const CREAM = '#fffaf4';
const RED = '#e4572e';
const ROPE = '#7a5a3c';
const INK = '#3a2230';

/** A balloon with stripes, seen from the side. Its ropes come together at 0, 0. */
const Bag = ({ r, paint, dark, light = CREAM }: { r: number; paint: string; dark: string; light?: string }) => (
  <g transform={`translate(0 ${-r * 2.05})`}>
    <path d={`M${-r * 0.72} ${r * 0.72}L-3 ${r * 2.05}M${r * 0.72} ${r * 0.72}L3 ${r * 2.05}M0 ${r * 1.1}V${r * 2.05}`} stroke={ROPE} strokeWidth={1.8} />
    <path d={`M0 ${r * 1.24}q${-r * 0.3} ${-r * 0.2} ${-r * 0.72} ${-r * 0.52}a${r} ${r} 0 1 1 ${r * 1.44} 0q${-r * 0.42} ${r * 0.32} ${-r * 0.72} ${r * 0.52}z`} fill={light} />
    <path d={`M0 ${r * 1.24}q${-r * 0.3} ${-r * 0.2} ${-r * 0.72} ${-r * 0.52}a${r} ${r} 0 0 1 ${r * 0.5} ${-r * 1.66}q${-r * 0.42} ${r * 1.1} ${r * 0.22} ${r * 2.18}z`} fill={paint} />
    <path d={`M0 ${r * 1.24}q${r * 0.3} ${-r * 0.2} ${r * 0.72} ${-r * 0.52}a${r} ${r} 0 0 0 ${-r * 0.5} ${-r * 1.66}q${r * 0.42} ${r * 1.1} ${-r * 0.22} ${r * 2.18}z`} fill={dark} />
    <path d={`M${-r * 0.7} ${-r * 0.34}a${r * 0.8} ${r * 0.8} 0 0 1 ${r * 0.42} ${-r * 0.44}`} fill="none" stroke="#fff" strokeWidth={r * 0.13} strokeLinecap="round" opacity={0.7} />
  </g>
);

const balloon: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  const n = (x * 3 + y * 5) % 3;
  const [paint, dark] = [[RED, '#bf3f1c'], ['#1f8a9c', '#17707f'], ['#f0a52c', '#cf8317']][n];
  return (
    <>
      <Shadow p={[a, b]} r={28} />
      <Box x={x + 0.3} y={y + 0.3} w={0.4} d={0.4} z={z} h={10} c={['#f4e6da', '#c98f4a', '#a8703a']} />
      <ellipse cx={a} cy={b - 12} rx={11} ry={5.5} fill="#6f5a4c" />
      <path d={`M${a} ${b - 12}V${b - 58}`} stroke={ROPE} strokeWidth={3} />
      <g className="nohit"><g className="sways" style={{ transformOrigin: `${a}px ${b - 12}px`, animationDelay: `${-n * 1.3}s` }}><g transform={`translate(${a} ${b - 50})`}><Bag r={26} paint={paint} dark={dark} /></g></g></g>
    </>
  );
};

const cloudStill: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.34, y + 0.44, z);
  const [p, q] = at(x + 0.72, y + 0.62, z);
  return (
    <>
      <Shadow p={at(x + 0.5, y + 0.5, z)} r={40} />
      <path d={`M${p - 15} ${q}v-24a15 7.5 0 0 1 30 0v24a15 7.5 0 0 1 -30 0z`} fill="#5fb3cf" /><path d={`M${p + 4} ${q + 7}q11 -1 11 -7v-24h-11z`} fill="#3f93b3" /><ellipse cx={p} cy={q - 24} rx={15} ry={7.5} fill="#bfe8f4" />
      <path d={`M${a - 19} ${b + 2}v-20a19 9 0 0 1 38 0v20a19 9 0 0 1 -38 0z`} fill="#d98a4a" /><path d={`M${a + 5} ${b + 10}q14 -2 14 -8v-20h-14z`} fill="#b56a30" />
      <path d={`M${a - 19} ${b - 18}a19 20 0 0 1 38 0a19 9 0 0 1 -38 0z`} fill="#eda868" /><path d={`M${a - 13} ${b - 24}a14 14 0 0 1 9 -9`} stroke="#fff" strokeWidth={3} strokeLinecap="round" fill="none" opacity={0.75} />
      <path d={`M${a} ${b - 36}v-12q0 -8 9 -8h14q10 0 10 10L${p} ${q - 26}`} fill="none" stroke="#b56a30" strokeWidth={6} strokeLinejoin="round" />
      <path d={`M${a - 15} ${b - 74}h30l-10 18h-10z`} fill={CREAM} /><path d={`M${a + 3} ${b - 74}h12l-10 18h-5z`} fill="#dccfc8" /><path d={`M${a - 3} ${b - 57}h6v10h-6z`} fill="#b56a30" />
      <ellipse cx={a} cy={b - 74} rx={15} ry={5} fill="#f7e2ae" />
    </>
  );
};

const cloudHotel: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.52, z);
  const floor = (i: number, r: number, h: number) => {
    const base = b - i * 21;
    return (
      <g key={i}>
        <path d={`M${a - r} ${base}v${-h}a${r} ${r / 2} 0 0 1 ${2 * r} 0v${h}a${r} ${r / 2} 0 0 1 ${-2 * r} 0z`} fill="#f2a58f" />
        <path d={`M${a + r * 0.3} ${base + r * 0.47}q${r * 0.7} ${-r * 0.1} ${r * 0.7} ${-r * 0.47}v${-h}h${-r * 0.7}z`} fill="#d97c66" />
        {[-0.78, -0.42, 0, 0.42, 0.78].map(f => <rect key={f} x={a + r * f - 3.6} y={base - h * 0.62 + r * 0.5 * (1 - f * f * 0.8) - 2} width={7.2} height={9.5} rx={3.6} fill={(i + Math.round(f * 10)) % 3 ? '#fff1b8' : '#ffd36b'} />)}
        <ellipse cx={a} cy={base - h} rx={r + 4} ry={(r + 4) / 2} fill={CREAM} /><ellipse cx={a} cy={base - h - 1} rx={r - 3} ry={(r - 3) / 2} fill="#f7d9c8" />
      </g>
    );
  };
  return (
    <>
      <Shadow p={[a, b + 2]} r={46} />
      {floor(0, 36, 18)}{floor(1, 29, 18)}{floor(2, 21, 17)}
      <path d={`M${a - 15} ${b - 62}a15 14 0 0 1 30 0a15 7 0 0 1 -30 0z`} fill="#bfe8f4" /><path d={`M${a - 10} ${b - 66}a10 9 0 0 1 7 -6`} stroke="#fff" strokeWidth={3} strokeLinecap="round" fill="none" />
      <path d={`M${a} ${b - 76}v-14`} stroke={INK} strokeWidth={2} /><path d={`M${a} ${b - 90}l14 4 -14 5z`} fill={RED} />
      <path d={`M${a - 8} ${b + 18}v-12a8 8 0 0 1 16 0v12z`} fill="#8a3d4a" />
    </>
  );
};

const Chair = ({ p: [a, b], c }: { p: Point; c: string }) => <g transform={`translate(${a} ${b})`}><path d="M-9 1l12 5 7 -4 -11 -5z" fill={c} /><path d="M-9 1l-2 -9 10 -4 0 9z" fill={CREAM} /><path d="M-9 1v4M3 6v4M10 2v4" stroke={ROPE} strokeWidth={1.8} /></g>;
const Shade = ({ p: [a, b], c, k = 1 }: { p: Point; c: string; k?: number }) => (
  <g transform={`translate(${a} ${b}) scale(${k})`}>
    <path d="M0 0v-32" stroke={ROPE} strokeWidth={2.6} /><path d="M-22 -28a22 15 0 0 1 44 0q-5.5 -4 -11 0 -5.5 -4 -11 0 -5.5 -4 -11 0 -5.5 -4 -11 0z" fill={c} />
    <path d="M-7 -29q0 -10 7 -14 7 4 7 14 -3.5 -3 -7 0 -3.5 -3 -7 0z" fill={CREAM} />
  </g>
);
const sunDeck: Draw = (x, y, z) => (
  <>
    <Box x={x + 0.08} y={y + 0.08} w={0.84} d={0.84} z={z} h={5} c={['#e9c48c', '#b98548', '#9c6b36']} />
    {[0.28, 0.48, 0.68].map(f => <path key={f} d={`M${at(x + f, y + 0.08, z + 5).join(' ')}L${at(x + f, y + 0.92, z + 5).join(' ')}`} stroke="#c99a5c" strokeWidth={1.6} />)}
    <ellipse cx={at(x + 0.64, y + 0.34, z + 5)[0]} cy={at(x + 0.64, y + 0.34, z + 5)[1]} rx={19} ry={9.5} fill={CREAM} /><ellipse cx={at(x + 0.64, y + 0.34, z + 5)[0]} cy={at(x + 0.64, y + 0.34, z + 5)[1]} rx={15} ry={7} fill="#5fc0d8" />
    <Shade p={at(x + 0.26, y + 0.3, z + 5)} c={RED} /><Chair p={at(x + 0.3, y + 0.58, z + 5)} c="#f0a52c" />
    <Chair p={at(x + 0.56, y + 0.78, z + 5)} c="#1f8a9c" /><Shade p={at(x + 0.84, y + 0.72, z + 5)} c="#f0a52c" k={0.86} />
  </>
);

const Kite = ({ x, y, k, c }: { x: number; y: number; k: number; c: string }) => <g transform={`translate(${x} ${y}) rotate(24) scale(${k})`}><path d="M0 -17L11 0 0 15 -11 0z" fill={c} /><path d="M0 -17L11 0 0 15z" fill={INK} opacity={0.16} /><path d="M0 15q-6 7 0 12t-2 11" fill="none" stroke={c} strokeWidth={2.6} strokeLinecap="round" /></g>;
const kiteMill: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  return (
    <>
      <Shadow p={[a, b]} r={32} />
      <Box x={x + 0.24} y={y + 0.24} w={0.52} d={0.52} z={z} h={14} c={['#fff3dd', '#c98f4a', '#a8703a']} />
      <path d={`M${a - 15} ${b - 14}a15 15 0 0 1 30 0z`} fill="#5b6f8c" /><circle cx={a} cy={b - 18} r={8} fill={CREAM} /><circle className="turns" cx={a} cy={b - 18} r={5} fill="none" stroke={RED} strokeWidth={3} strokeDasharray="4 3.85" />
      <g className="nohit"><g className="sways" style={{ transformOrigin: `${a}px ${b - 18}px` }}>
        <path d={`M${a} ${b - 18}q14 -44 46 -96`} fill="none" stroke={ROPE} strokeWidth={1.8} />
        <Kite x={a + 9} y={b - 46} k={0.62} c="#f0a52c" /><Kite x={a + 22} y={b - 74} k={0.8} c="#1f8a9c" /><Kite x={a + 42} y={b - 108} k={1} c={RED} />
      </g></g>
    </>
  );
};

const concertHall: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  return (
    <>
      <Shadow p={[a, b]} r={46} />
      <Box x={x + 0.08} y={y + 0.08} w={0.84} d={0.84} z={z} h={7} c={['#f7ead8', '#b9796a', '#9c5f54']} />
      {[[40, '#8a4b6f'], [31, '#b0628c'], [22, '#d98bac'], [13, '#f6c3d6']].map(([r, c]) => <path key={r} d={`M${a - (r as number)} ${b - 8}a${r} ${(r as number) * 1.25} 0 0 1 ${2 * (r as number)} 0z`} fill={c as string} />)}
      <path d={`M${a - 30} ${b - 6}q30 15 60 0v5q-30 15 -60 0z`} fill="#c98f4a" /><path d={`M${a - 30} ${b - 6}q30 15 60 0q-30 -9 -60 0z`} fill="#e9c48c" />
      <path d={`M${a - 5} ${b - 6}v-10h11l4 5v5z`} fill={INK} /><path d={`M${a - 4} ${b - 16}l10 -9 1 9z`} fill={INK} />
      {[-20, -10, 0, 10, 20].map(d => <circle key={d} cx={a + d} cy={b + 15 - Math.abs(d) * 0.28} r={3.4} fill={d % 20 ? '#1f8a9c' : RED} />)}
    </>
  );
};

/** Two arms hold out a net for the clouds, and black threads come down into the loom. */
const airLoom: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  const thread = '#33303d';
  return (
    <>
      <Shadow p={[a, b]} r={44} />
      <Box x={x + 0.1} y={y + 0.1} w={0.8} d={0.8} z={z} h={8} c={['#f7ead8', '#b98a63', '#96693f']} />
      <path d={`M${a - 27} ${b - 4}v-50M${a + 27} ${b - 4}v-50`} stroke="#8a5b3f" strokeWidth={6} strokeLinecap="round" /><path d={`M${a - 30} ${b - 54}h60M${a - 27} ${b - 10}h54`} stroke="#a8703a" strokeWidth={6} strokeLinecap="round" />
      {[-20, -14, -8, -2, 4, 10, 16, 22].map(d => <path key={d} d={`M${a + d - 1} ${b - 52}v40`} stroke={thread} strokeWidth={2} />)}
      <path d={`M${a - 23} ${b - 30}h46v19h-46z`} fill={thread} /><path d={`M${a - 23} ${b - 25}h46M${a - 23} ${b - 18}h46`} stroke="#5d5870" strokeWidth={2} strokeDasharray="4 4" />
      <path className="nohit" d={`M${a - 21} ${b - 33}h10`} stroke={RED} strokeWidth={5} strokeLinecap="round" />
      <g className="nohit"><g className="sways" style={{ transformOrigin: `${a}px ${b - 54}px` }}>
        <path d={`M${a} ${b - 54}L${a - 34} ${b - 92}M${a} ${b - 54}L${a + 34} ${b - 92}`} stroke="#8a5b3f" strokeWidth={4} strokeLinecap="round" /><path d={`M${a - 34} ${b - 92}q34 30 68 0q-34 12 -68 0z`} fill="#bfe8f4" opacity={0.75} /><path d={`M${a - 22} ${b - 84}q22 14 44 0M${a - 11} ${b - 78}v-8M${a} ${b - 75}v-10M${a + 11} ${b - 78}v-8`} stroke={CREAM} strokeWidth={1.600} fill="none" />
      </g></g>
      <path d={`M${a + 31} ${b + 4}l10 -5 10 5 -10 5z`} fill="#5d5870" /><path d={`M${a + 31} ${b + 4}v8l10 5v-8zM${a + 51} ${b + 4}v8l-10 5v-8z`} fill={thread} />
    </>
  );
};

/** A mast without a balloon: a strong post with a ring on top. */
export const Mast = ({ p: [a, b] }: { p: Point }) => (
  <g className="nohit">
    <ellipse cx={a} cy={b} rx={21} ry={10.5} fill="#b98548" /><ellipse cx={a} cy={b - 2} rx={16} ry={8} fill="#8f6230" />
    <path d={`M${a - 4.5} ${b}v-46h9v46a4.5 2.2 0 0 1 -9 0z`} fill="#d9a25c" /><path d={`M${a + 1} ${b + 2}v-48h3.5v46z`} fill="#a8703a" />
    <circle cx={a} cy={b - 53} r={7} fill="none" stroke="#6f7d92" strokeWidth={4} />
  </g>
);

export const CLOUD_DRAWINGS: Record<string, Draw> = { balloon, cloudStill, cloudHotel, sunDeck, kiteMill, concertHall, airLoom };

/** The silver whale, which swims to the left. */
export const whale = () => (
  <>
    <path d="M-92 28L-58 74M-36 40L-30 76M34 38L22 76M84 22L52 74" stroke={ROPE} strokeWidth={2} />
    <path d="M104 -6q34 -8 46 -40q12 14 2 34q20 2 26 18q-32 8 -62 4z" fill="#9fb0c4" />
    <path d="M-140 4q4 -50 78 -56 82 -4 128 22 30 16 50 20 -14 30 -60 40 -70 18 -138 6 -56 -8 -58 -32z" fill="#dfe8f0" />
    <path d="M-139 8q26 18 84 20 90 4 158 -26 -20 22 -45 30 -70 18 -138 6 -52 -8 -59 -30z" fill="#b4c4d4" />
    <path d="M-126 16q30 16 74 16M-112 24q26 10 56 10" fill="none" stroke="#8fa3b8" strokeWidth={2.4} strokeLinecap="round" />
    <path d="M-20 24q-4 30 -34 38 -2 -24 12 -40z" fill="#9fb0c4" />
    <path d="M-120 -14q18 -26 58 -30" fill="none" stroke="#fff" strokeWidth={8} strokeLinecap="round" />
    <circle cx={-92} cy={-4} r={6.5} fill={INK} /><circle cx={-94} cy={-6} r={2.2} fill="#fff" />
    <path d="M-134 6q18 14 40 10" fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round" />
    <path d="M-34 -50q-10 -22 -22 -24M-34 -50q8 -22 22 -22" fill="none" stroke="#fff" strokeWidth={4} strokeLinecap="round" />
  </>
);

/** What the sky looks like at each height: its top, its bottom, and two colours of cloud. */
export const SKIES: { top: string; low: string; cloud: string; shade: string }[] = [
  { top: '#7a4526', low: '#b8743a', cloud: '#c98a50', shade: '#a5683a' },
  { top: '#d99a3e', low: '#f0cd7e', cloud: '#f7dfa0', shade: '#e4b95f' },
  { top: '#f0c987', low: '#fdf0d2', cloud: '#fffaf0', shade: '#f3ddb0' },
  { top: '#74b1dc', low: '#fbe9c4', cloud: '#fff8e8', shade: '#f2dcae' },
  { top: '#1d2f70', low: '#8fbbe2', cloud: '#fdf3dc', shade: '#dfcfb0' },
];

const Puff = ({ x, y, k, c, d, slow }: { x: number; y: number; k: number; c: string; d: string; slow: number }) => (
  <g transform={`translate(${x.toFixed(0)} ${y.toFixed(0)}) scale(${k.toFixed(2)})`}><g className="passes" style={{ animationDelay: `${-slow}s`, animationDuration: `${26 + (slow % 5) * 6}s` }}>
    <path d="M-88 14a26 20 0 0 1 20 -30 34 30 0 0 1 58 -14 36 30 0 0 1 62 12 25 20 0 0 1 24 32q-80 16 -164 0z" fill={c} /><path d="M-88 14q40 -12 84 -4t80 4q-80 16 -164 0z" fill={d} />
  </g></g>
);

/** Clouds behind and below the town, or in front of its lower edge. High up they lie far below. */
export function CloudSea({ level, wide, deep, front }: { level: number; wide: number; deep: number; front?: boolean }) {
  const { cloud, shade } = SKIES[level] ?? SKIES[2];
  const [left, right, low] = [-deep * 53, wide * 53, (wide + deep) * 27.5];
  const list: [number, number, number][] = front
    ? level >= 3 ? [[left * 0.72, low + 34, 1.1], [right * 0.66, low + 40, 1.3]] : [[left * 0.82, low * 0.84, 1.05], [right * 0.86, low * 0.9, 1.2], [(left + right) / 2 - 40, low + 30, 1.3]]
    : level >= 3 ? [[left * 0.9, low * 0.78, 1.5], [right * 0.96, low * 0.74, 1.6], [0, low * 0.98, 1.9]] : [[left * 0.94, low * 0.26, 1.2], [right * 0.98, low * 0.2, 1.3], [left * 0.9, low * 0.66, 1.2], [right * 0.96, low * 0.62, 1.35], [(left + right) / 2, low * 0.93, 1.7]];
  return <g className="nohit" opacity={front ? 0.9 : 1}>{list.map(([x, y, k], i) => <Puff key={i} x={x} y={y} k={k} c={cloud} d={shade} slow={i * 7 + (front ? 3 : 0)} />)}</g>;
}

/** The balloon that came with the floor of the town. It hangs behind everything. */
export function TownBalloon({ wide, deep }: { wide: number; deep: number }) {
  const [x, y] = [((wide - deep) * 53) / 2, -24];
  return (
    <g className="nohit" transform={`translate(${x} ${y})`}>
      <path d={`M-104 -18L${-deep * 36} ${deep * 20 + 24}M104 -18L${wide * 36} ${wide * 20 + 24}M-46 0L-34 62M46 0L34 62`} stroke={ROPE} strokeWidth={2.4} />
      <path d="M-158 -42a158 42 0 0 1 316 0a158 36 0 0 1 -316 0z" fill={CREAM} />
      <path d="M-158 -42a158 36 0 0 0 316 0q-158 26 -316 0z" fill="#e3d3bd" />
      <path d="M-52 -81q-22 38 0 73M52 -81q22 38 0 73M-112 -71q-26 28 0 55M112 -71q26 28 0 55" fill="none" stroke={RED} strokeWidth={7} />
      <path d="M-128 -62q34 -16 78 -17" fill="none" stroke="#fff" strokeWidth={6} strokeLinecap="round" />
    </g>
  );
}

/** What hangs under the floor: a keel with tanks, which shows that nothing stands on the ground. */
export function Keel({ wide, deep }: { wide: number; deep: number }) {
  const [x, y] = at(wide / 2, deep / 2);
  return (
    <g className="nohit" transform={`translate(${x} ${y})`}>
      <path d={`M${-wide * 24} 74L-38 ${deep * 27.5 + 66}H38L${wide * 24} 74z`} fill="#8f6230" opacity={0.9} />
      <path d={`M0 74L0 ${deep * 27.5 + 66}H38L${wide * 24} 74z`} fill="#74502a" opacity={0.9} />
    </g>
  );
}

/** Weather, drawn over the town or behind it. Which picture belongs to which weather is written in worlds.json as its name. */
const WEATHERS: Record<string, { back?: (w: number, h: number) => ReactNode; over?: (w: number, h: number) => ReactNode }> = {
  greatWind: {
    over: (w, h) => <g fill="none" stroke="#fff" strokeLinecap="round">{[0.08, 0.27, 0.46, 0.66, 0.85].map((f, i) => <path key={f} className="gust" style={{ animationDelay: `${-i * 0.7}s` }} d={`M${-w * 0.46} ${h * f}q${w * 0.16} ${i % 2 ? 22 : -22} ${w * 0.34} 0t${w * 0.26} -6q26 -8 18 -24t-24 -6`} strokeWidth={i % 2 ? 5 : 8} opacity={0.75} />)}</g>,
  },
  acidFog: {
    over: (w, h) => <><defs><radialGradient id="sour"><stop offset="0.3" stopColor="#c5c94a" stopOpacity={0.62} /><stop offset="1" stopColor="#c5c94a" stopOpacity={0} /></radialGradient></defs><ellipse cy={h / 2} rx={w * 0.6} ry={h * 0.66} fill="url(#sour)" /><g className="dust" fill="none" stroke="#e8ea9a" strokeLinecap="round">{[0.3, 0.52, 0.76].map((f, i) => <path key={f} d={`M${-w * 0.38} ${h * f}q${w * 0.13} ${i % 2 ? 20 : -20} ${w * 0.26} 0t${w * 0.26} 0 ${w * 0.2} 0`} strokeWidth={10 - i} opacity={0.7} />)}</g></>,
  },
  warmAir: {
    over: (w, h) => <g fill="none" stroke="#ff9d5c" strokeLinecap="round" opacity={0.6}>{[-0.36, -0.2, 0.02, 0.22, 0.38].map((f, i) => <path key={f} className="note-up" style={{ animationDelay: `${-i * 0.7}s` }} d={`M${w * f} ${h * 0.82}q-16 -26 0 -52t0 -52 0 -52`} strokeWidth={6} />)}</g>,
  },
  goldenLight: {
    back: w => <><circle cx={w * 0.34} cy={-6} r={120} fill="#ffdf80" opacity={0.45} /><circle cx={w * 0.34} cy={-6} r={62} fill="#ffd05a" /></>,
    over: (w, h) => <><defs><radialGradient id="golden"><stop offset="0.4" stopColor="#ffb52e" stopOpacity={0.22} /><stop offset="1" stopColor="#ffb52e" stopOpacity={0} /></radialGradient></defs><ellipse cy={h / 2} rx={w * 0.7} ry={h * 0.86} fill="url(#golden)" /></>,
  },
  ringBows: {
    back: (w, h) => <g fill="none" strokeWidth={9} opacity={0.72}>{[['#e4572e', 176], ['#f0a52c', 167], ['#f7d84a', 158], ['#7cc06a', 149], ['#4fa9d8', 140], ['#8a6fc0', 131]].map(([c, r]) => <circle key={c} cx={-w * 0.24} cy={h * 0.2} r={r as number} stroke={c as string} />)}{[['#e4572e', 84], ['#f7d84a', 76], ['#4fa9d8', 68]].map(([c, r]) => <circle key={c} cx={w * 0.38} cy={h * 0.1} r={r as number} stroke={c as string} strokeWidth={8} />)}</g>,
  },
};
export function SkyWeather({ id, middle, width, height, behind }: { id: string; middle: number; width: number; height: number; behind?: boolean }) {
  const picture = WEATHERS[id]?.[behind ? 'back' : 'over']?.(width, height);
  return picture ? <g className="nohit" transform={`translate(${middle} 0)`}>{picture}</g> : null;
}

/** One small square that shows a height: its sky, and where the town hangs in it. */
export const HeightPicture = ({ level, here }: { level: number; here: boolean }) => {
  const sky = SKIES[level] ?? SKIES[2];
  return (
    <svg className="heightpic" width={54} height={40} viewBox="0 0 54 40" aria-hidden="true">
      <defs><linearGradient id={`height-${level}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={sky.top} /><stop offset="1" stopColor={sky.low} /></linearGradient></defs>
      <rect width={54} height={40} rx={9} fill={`url(#height-${level})`} />
      {level === 4 && [[9, 8], [19, 14], [44, 9], [34, 5]].map(([x, y]) => <circle key={x} cx={x} cy={y} r={1.1} fill="#fff" />)}
      <path d={level >= 3 ? 'M-4 36q8 -6 16 -2t16 -2 14 2 16 -2v12H-4z' : 'M-4 32q6 -10 14 -5t14 -4 14 3 18 -2v20H-4z'} fill={sky.cloud} opacity={0.9} />
      {here && <g transform="translate(27 29) scale(0.26)"><Bag r={28} paint={RED} dark="#bf3f1c" /><path d="M-26 0h52l-9 16h-34z" fill="#8f6230" /></g>}
    </svg>
  );
};
