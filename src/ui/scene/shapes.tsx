// The simple shapes that every little building is put together from.
import type { ReactNode } from 'react';
import { boxFaces, type Point, type Shades } from './iso';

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

export const Shadow = ({ p: [a, b], r }: { p: Point; r: number }) => <ellipse cx={a + 9} cy={b + 5} rx={r} ry={r * 0.5} fill="#3a1410" opacity={0.2} />;

export function Dome({ p: [a, b], r, light, main }: { p: Point; r: number; light: string; main: string }) {
  return (
    <>
      <path d={`M${a - r} ${b}a${r} ${r * 0.95} 0 0 1 ${2 * r} 0a${r} ${r * 0.5} 0 0 1 ${-2 * r} 0z`} fill={main} />
      <path d={`M${a - r * 0.72} ${b - r * 0.2}a${r * 0.75} ${r * 0.7} 0 0 1 ${r * 0.7} ${-r * 0.52}`} fill="none" stroke={light} strokeWidth={r * 0.13} strokeLinecap="round" />
    </>
  );
}

/** A drawing on one square of the map, with its corner at x, y. */
export type Draw = (x: number, y: number, z: number) => ReactNode;
