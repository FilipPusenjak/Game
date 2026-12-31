// The buildings that have to be invented first. Drawn the same way as the others in Building.tsx.
import { at, points, type Point } from './iso';
import { Box, Shadow, type Draw } from './shapes';

/** A flat plate that covers most of the square. */
const Plate = ({ x, y, z, fill, edge = 0.08 }: { x: number; y: number; z: number; fill: string; edge?: number }) => (
  <polygon points={points([at(x + edge, y + edge, z), at(x + 1 - edge, y + edge, z), at(x + 1 - edge, y + 1 - edge, z), at(x + edge, y + 1 - edge, z)])} fill={fill} />
);
/** A window or a door on the left wall, which looks to the lower left. */
const onLeft = (x: number, y: number, z: number, from: number, to: number, low: number, high: number): Point[] => [at(x + from, y, z + low), at(x + to, y, z + low), at(x + to, y, z + high), at(x + from, y, z + high)];
const onRight = (x: number, y: number, z: number, from: number, to: number, low: number, high: number): Point[] => [at(x, y + from, z + low), at(x, y + to, z + low), at(x, y + to, z + high), at(x, y + from, z + high)];

const Tree = ({ a, b, k = 1, fill = '#4f9d46' }: { a: number; b: number; k?: number; fill?: string }) => (
  <g transform={`translate(${a} ${b}) scale(${k})`}>
    <path d="M-2 0v-13h4v13z" fill="#7a4a2c" />
    <circle cx={0} cy={-20} r={11} fill={fill} /><circle cx={-4} cy={-24} r={4} fill="#fff" opacity={0.25} />
  </g>
);

const powerBank: Draw = (x, y, z) => {
  const cell = (q: number, w: number) => {
    const [a, b] = at(x + q, y + w, z + 5);
    return (
      <g key={`${q}${w}`}>
        <path d={`M${a - 10} ${b}v-25a10 5 0 0 1 20 0v25a10 5 0 0 1 -20 0z`} fill="#3f8a6a" />
        <path d={`M${a + 2} ${b + 5}q8 -1 8 -5v-25a10 5 0 0 0 -8 -4z`} fill="#2f6f54" />
        <ellipse cx={a} cy={b - 25} rx={10} ry={5} fill="#7fd6b0" /><rect x={a - 3.5} y={b - 31} width={7} height={5} rx={1.5} fill="#e9f6ef" />
      </g>
    );
  };
  const [p, q] = at(x + 0.5, y + 0.9, z + 4);
  return (
    <>
      <Shadow p={at(x + 0.5, y + 0.5, z)} r={42} />
      <Box x={x + 0.1} y={y + 0.1} w={0.8} d={0.8} z={z} h={5} c={['#e9e2da', '#b9aa9e', '#a4948a']} />
      {[[0.3, 0.3], [0.7, 0.3], [0.3, 0.7], [0.7, 0.7]].map(([a, b]) => cell(a, b))}
      <path className="glow" d={`M${p + 1} ${q - 20}l-7 11h6l-4 10 11 -13h-7l5 -8z`} fill="#ffd36b" />
      <path d={`M${p + 1} ${q - 20}l-7 11h6l-4 10 11 -13h-7l5 -8z`} fill="#ffd36b" stroke="#a87018" strokeWidth={1} />
    </>
  );
};

const heatWell: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.4, y + 0.56, z);
  return (
    <>
      <Shadow p={at(x + 0.5, y + 0.5, z)} r={40} />
      <Box x={x + 0.56} y={y + 0.16} w={0.3} d={0.42} z={z} h={24} c={['#fbe3d2', '#dd8f64', '#c67a50']} />
      <ellipse cx={a} cy={b + 1} rx={27} ry={13} fill="#8a4a34" />
      <ellipse cx={a} cy={b - 3} rx={24} ry={11} fill="#d9825a" />
      <ellipse className="glow" cx={a} cy={b - 3} rx={16} ry={7} fill="#ffb52e" />
      <ellipse cx={a} cy={b - 3} rx={14} ry={6} fill="#ffcf6b" />
      <path d={`M${a - 17} ${b - 1}l12 -58h10l12 58M${a - 12} ${b - 24}h24M${a - 8} ${b - 43}h16`} fill="none" stroke="#6f6579" strokeWidth={3.6} strokeLinejoin="round" />
      <path d={`M${a + 5} ${b - 34}q22 -10 30 4v14`} fill="none" stroke="#e4572e" strokeWidth={6} strokeLinecap="round" />
      <circle cx={a} cy={b - 61} r={5} fill="#e4572e" />
    </>
  );
};

const fusionPlant: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.5, z + 12);
  return (
    <>
      <Shadow p={at(x + 0.5, y + 0.5, z)} r={46} />
      <Box x={x + 0.08} y={y + 0.08} w={0.84} d={0.84} z={z} h={12} c={['#e9edf4', '#a9b3c6', '#929db3']} />
      <path d={`M${a - 37} ${b - 9}a37 20 0 0 1 74 0v9a37 18 0 0 1 -74 0z`} fill="#5f6f96" />
      <ellipse cx={a} cy={b - 11} rx={37} ry={18} fill="#8fa0c8" />
      <ellipse cx={a} cy={b - 13} rx={24} ry={11} fill="#38426a" />
      <circle className="glow" cx={a} cy={b - 24} r={25} fill="#ffb8f0" />
      <circle cx={a} cy={b - 24} r={16} fill="#ff9be6" /><circle cx={a - 4} cy={b - 29} r={7} fill="#fff" opacity={0.85} />
      {[-1, 1].map(k => <path key={k} d={`M${a + k * 31} ${b - 8}q${k * 6} -34 ${k * -14} -44`} fill="none" stroke="#fffaf4" strokeWidth={6} strokeLinecap="round" />)}
      {[-1, 1].map(k => <path key={k} d={`M${a + k * 31} ${b - 8}q${k * 6} -34 ${k * -14} -44`} fill="none" stroke="#e4572e" strokeWidth={6} strokeDasharray="5 14" strokeLinecap="round" />)}
    </>
  );
};

const fishPond: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  const fish = (dx: number, dy: number, fill: string, k: number) => <path key={dx} d={`M${a + dx} ${b + dy}q${7 * k} -5 ${14 * k} 0q${-7 * k} 5 ${-14 * k} 0l${-5 * k} -4v8z`} fill={fill} />;
  return (
    <>
      <Shadow p={[a, b]} r={44} />
      <Box x={x + 0.08} y={y + 0.08} w={0.84} d={0.84} z={z} h={7} c={['#f2e2c8', '#c79b6a', '#b08555']} />
      <polygon points={points([at(x + 0.16, y + 0.16, z + 7), at(x + 0.84, y + 0.16, z + 7), at(x + 0.84, y + 0.84, z + 7), at(x + 0.16, y + 0.84, z + 7)])} fill="#4fb0cd" />
      <path d={`M${a - 22} ${b - 10}q14 -8 30 -4M${a - 4} ${b + 8}q12 -2 22 -8`} fill="none" stroke="#bfe8f3" strokeWidth={2.5} strokeLinecap="round" />
      {fish(-18, -4, '#ff8a4c', 1)}{fish(16, -8, '#ffd36b', -1)}{fish(4, 3, '#f7f1f5', 1)}
      <ellipse cx={a - 6} cy={b - 18} rx={8} ry={4} fill="#5aa552" /><circle cx={a - 5} cy={b - 20} r={3} fill="#f7b7d0" />
      <path d={`M${a + 30} ${b + 1}v-22M${a + 26} ${b + 3}v-15M${a + 34} ${b - 1}v-18`} stroke="#3f8a3a" strokeWidth={2.6} strokeLinecap="round" />
    </>
  );
};

const deepDrill: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.42, y + 0.5, z);
  const [p, q] = at(x + 0.76, y + 0.62, z);
  return (
    <>
      <Shadow p={at(x + 0.5, y + 0.5, z)} r={40} />
      <ellipse cx={a} cy={b + 2} rx={25} ry={12} fill="#7a3d2e" />
      <path d={`M${a} ${b + 4}v-60`} stroke="#5b5470" strokeWidth={9} />
      <path d={`M${a - 4} ${b - 4}l8 -5M${a - 4} ${b - 14}l8 -5M${a - 4} ${b - 24}l8 -5M${a - 4} ${b - 34}l8 -5`} stroke="#cbc4d2" strokeWidth={3} />
      <path d={`M${a - 24} ${b + 5}l18 -76h12l18 76M${a - 19} ${b - 16}h38M${a - 13} ${b - 40}h26`} fill="none" stroke="#e0a236" strokeWidth={4.5} strokeLinejoin="round" />
      <Box x={x + 0.36} y={y + 0.44} w={0.13} d={0.13} z={z + 66} h={12} c={['#ffe0a0', '#e0a236', '#c48622']} />
      <rect x={p - 13} y={q - 30} width={26} height={32} rx={12} fill="#4fb0cd" /><rect x={p - 8} y={q - 25} width={5} height={20} rx={2.5} fill="#bfe8f3" />
      <path d={`M${a + 8} ${b - 2}q12 8 ${p - a - 18} ${q - b - 6}`} fill="none" stroke="#2f86a3" strokeWidth={5} strokeLinecap="round" />
    </>
  );
};

const glassForest: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  const roof = [at(x + 0.08, y + 0.5, z + 78), at(x + 0.92, y + 0.5, z + 78)];
  const wall = 40;
  const [l1, l2, r1, r2] = [at(x + 0.08, y + 0.92, z), at(x + 0.92, y + 0.92, z), at(x + 0.92, y + 0.08, z), at(x + 0.08, y + 0.08, z)];
  const up = (p: Point, h: number): Point => [p[0], p[1] - h];
  return (
    <>
      <Shadow p={[a, b]} r={48} />
      <Plate x={x} y={y} z={z} fill="#7dbb5c" />
      <Tree a={a - 22} b={b - 1} k={1.25} fill="#3f8a3a" /><Tree a={a + 20} b={b - 3} k={1.35} fill="#5aa552" /><Tree a={a - 2} b={b - 12} k={1.5} fill="#2f7a3c" /><Tree a={a + 2} b={b + 12} k={1.05} fill="#7cc36a" />
      <path d={`M${a - 14} ${b - 48}q4 -5 8 0q4 -5 8 0`} fill="none" stroke="#3a2230" strokeWidth={2} />
      <polygon points={points([l1, l2, up(l2, wall), roof[1], roof[0], up(l1, wall)])} fill="#dff5f7" opacity={0.3} />
      <polygon points={points([l2, r1, up(r1, wall), roof[1], up(l2, wall)])} fill="#bfe6ec" opacity={0.36} />
      <path d={[[l1, up(l1, wall)], [l2, up(l2, wall)], [r1, up(r1, wall)], [up(l1, wall), up(l2, wall)], [up(l2, wall), up(r1, wall)], [up(l1, wall), roof[0]], [up(l2, wall), roof[1]], [up(r1, wall), roof[1]], [roof[0], roof[1]], [up(r2, wall), roof[0]]].map(([p, q]) => `M${p[0]} ${p[1]}L${q[0]} ${q[1]}`).join('')} stroke="#fff" strokeWidth={2} fill="none" opacity={0.85} />
    </>
  );
};

const clinic: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.86, z + 17);
  return (
    <>
      <Shadow p={at(x + 0.5, y + 0.5, z)} r={40} />
      <Box x={x + 0.14} y={y + 0.2} w={0.72} d={0.66} z={z} h={30} c={['#ffffff', '#e8f0f2', '#cfdde1']} />
      <Box x={x + 0.1} y={y + 0.16} w={0.8} d={0.74} z={z + 30} h={4} c={['#8fd0d9', '#3aa6b5', '#2d8c9a']} />
      <path d={`M${a - 3} ${b - 11}l6 3v15l-6 -3zM${a - 9} ${b - 6}l18 9v6l-18 -9z`} fill="#d8452a" />
      <polygon points={points(onRight(x + 0.86, y, z, 0.3, 0.52, 0, 18))} fill="#3aa6b5" />
      <polygon points={points(onRight(x + 0.86, y, z, 0.62, 0.78, 10, 20))} fill="#ffe9a8" />
    </>
  );
};

const schoolHouse: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.5, z + 50);
  const [p, q] = at(x + 0.5, y + 0.84, z + 14);
  return (
    <>
      <Shadow p={at(x + 0.5, y + 0.5, z)} r={42} />
      <Box x={x + 0.12} y={y + 0.2} w={0.76} d={0.64} z={z} h={24} c={['#ffe2a8', '#e98f4e', '#cf773a']} />
      <polygon points={points([at(x + 0.08, y + 0.88, z + 24), at(x + 0.92, y + 0.88, z + 24), at(x + 0.92, y + 0.52, z + 44), at(x + 0.08, y + 0.52, z + 44)])} fill="#a3265f" />
      <polygon points={points([at(x + 0.92, y + 0.88, z + 24), at(x + 0.92, y + 0.16, z + 24), at(x + 0.92, y + 0.52, z + 44)])} fill="#e07f42" />
      <Box x={x + 0.43} y={y + 0.44} w={0.15} d={0.15} z={z + 40} h={16} c={['#fffaf4', '#efe2d6', '#dccabb']} />
      <path d={`M${a - 10} ${b - 13}l10 -13 10 13z`} fill="#a3265f" /><circle cx={a} cy={b - 1} r={3.4} fill="#ffd36b" />
      {[0.2, 0.62].map(k => <polygon key={k} points={points(onLeft(x, y + 0.84, z, k, k + 0.16, 8, 18))} fill="#cdeef2" />)}
      <path d={`M${p - 7} ${q + 11}v-14a7 7 0 0 1 14 7v14z`} fill="#5b3326" />
    </>
  );
};

const townSquare: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.5, z + 3);
  const lamp = (q: number, w: number) => {
    const [p, r] = at(x + q, y + w, z + 3);
    return <g key={`${q}${w}`}><path d={`M${p} ${r}v-24`} stroke="#5b5470" strokeWidth={2.6} /><circle className="glow" cx={p} cy={r - 27} r={9} fill="#ffe08a" /><circle cx={p} cy={r - 27} r={4.4} fill="#ffe9a8" /></g>;
  };
  return (
    <>
      <Box x={x + 0.04} y={y + 0.04} w={0.92} d={0.92} z={z} h={3} c={['#f1dcc3', '#cba783', '#b7916d']} />
      <ellipse cx={a} cy={b} rx={38} ry={19} fill="none" stroke="#e2bf98" strokeWidth={4} strokeDasharray="7 5" />
      {lamp(0.14, 0.14)}
      <ellipse cx={a} cy={b + 1} rx={23} ry={11.5} fill="#b7a08e" /><ellipse cx={a} cy={b - 3} rx={22} ry={10.5} fill="#fffaf4" /><ellipse cx={a} cy={b - 3} rx={18} ry={8} fill="#69c3dd" />
      <path d={`M${a - 2.5} ${b - 3}v-18h5v18z`} fill="#fffaf4" /><ellipse cx={a} cy={b - 21} rx={9} ry={4} fill="#fffaf4" />
      <path d={`M${a} ${b - 22}q-3 -18 -13 6M${a} ${b - 22}q3 -18 13 6M${a} ${b - 22}v-14`} fill="none" stroke="#a7e0ef" strokeWidth={2.8} strokeLinecap="round" />
      {lamp(0.86, 0.14)}{lamp(0.14, 0.86)}{lamp(0.86, 0.86)}
    </>
  );
};

const undergroundHomes: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  const door = (dx: number, dy: number, k: number) => (
    <g key={dx} transform={`translate(${a + dx} ${b + dy}) scale(${k})`}>
      <path d="M-12 8v-13a12 12 0 0 1 24 0v13z" fill="#fbf3ea" /><path d="M-8 8v-12a8 8 0 0 1 16 0v12z" fill="#1f8296" /><circle cx={4} cy={-1} r={1.6} fill="#ffd36b" />
    </g>
  );
  return (
    <>
      <path d={`M${a - 48} ${b + 3}q8 -38 48 -40q40 2 48 40q-22 20 -48 21q-26 -1 -48 -21z`} fill="#b65a38" />
      <path d={`M${a - 40} ${b - 8}q12 -28 40 -29q28 1 40 29q-18 -12 -40 -12q-22 0 -40 12z`} fill="#d9784c" />
      {[-20, 0, 20].map(k => <g key={k}><ellipse cx={a + k} cy={b - 22 + Math.abs(k) / 5} rx={6} ry={3.4} fill="#5b3326" /><ellipse cx={a + k} cy={b - 23 + Math.abs(k) / 5} rx={5} ry={2.7} fill="#ffe08a" /></g>)}
      {door(-25, 7, 0.86)}{door(25, 7, 0.86)}{door(0, 13, 1)}
      <Tree a={a - 38} b={b + 13} k={0.5} /><Tree a={a + 40} b={b + 12} k={0.5} fill="#e88fb0" />
    </>
  );
};

const printShop: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.34, y + 0.8, z);
  return (
    <>
      <Shadow p={at(x + 0.5, y + 0.5, z)} r={36} />
      <Box x={x + 0.2} y={y + 0.16} w={0.6} d={0.46} z={z} h={24} c={['#d9c8ef', '#8f6cc4', '#7a58ad']} />
      <polygon points={points(onRight(x + 0.8, y, z, 0.26, 0.5, 0, 16))} fill="#ffd36b" />
      <path d={`M${a - 18} ${b + 2}v-27h30v27`} fill="none" stroke="#3a2230" strokeWidth={3.4} strokeLinejoin="round" />
      <ellipse cx={a - 3} cy={b + 2} rx={20} ry={8} fill="#cbc4d2" /><ellipse cx={a - 3} cy={b} rx={18} ry={7} fill="#f4f1f6" />
      <path d={`M${a - 11} ${b}v-8l8 -4 8 4v8l-8 4z`} fill="#e4572e" /><path d={`M${a - 11} ${b - 8}l8 4 8 -4M${a - 3} ${b - 4}v8`} stroke="#b93a14" strokeWidth={1.6} fill="none" />
      <path className="drill" d={`M${a - 7} ${b - 25}h8v6l-4 5 -4 -5z`} fill="#5b5470" />
    </>
  );
};

const steelworks: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.32, y + 0.72, z);
  return (
    <>
      <Shadow p={at(x + 0.5, y + 0.5, z)} r={46} />
      <Box x={x + 0.08} y={y + 0.08} w={0.84} d={0.44} z={z} h={34} c={['#a9b0bd', '#6d7688', '#5a6375']} />
      <Box x={x + 0.16} y={y + 0.14} w={0.14} d={0.14} z={z + 34} h={34} c={['#d8452a', '#b0382a', '#93291d']} />
      <Box x={x + 0.42} y={y + 0.14} w={0.14} d={0.14} z={z + 34} h={26} c={['#d8452a', '#b0382a', '#93291d']} />
      <polygon points={points(onRight(x + 0.92, y, z, 0.16, 0.42, 0, 24))} fill="#ffb52e" />
      <path d={`M${a - 20} ${b - 20}h34l-6 24h-22z`} fill="#4a4356" /><ellipse cx={a - 3} cy={b - 20} rx={17} ry={6} fill="#ff8a2e" /><ellipse className="glow" cx={a - 3} cy={b - 20} rx={17} ry={6} fill="#fff0a8" />
      <path d={`M${a + 14} ${b - 17}q14 4 14 22`} fill="none" stroke="#ff8a2e" strokeWidth={5} strokeLinecap="round" />
      {[0, 7].map(k => <path key={k} d={`M${a + 14} ${b + 10 - k}l22 -11 12 6 -22 11z`} fill={k ? '#e7ebf2' : '#a9b0bd'} stroke="#7d8698" strokeWidth={1} />)}
    </>
  );
};

const catapult: Draw = (x, y, z) => {
  const [from, to] = [at(x + 0.1, y + 0.9, z + 6), at(x + 0.92, y + 0.1, z + 62)];
  const along = (f: number): Point => [from[0] + (to[0] - from[0]) * f, from[1] + (to[1] - from[1]) * f];
  const low = (f: number): Point => at(x + 0.1 + 0.82 * f, y + 0.9 - 0.8 * f, z);
  return (
    <>
      <Shadow p={at(x + 0.5, y + 0.5, z)} r={44} />
      <Box x={x + 0.56} y={y + 0.56} w={0.32} d={0.3} z={z} h={18} c={['#fffaf4', '#cbc4d2', '#aea6b8']} />
      {[0.25, 0.5, 0.75, 0.97].map(f => <path key={f} d={`M${low(f)[0]} ${low(f)[1]}L${along(f)[0]} ${along(f)[1]}`} stroke="#6f6579" strokeWidth={4} />)}
      <path d={`M${from[0]} ${from[1]}L${to[0]} ${to[1]}`} stroke="#5b5470" strokeWidth={11} strokeLinecap="round" />
      <path d={`M${from[0]} ${from[1] - 3}L${to[0]} ${to[1] - 3}`} stroke="#ffb52e" strokeWidth={3.5} strokeDasharray="9 8" />
      <g transform={`translate(${along(0.3)[0]} ${along(0.3)[1] - 11}) rotate(-38)`}><rect x={-13} y={-8} width={26} height={16} rx={7} fill="#e4572e" /><rect x={-3} y={-8} width={6} height={16} fill="#fffaf4" /></g>
    </>
  );
};

const bigDock: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  return (
    <>
      <Shadow p={[a, b]} r={42} />
      <Box x={x + 0.3} y={y + 0.3} w={0.4} d={0.4} z={z} h={16} c={['#dfe7ef', '#8fa0b8', '#7a8ba4']} />
      <path d={`M${a - 3} ${b - 16}v-42h6v42z`} fill="#b8b2c4" />
      <ellipse cx={a} cy={b - 66} rx={44} ry={17} fill="none" stroke="#5f6f96" strokeWidth={9} /><ellipse cx={a} cy={b - 68} rx={44} ry={17} fill="none" stroke="#dfe7ef" strokeWidth={6} />
      <path d={`M${a - 44} ${b - 68}l28 6M${a + 44} ${b - 68}l-28 6M${a} ${b - 85}v10M${a} ${b - 51}v-8`} stroke="#dfe7ef" strokeWidth={5} />
      <path d={`M${a - 9} ${b - 54}v-32q9 -16 18 0v32z`} fill="#fffaf4" /><path d={`M${a - 9} ${b - 70}h18v6h-18z`} fill="#e4572e" /><circle cx={a} cy={b - 79} r={3.6} fill="#69c3dd" />
      {[-44, 44].map(k => <circle key={k} className="blink" cx={a + k} cy={b - 68} r={4} fill="#ffb52e" />)}
    </>
  );
};

const heliumMine: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  return (
    <>
      <Shadow p={[a, b]} r={42} />
      {[0.2, 0.42, 0.64].map(q => { const [p, r, s, t] = [...at(x + 0.06, y + q + 0.14, z), ...at(x + 0.5, y + q + 0.14, z)]; return <path key={q} d={`M${p} ${r}L${s} ${t}`} stroke="#8d8699" strokeWidth={6} strokeLinecap="round" opacity={0.7} />; })}
      <Box x={x + 0.44} y={y + 0.2} w={0.38} d={0.56} z={z + 8} h={22} c={['#c9f0e4', '#3fa58c', '#328a75']} />
      {[[0.5, 0.76], [0.76, 0.76], [0.82, 0.3], [0.82, 0.6]].map(([q, w]) => { const [p, r] = at(x + q, y + w, z + 6); return <ellipse key={`${q}${w}`} cx={p} cy={r} rx={7} ry={8} fill="#3a2230" />; })}
      <Box x={x + 0.34} y={y + 0.24} w={0.1} d={0.48} z={z + 2} h={12} c={['#ffd98a', '#e0a236', '#c48622']} />
      <circle className="glow" cx={a + 10} cy={b - 41} r={19} fill="#d8fff2" /><circle cx={a + 10} cy={b - 38} r={13} fill="#eafff8" stroke="#3fa58c" strokeWidth={3} /><circle cx={a + 6} cy={b - 42} r={4} fill="#fff" />
    </>
  );
};

export const NEW_DRAWINGS: Record<string, Draw> = { powerBank, heatWell, fusionPlant, fishPond, deepDrill, glassForest, clinic, schoolHouse, townSquare, undergroundHomes, printShop, steelworks, catapult, bigDock, heliumMine };
