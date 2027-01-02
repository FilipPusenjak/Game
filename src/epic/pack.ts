// Everything that takes long to work out (the land, the patterns, the suits) is worked out once, when the page is built, and packed into one file.
// Here is how it is folded up and opened again. Neighbours are nearly alike, so only the differences are written down.

type Row = Uint8Array | Uint16Array | Uint32Array | Int16Array | Float32Array;
const KINDS = { u8: Uint8Array, u16: Uint16Array, u32: Uint32Array, i16: Int16Array, f32: Float32Array } as const;
type Kind = keyof typeof KINDS;
const kindOf = (a: Row): Kind => (Object.keys(KINDS) as Kind[]).find(k => a instanceof KINDS[k])!;

/** One thing in the file. "wide" is how many numbers make a row, and "each" how many belong to one point. */
export interface Thing { data: Row; wide?: number; each?: number }
interface Head { name: string; kind: Kind; n: number; wide: number; each: number; bytes: number }

/** What one would guess from the numbers to the left and above. */
function differ(a: Row, wide: number, each: number, back: boolean): Row {
  const o = back ? a : a.slice();
  if (a instanceof Float32Array) return o;
  const n = a.length;
  const guess = (s: Row, i: number) => {
    const left = i % wide >= each ? s[i - each] : 0;
    const above = i >= wide ? s[i - wide] : 0;
    const corner = i >= wide && i % wide >= each ? s[i - wide - each] : 0;
    return i % wide >= each ? (i >= wide ? left + above - corner : left) : above;
  };
  if (back) for (let i = 0; i < n; i++) o[i] = o[i] + guess(o, i);
  else for (let i = 0; i < n; i++) o[i] = a[i] - guess(a, i);
  return o;
}

export function fold(things: Record<string, Thing>): Uint8Array {
  const heads: Head[] = [];
  const parts: Uint8Array[] = [];
  for (const [name, t] of Object.entries(things)) {
    const [wide, each] = [t.wide ?? t.data.length, t.each ?? 1];
    const d = differ(t.data, wide, each, false);
    const raw = new Uint8Array(d.buffer, d.byteOffset, d.byteLength);
    // High bytes with high bytes: that is easier to squeeze.
    const size = d.BYTES_PER_ELEMENT;
    const out = new Uint8Array(raw.length);
    for (let b = 0; b < size; b++) for (let i = 0; i < d.length; i++) out[b * d.length + i] = raw[i * size + b];
    heads.push({ name, kind: kindOf(t.data), n: t.data.length, wide, each, bytes: out.length });
    parts.push(out);
  }
  const head = new TextEncoder().encode(JSON.stringify(heads));
  const all = new Uint8Array(4 + head.length + parts.reduce((s, p) => s + p.length, 0));
  new DataView(all.buffer).setUint32(0, head.length, true);
  all.set(head, 4);
  let at = 4 + head.length;
  for (const p of parts) { all.set(p, at); at += p.length; }
  return all;
}

export function open(file: ArrayBuffer): Record<string, Row> {
  const size = new DataView(file).getUint32(0, true);
  const heads = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, size))) as Head[];
  const out: Record<string, Row> = {};
  let at = 4 + size;
  for (const h of heads) {
    const d = new KINDS[h.kind](h.n);
    const raw = new Uint8Array(d.buffer);
    const from = new Uint8Array(file, at, h.bytes);
    const each = d.BYTES_PER_ELEMENT;
    for (let b = 0; b < each; b++) for (let i = 0; i < h.n; i++) raw[i * each + b] = from[b * h.n + i];
    out[h.name] = differ(d, h.wide, h.each, true);
    at += h.bytes;
  }
  return out;
}
