// The little buildings. Each is drawn on one square of the map, with its corner at x, y.
import type { ReactNode } from 'react';
import { at, boxFaces, points, type Point, type Shades } from './iso';

export function Box({ x, y, w, d, z, h, c }: { x: number; y: number; w: number; d: number; z: number; h: number; c: Shades }) {
  const [top, left, right] = boxFaces(x, y, w, d, z, h);
  return (
    <>
      <polygon points={left} fill={c[1]} />
      <polygon points={right} fill={c[2]} />
      <polygon points={top} fill={c[0]} />
    </>
  );
}

const Shadow = ({ p: [a, b], r }: { p: Point; r: number }) => <ellipse cx={a + 9} cy={b + 5} rx={r} ry={r * 0.5} fill="#3a1410" opacity={0.2} />;

function Dome({ p: [a, b], r, light, main }: { p: Point; r: number; light: string; main: string }) {
  return (
    <>
      <path d={`M${a - r} ${b}a${r} ${r * 0.95} 0 0 1 ${2 * r} 0a${r} ${r * 0.5} 0 0 1 ${-2 * r} 0z`} fill={main} />
      <path d={`M${a - r * 0.72} ${b - r * 0.2}a${r * 0.75} ${r * 0.7} 0 0 1 ${r * 0.7} ${-r * 0.52}`} fill="none" stroke={light} strokeWidth={r * 0.13} strokeLinecap="round" />
    </>
  );
}

type Draw = (x: number, y: number, z: number) => ReactNode;

const greenhouse: Draw = (x, y, z) => {
  const n = 9;
  const arc = (xx: number) => Array.from({ length: n + 1 }, (_, i) => at(xx, y + 0.5 + 0.36 * Math.cos((Math.PI * i) / n), z + 4 + 34 * Math.sin((Math.PI * i) / n)));
  const back = arc(x + 0.1);
  const front = arc(x + 0.9);
  const glass = ['#7cc36a', '#8ed07a', '#a4dc90', '#bfe9ae', '#d3f1c5', '#c4eab4', '#a9dc97', '#8fcb80', '#7cbd70'];
  return (
    <>
      <Shadow p={at(x + 0.5, y + 0.5, z)} r={44} />
      {glass.map((g, i) => <polygon key={g} points={points([back[i], front[i], front[i + 1], back[i + 1]])} fill={g} stroke="#f2fff0" strokeWidth={1.6} strokeLinejoin="round" />)}
      <polygon points={points(front)} fill="#a7dd93" stroke="#f2fff0" strokeWidth={2.5} strokeLinejoin="round" />
    </>
  );
};

const habitat: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.5, z + 8);
  return (
    <>
      <Shadow p={at(x + 0.5, y + 0.5, z)} r={40} />
      <Box x={x + 0.2} y={y + 0.2} w={0.6} d={0.6} z={z} h={6} c={['#f4e6da', '#d5bda9', '#c2a792']} />
      <Dome p={[a, b]} r={31} light="#fff" main="#fbf3ea" />
      <path d={`M${a - 9} ${b + 13}v-13a9 9 0 0 1 18 0v13z`} fill="#e4572e" />
      <circle cx={a + 18} cy={b - 7} r={4.5} fill="#ffd36b" />
      <circle cx={a - 18} cy={b - 7} r={4.5} fill="#ffd36b" />
    </>
  );
};

const waterPlant: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.72, y + 0.45, z);
  return (
    <>
      <Shadow p={at(x + 0.5, y + 0.5, z)} r={36} />
      <Box x={x + 0.18} y={y + 0.3} w={0.42} d={0.45} z={z} h={24} c={['#eef7f8', '#b7d5da', '#9cc0c7']} />
      <rect x={a - 15} y={b - 46} width={30} height={46} rx={15} fill="#4fb0cd" />
      <rect x={a - 10} y={b - 40} width={6} height={30} rx={3} fill="#a7e0ef" />
      <path d={`M${a - 34} ${b - 6}v-50l10 -14 10 14v50`} fill="none" stroke="#e4572e" strokeWidth={4} strokeLinejoin="round" />
    </>
  );
};

const airMaker: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.5, z + 10);
  return (
    <>
      <Shadow p={at(x + 0.5, y + 0.5, z)} r={32} />
      <Box x={x + 0.24} y={y + 0.24} w={0.52} d={0.52} z={z} h={10} c={['#e6edf0', '#a9bcc4', '#90a6af']} />
      <rect x={a - 24} y={b - 34} width={20} height={38} rx={10} fill="#cfe3ea" />
      <rect x={a + 2} y={b - 30} width={20} height={38} rx={10} fill="#b4d2dc" />
      <rect x={a - 20} y={b - 28} width={4} height={24} rx={2} fill="#fff" />
      <path d={`M${a - 14} ${b - 34}q12 -16 26 2`} fill="none" stroke="#6b8790" strokeWidth={4} />
    </>
  );
};

const solarField: Draw = (x, y, z) => (
  <>
    {[0.14, 0.56].map(q => {
      const [a, b, c, d] = [at(x + 0.1, y + q + 0.3, z + 4), at(x + 0.9, y + q + 0.3, z + 4), at(x + 0.9, y + q, z + 24), at(x + 0.1, y + q, z + 24)];
      const along = (p: Point, r: Point, f: number): Point => [p[0] + (r[0] - p[0]) * f, p[1] + (r[1] - p[1]) * f];
      return (
        <g key={q}>
          <polygon points={points([a, b, c, d])} fill="#2f5fa8" stroke="#dfeaf7" strokeWidth={2.5} strokeLinejoin="round" />
          {[0.25, 0.5, 0.75].map(f => {
            const [p, r] = [along(a, b, f), along(d, c, f)];
            return <line key={f} x1={p[0]} y1={p[1]} x2={r[0]} y2={r[1]} stroke="#8db4e6" strokeWidth={1.5} />;
          })}
        </g>
      );
    })}
  </>
);

const reactor: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.5, z + 14);
  return (
    <>
      <Shadow p={at(x + 0.5, y + 0.5, z)} r={34} />
      <Box x={x + 0.2} y={y + 0.2} w={0.6} d={0.6} z={z} h={14} c={['#e7e0e6', '#b6a9b8', '#9d8fa2']} />
      <path d={`M${a - 19} ${b}q6 -22 0 -44h38q-6 22 0 44q-19 9 -38 0z`} fill="#f7f1f5" />
      <ellipse cx={a} cy={b - 44} rx={19} ry={7} fill="#7d6d86" />
      <circle cx={a} cy={b - 18} r={7} fill="#ffd36b" />
    </>
  );
};

const workshop: Draw = (x, y, z) => (
  <>
    <Shadow p={at(x + 0.5, y + 0.5, z)} r={40} />
    <Box x={x + 0.12} y={y + 0.15} w={0.76} d={0.7} z={z} h={26} c={['#f7cf74', '#e0a236', '#c48622']} />
    <Box x={x + 0.62} y={y + 0.22} w={0.16} d={0.16} z={z + 26} h={26} c={['#8a5140', '#7a3d2e', '#632d20']} />
    <polygon points={points([at(x + 0.25, y + 0.85, z), at(x + 0.55, y + 0.85, z), at(x + 0.55, y + 0.85, z + 18), at(x + 0.25, y + 0.85, z + 18)])} fill="#5b3326" />
  </>
);

/** Used for any building that has no drawing of its own yet, so new ones added to the data still show up. */
const clubHouse: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  const [p, q] = at(x + 0.86, y + 0.5, z + 13);
  return (
    <>
      <Shadow p={[a, b]} r={36} />
      <Box x={x + 0.22} y={y + 0.2} w={0.6} d={0.6} z={z} h={24} c={['#f7c65b', '#a3265f', '#8a1d4f']} />
      <Box x={x + 0.17} y={y + 0.15} w={0.7} d={0.7} z={z + 24} h={5} c={['#ffdf94', '#e0a433', '#c48a22']} />
      <path d={`M${p - 11} ${q + 5}v-14l9 -4.500v14z`} fill="#ffd36b" />
      <path d={`M${a - 26} ${b - 12}l12 6v9l-12 -6zM${a - 9} ${b - 3}l12 6v9l-12 -6z`} fill="#ffd36b" />
      {[-24, -12, 0, 12, 24].map((d, i) => <circle key={d} cx={a + d} cy={b - 33 - Math.abs(12 - Math.abs(d)) / 4} r={3} fill={['#e4572e', '#fffaf4', '#1f8a9c', '#fffaf4', '#3f8a3a'][i]} />)}
    </>
  );
};

const gardenDome: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  const tree = (dx: number, dy: number, k: number, fill: string) => (
    <g key={dx} transform={`translate(${a + dx} ${b + dy}) scale(${k})`}>
      <path d="M-2 0v-12h4v12z" fill="#7a4a2c" />
      <circle cx={0} cy={-19} r={11} fill={fill} /><circle cx={-4} cy={-23} r={4} fill="#fff" opacity={0.25} />
    </g>
  );
  return (
    <>
      <Shadow p={[a, b]} r={44} />
      <ellipse cx={a} cy={b + 1} rx={41} ry={20.5} fill="#e9ddd0" />
      <ellipse cx={a} cy={b - 1} rx={37} ry={18} fill="#8fcf6d" />
      <path d={`M${a - 32} ${b + 5}q24 -12 60 -14`} stroke="#f0dfb8" strokeWidth={5} fill="none" strokeLinecap="round" />
      {tree(-16, -4, 0.95, '#4f9d46')}{tree(14, -7, 1.1, '#3f8a3a')}{tree(2, 7, 0.75, '#e88fb0')}
      <path d={`M${a - 41} ${b}a41 40 0 0 1 82 0a41 20.500 0 0 1 -82 0z`} fill="#dff5f7" opacity={0.34} />
      <path d={`M${a - 41} ${b}a41 40 0 0 1 82 0M${a} ${b - 40}v60M${a} ${b - 40}q-27 18 -26 56M${a} ${b - 40}q27 18 26 56`} fill="none" stroke="#fff" strokeWidth={1.8} opacity={0.75} />
    </>
  );
};

const rescueStation: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  const [p, q] = at(x + 0.84, y + 0.52, z);
  return (
    <>
      <Shadow p={[a, b]} r={38} />
      <Box x={x + 0.18} y={y + 0.18} w={0.66} d={0.66} z={z} h={24} c={['#fffaf4', '#d8452a', '#b93419']} />
      <Box x={x + 0.22} y={y + 0.22} w={0.18} d={0.18} z={z + 24} h={26} c={['#fffaf4', '#efe2d6', '#dccabb']} />
      <path d={`M${p - 16} ${q + 7}v-15l13 -6.5v15z`} fill="#fffaf4" />
      <path d={`M${a - 24} ${b - 7}l16 8v8l-16 -8z`} fill="#fffaf4" /><path d={`M${a - 18} ${b - 1.5}l4 2M${a - 16} ${b - 4}v6`} stroke="#d8452a" strokeWidth={2.5} />
    </>
  );
};

const rover: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  return (
    <>
      <Shadow p={[a, b]} r={36} />
      <Box x={x + 0.12} y={y + 0.16} w={0.76} d={0.68} z={z} h={3} c={['#8d8296', '#6f6579', '#5f5669']} />
      <g transform={`translate(${a - 4} ${b - 1}) scale(1.55)`}>
        <path d="M-15 -5l3 -11h20l8 6v6z" fill="#fffaf4" /><path d="M2 -14.5h5l5 5H2z" fill="#69c3dd" /><path d="M-15 -7h31v4h-31z" fill="#e4572e" />
        {[-10, 0, 10].map(k => <circle key={k} cx={k} cy={-1} r={4} fill="#3a2230" />)}
        <path d="M-9 -16v-7" stroke="#6b5360" strokeWidth={1.6} /><circle cx={-9} cy={-24} r={2} fill="#ffb52e" />
      </g>
    </>
  );
};
/** Where a rover stands when it is at home. */
const emptyPlace: Draw = (x, y, z) => <Box x={x + 0.12} y={y + 0.16} w={0.76} d={0.68} z={z} h={3} c={['#8d8296', '#6f6579', '#5f5669']} />;

const plain: Draw = (x, y, z) => (
  <>
    <Shadow p={at(x + 0.5, y + 0.5, z)} r={36} />
    <Box x={x + 0.18} y={y + 0.18} w={0.64} d={0.64} z={z} h={30} c={['#f4e6da', '#cdb3c4', '#b197ab']} />
  </>
);

const fuelWorks: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  return (
    <>
      <Shadow p={[a, b]} r={38} />
      {[[-18, -4, 19], [18, -2, 16], [-1, 10, 14]].map(([dx, dy, r]) => (
        <g key={dx}>
          <path d={`M${a + dx - r * 0.7} ${b + dy}l${r * 0.7} ${r * 0.5} ${r * 0.7} ${-r * 0.5}v${-r * 0.7}h${-r * 1.4}z`} fill="#7d7889" />
          <circle cx={a + dx} cy={b + dy - r} r={r} fill="#f4f1f6" />
          <path d={`M${a + dx + r * 0.2} ${b + dy - r * 1.97}a${r} ${r} 0 0 1 0 ${r * 1.94}a${r * 1.3} ${r * 1.3} 0 0 0 0 ${-r * 1.94}z`} fill="#cbc4d2" />
          <path d={`M${a + dx - r} ${b + dy - r}a${r} ${r * 0.35} 0 0 0 ${2 * r} 0`} fill="none" stroke="#e4572e" strokeWidth={3.5} />
        </g>
      ))}
    </>
  );
};

const moonHotel: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  return (
    <>
      <Shadow p={[a, b]} r={40} />
      <Box x={x + 0.2} y={y + 0.2} w={0.6} d={0.6} z={z} h={34} c={['#fbe6ef', '#c9507f', '#a83a66']} />
      <Box x={x + 0.28} y={y + 0.28} w={0.44} d={0.44} z={z + 34} h={16} c={['#fbe6ef', '#d9668f', '#b84a74']} />
      {[0, 1, 2].map(i => <circle key={i} cx={a - 25 + i * 10} cy={b - 8 + i * 5} r={3.3} fill="#ffe9a8" />)}
      {[0, 1, 2].map(i => <circle key={`r${i}`} cx={a + 5 + i * 10} cy={b + 2 - i * 5} r={3.3} fill="#ffd36b" />)}
      <path d={`M${a - 15} ${b - 42}a15 13 0 0 1 30 0q-15 8 -30 0z`} fill="#9fdcec" opacity={0.9} />
      <path d={`M${a - 9} ${b - 47}a9 8 0 0 1 8 -5`} stroke="#fff" strokeWidth={2.5} fill="none" strokeLinecap="round" />
    </>
  );
};

const moonTelescope: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  return (
    <>
      <Shadow p={[a, b]} r={30} />
      <Box x={x + 0.36} y={y + 0.36} w={0.28} d={0.28} z={z} h={18} c={['#b8b2c4', '#8d869c', '#746d84']} />
      <g transform={`translate(${a} ${b - 34}) rotate(-28)`}>
        <ellipse cx={0} cy={0} rx={32} ry={13} fill="#f4f1f6" />
        <path d="M-32 0a32 26 0 0 0 64 0a32 13 0 0 1 -64 0z" fill="#c4bccd" />
        <path d="M-14 -4L0 -28 14 -4M0 -28v20" fill="none" stroke="#5b5470" strokeWidth={2.6} />
        <circle cx={0} cy={-29} r={4.5} fill="#e4572e" />
      </g>
    </>
  );
};

const testYard: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  return (
    <>
      <polygon points={points([at(x + 0.08, y + 0.08, z), at(x + 0.92, y + 0.08, z), at(x + 0.92, y + 0.92, z), at(x + 0.08, y + 0.92, z)])} fill="#a7a1b3" />
      <polygon points={points([at(x + 0.08, y + 0.08, z), at(x + 0.92, y + 0.08, z), at(x + 0.92, y + 0.92, z), at(x + 0.08, y + 0.92, z)])} fill="none" stroke="#ffb52e" strokeWidth={3} strokeDasharray="9 7" />
      <Box x={x + 0.52} y={y + 0.2} w={0.26} d={0.26} z={z} h={18} c={['#8fd07f', '#5aa552', '#468a41']} />
      <Box x={x + 0.2} y={y + 0.52} w={0.28} d={0.28} z={z} h={22} c={['#f7cf74', '#e0a236', '#c48622']} />
      <path d={`M${a - 2} ${b + 6}v-62l36 10M${a - 2} ${b - 56}l-14 6`} fill="none" stroke="#e4572e" strokeWidth={4.5} strokeLinejoin="round" strokeLinecap="round" />
      <path d={`M${a + 30} ${b - 47}v17`} stroke="#3a2230" strokeWidth={2} />
      <rect x={a + 25} y={b - 31} width={10} height={8} fill="#3a2230" />
    </>
  );
};

const moonMine: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  return (
    <>
      <Shadow p={[a, b]} r={38} />
      <ellipse cx={a - 20} cy={b + 6} rx={17} ry={8} fill="#5b5470" />
      <path d={`M${a + 6} ${b + 14}l14 -16 12 5 8 9 -14 9z`} fill="#c58a26" />
      <path d={`M${a + 20} ${b - 2}l12 5 -8 8 -11 -4z`} fill="#f0b94a" />
      <path d={`M${a - 34} ${b + 8}l14 -58 14 58M${a - 30} ${b - 8}h20M${a - 26} ${b - 26}h12`} fill="none" stroke="#e4572e" strokeWidth={4.5} strokeLinejoin="round" />
      <path d={`M${a - 20} ${b - 48}v52`} stroke="#3a2230" strokeWidth={2.5} />
      <Box x={x + 0.52} y={y + 0.14} w={0.34} d={0.3} z={z} h={22} c={['#fffaf4', '#cbc4d2', '#aea6b8']} />
      <circle cx={a - 20} cy={b - 50} r={7} fill="#ffb52e" stroke="#3a2230" strokeWidth={2.5} />
    </>
  );
};

const moonFactory: Draw = (x, y, z) => {
  const saw = (q: number) => (
    <g key={q}>
      <polygon points={points([at(x + q, y + 0.84, z + 24), at(x + q + 0.25, y + 0.84, z + 24), at(x + q, y + 0.84, z + 40)])} fill="#17707f" />
      <polygon points={points([at(x + q, y + 0.84, z + 40), at(x + q + 0.25, y + 0.84, z + 24), at(x + q + 0.25, y + 0.16, z + 24), at(x + q, y + 0.16, z + 40)])} fill="#cdeef2" />
    </g>
  );
  return (
    <>
      <Shadow p={at(x + 0.5, y + 0.5, z)} r={44} />
      <Box x={x + 0.12} y={y + 0.16} w={0.75} d={0.68} z={z} h={24} c={['#8fd0d9', '#1f8a9c', '#17707f']} />
      {[0.12, 0.37, 0.62].map(saw)}
      <polygon points={points([at(x + 0.3, y + 0.84, z), at(x + 0.58, y + 0.84, z), at(x + 0.58, y + 0.84, z + 16), at(x + 0.3, y + 0.84, z + 16)])} fill="#ffd36b" />
    </>
  );
};

const rocketYard: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  const plate = [at(x + 0.06, y + 0.06, z), at(x + 0.94, y + 0.06, z), at(x + 0.94, y + 0.94, z), at(x + 0.06, y + 0.94, z)];
  return (
    <>
      <polygon points={points(plate)} fill="#8a8498" />
      <ellipse cx={a} cy={b} rx={32} ry={16} fill="#f4e6da" />
      <ellipse cx={a} cy={b} rx={24} ry={11} fill="none" stroke="#e4572e" strokeWidth={3.5} />
      <path d={`M${a - 34} ${b - 2}v-86M${a - 24} ${b + 3}v-86M${a - 34} ${b - 18}l10 5M${a - 34} ${b - 38}l10 5M${a - 34} ${b - 58}l10 5M${a - 34} ${b - 78}l10 5M${a - 34} ${b - 88}l46 -8M${a - 24} ${b - 83}l36 -13M${a + 12} ${b - 96}v14`} fill="none" stroke="#e4572e" strokeWidth={3.5} strokeLinejoin="round" />
    </>
  );
};

/** A white house of glass with a dish on the roof and a flask that glows. */
const lab: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.68, y + 0.3, z + 30);
  const [c, d] = at(x + 0.36, y + 0.82, z);
  return (
    <>
      <Shadow p={at(x + 0.5, y + 0.5, z)} r={42} />
      <Box x={x + 0.14} y={y + 0.14} w={0.72} d={0.46} z={z} h={28} c={['#fdfaf5', '#dfe5ea', '#c5ced6']} />
      <Box x={x + 0.14} y={y + 0.6} w={0.4} d={0.26} z={z} h={16} c={['#f4efe8', '#d3dadf', '#bac4cc']} />
      {[0.18, 0.4].map(k => <polygon key={k} points={points([at(x + k, y + 0.6, z + 25), at(x + k + 0.16, y + 0.6, z + 25), at(x + k + 0.16, y + 0.6, z + 18), at(x + k, y + 0.6, z + 18)])} fill="#8fd0e8" />)}
      <path d={`M${a - 1.5} ${b + 4}v-9h3v9z`} fill="#8b7b80" />
      <path d={`M${a - 13} ${b - 14}a15 13 -24 0 0 26 4z`} fill="#eef1f4" stroke="#aab4bc" strokeWidth={1.5} />
      <path d={`M${a} ${b - 9}l5 -13`} stroke="#8b7b80" strokeWidth={2} />
      <circle cx={a + 5} cy={b - 23} r={2.6} fill="#e4572e" />
      <path d={`M${c - 3.5} ${d - 23}h7v7l7 13a3 3 0 0 1 -3 4h-15a3 3 0 0 1 -3 -4l7 -13z`} fill="#f7fbff" stroke="#6f5aa8" strokeWidth={2} strokeLinejoin="round" />
      <path className="glow" d={`M${c - 7.5} ${d - 8}h15l2.5 4.5a1.5 1.5 0 0 1 -1.5 2h-17a1.5 1.5 0 0 1 -1.5 -2z`} fill="#c9a4ff" />
      <path d={`M${c - 7} ${d - 7}h14l2 4h-18z`} fill="#9b6ee0" />
    </>
  );
};

const DRAWINGS: Record<string, Draw> = { lab, rover, emptyPlace, rescueStation, clubHouse, gardenDome, moonMine, moonFactory, rocketYard, fuelWorks, moonHotel, moonTelescope, testYard, greenhouse, habitat, waterPlant, airMaker, solarField, reactor, workshop };

export const Building = ({ kind, x, y, z }: { kind: string; x: number; y: number; z: number }) => <>{(DRAWINGS[kind] ?? plain)(x, y, z)}</>;

/** A building on its own, for buttons and lists. */
export function BuildingIcon({ kind, size = 44 }: { kind: string; size?: number }) {
  return (
    <svg className="icon" width={size} height={size} viewBox="-56 -50 112 112" aria-hidden="true">
      <Building kind={kind} x={0} y={0} z={0} />
    </svg>
  );
}
