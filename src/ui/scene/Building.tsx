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
const plain: Draw = (x, y, z) => (
  <>
    <Shadow p={at(x + 0.5, y + 0.5, z)} r={36} />
    <Box x={x + 0.18} y={y + 0.18} w={0.64} d={0.64} z={z} h={30} c={['#f4e6da', '#cdb3c4', '#b197ab']} />
  </>
);

const DRAWINGS: Record<string, Draw> = { greenhouse, habitat, waterPlant, airMaker, solarField, reactor, workshop };

export const Building = ({ kind, x, y, z }: { kind: string; x: number; y: number; z: number }) => <>{(DRAWINGS[kind] ?? plain)(x, y, z)}</>;

/** A building on its own, for buttons and lists. */
export function BuildingIcon({ kind, size = 44 }: { kind: string; size?: number }) {
  return (
    <svg className="icon" width={size} height={size} viewBox="-56 -50 112 112" aria-hidden="true">
      <Building kind={kind} x={0} y={0} z={0} />
    </svg>
  );
}
