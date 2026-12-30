// Turns squares on the map into points on the screen, as if seen from above and to one side.
export const TILE = { w: 106, h: 55 };

export type Point = [number, number];

/** x runs to the lower right, y to the lower left, z straight up. */
export const at = (x: number, y: number, z = 0): Point => [((x - y) * TILE.w) / 2, ((x + y) * TILE.h) / 2 - z];

export const points = (list: Point[]) => list.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(' ');

/** Top, left and right colours of a block. */
export type Shades = [string, string, string];

export function boxFaces(x: number, y: number, w: number, d: number, z: number, h: number): [string, string, string] {
  return [
    points([at(x, y, z + h), at(x + w, y, z + h), at(x + w, y + d, z + h), at(x, y + d, z + h)]),
    points([at(x, y + d, z), at(x + w, y + d, z), at(x + w, y + d, z + h), at(x, y + d, z + h)]),
    points([at(x + w, y, z), at(x + w, y + d, z), at(x + w, y + d, z + h), at(x + w, y, z + h)]),
  ];
}
