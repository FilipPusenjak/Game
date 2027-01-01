// The passenger liner, the two new hotels, a suitcase and the shop window. This file uses no other drawings of the
// game except the simplest shapes, so that every list of drawings may use it.
import type { ReactNode } from 'react';
import { at } from './iso';
import { Box, Dome, Shadow, type Draw } from './shapes';

const INK = '#3a2230';
const CREAM = '#fffaf4';

/** A long white ship with a great many windows. It flies to the right. */
export const Liner = ({ cabin = '' }: { cabin?: string }) => {
  // Bunks have many small windows, suites have a few large ones.
  const windows = cabin === 'suiteCabins' ? { n: 5, w: 13, h: 9 } : cabin === 'bunkCabins' ? { n: 15, w: 3.4, h: 3.4 } : { n: 9, w: 6, h: 5.5 };
  const gap = 92 / windows.n;
  return (
    <g>
      <path className="fl" d="M-62 -4l-20 -6v20l20 -6zM-62 11l-15 -3v12l15 -4z" fill="#ffb52e" />
      <path d="M-64 -12h12v28h-12z" fill="#6f6579" />
      <path d="M-54 -15H36Q66 -12 72 4 64 17 38 18H-54z" fill={CREAM} />
      <path d="M-54 8H71Q62 17 38 18H-54z" fill="#e0d3c4" />
      <path d="M-54 5H72" stroke="#b0476b" strokeWidth={3.4} />
      <path d="M-40 -15q4 -12 18 -12H2q14 1 20 12z" fill="#a9e2f0" /><path d="M-34 -18q5 -6 13 -6" stroke="#fff" strokeWidth={2.4} fill="none" strokeLinecap="round" />
      <path d="M-20 -27v12M-4 -27v12" stroke={CREAM} strokeWidth={2} />
      <path d="M50 -9q11 3 15 9l-14 1z" fill="#3a5a78" />
      {Array.from({ length: windows.n }, (_, i) => <rect key={i} x={-49 + i * gap} y={-5 - windows.h / 2} width={windows.w} height={windows.h} rx={windows.h / 2.4} fill={i % 4 === 2 ? '#ffd36b' : '#3a5a78'} />)}
      <path d="M-50 -15v-17l13 9v8z" fill="#b0476b" />
    </g>
  );
};

export const suitcase = <><path d="M8 17h32v22H8z" fill="#b1772a" /><path d="M18 17v-6h12v6" fill="none" stroke="#7a4a1a" strokeWidth={3.400} /><path d="M14 17v22M34 17v22" stroke="#7a4a1a" strokeWidth={3} /></>;

/** A shop on Earth, with room for one rocket behind the glass. */
export const ShopFront = ({ children }: { children?: ReactNode }) => (
  <g>
    <path d="M0 0h360v250H0z" fill="#bfe3ee" />
    <path d="M0 206q90 -14 180 -4t180 -4v52H0z" fill="#8dbd72" />
    <path d="M36 42h288v186H36z" fill="#a83a66" /><path d="M300 42h24v186h-24z" fill="#8a2c52" />
    <path d="M58 82h170v130H58z" fill="#fff3cf" /><path d="M58 196h170v16H58z" fill="#e0b98a" />
    <path d="M246 96h60v132h-60z" fill="#5a2338" /><path d="M253 104h46v66h-46z" fill="#a9e2f0" /><circle cx={297} cy={184} r={3.600} fill="#ffcf4a" />
    {children}
    <path d="M70 196l44 -106M86 196l44 -106" stroke="#fff" strokeWidth={6} opacity={0.28} strokeLinecap="round" />
    <path d="M58 82h170v130H58z" fill="none" stroke={CREAM} strokeWidth={6} />
    {Array.from({ length: 9 }, (_, i) => <path key={i} d={`M${24 + i * 34.700} 44h34.700v24a17.350 15 0 0 1 -34.700 0z`} fill={i % 2 ? CREAM : '#e4572e'} />)}
    <path d="M20 36h320v12H20z" fill="#7a2a4a" />
    <path d="M28 222h304v12H28z" fill="#8f8699" />
  </g>
);

// ---------- buildings ----------

export const grandHotel: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  return (
    <>
      <Shadow p={[a, b]} r={46} />
      <Box x={x + 0.1} y={y + 0.1} w={0.8} d={0.8} z={z} h={20} c={['#fff0d8', '#d9a23e', '#b9842a']} />
      <Box x={x + 0.2} y={y + 0.2} w={0.6} d={0.6} z={z + 20} h={24} c={['#fffaf4', '#c9507f', '#a83a66']} />
      <Box x={x + 0.32} y={y + 0.32} w={0.36} d={0.36} z={z + 44} h={12} c={['#fffaf4', '#d9668f', '#b84a74']} />
      <Dome p={[a, b - 54]} r={13} light="#fff3cf" main="#f2b02a" />
      <path d={`M${a} ${b - 66}v-12`} stroke={INK} strokeWidth={2} /><path d={`M${a + 1} ${b - 78}l12 4 -12 4z`} fill="#e4572e" />
      {[0, 1, 2, 3].map(i => <rect key={i} x={a - 29 + i * 7.400} y={b - 27 + i * 3.800} width={4} height={8} rx={1.500} fill="#ffe9a8" />)}
      {[0, 1, 2, 3].map(i => <rect key={`r${i}`} x={a + 4 + i * 7.400} y={b - 16 - i * 3.800} width={4} height={8} rx={1.500} fill="#ffd36b" />)}
      <path d={`M${a - 6} ${b + 21}v-13a6 6 0 0 1 12 0v13z`} fill="#5a2338" />
    </>
  );
};

/** A hotel that hangs over the Moon, with a balcony all the way round. */
export const floating = () => (
  <>
    <ellipse cx={0} cy={4} rx={118} ry={30} fill="#8a2c52" /><ellipse cx={0} cy={-3} rx={118} ry={30} fill="#d9668f" /><ellipse cx={0} cy={-5} rx={100} ry={23} fill="#fbe6ef" />
    <path d="M-58 -8v-30a58 17 0 0 1 116 0v30a58 17 0 0 1 -116 0z" fill={CREAM} /><path d="M14 9.500V-54q44 4 44 16v30q-6 13 -44 17.500z" fill="#e6d6c6" />
    <path d="M-40 -46v-20a40 12 0 0 1 80 0v20a40 12 0 0 1 -80 0z" fill="#fbe6ef" /><path d="M10 -34v-43q30 2 30 11v20q-4 9 -30 12z" fill="#e3bccb" />
    <path d="M-26 -73a26 24 0 0 1 52 0 26 8 0 0 1 -52 0z" fill="#9fdcec" /><path d="M-16 -80a16 15 0 0 1 12 -11" stroke="#fff" strokeWidth={3.400} fill="none" strokeLinecap="round" />
    {[-48, -32, -16, 0, 16, 32, 46].map((x, i) => <rect key={x} x={x - 3.500} y={-22 + Math.abs(i - 3) * -1.600} width={7} height={12} rx={3} fill={i % 3 === 1 ? '#c9507f' : '#ffd36b'} />)}
    {[-27, -13, 1, 15, 27].map((x, i) => <rect key={x} x={x - 3} y={-56 + Math.abs(i - 2) * -1.400} width={6} height={9} rx={3} fill={i % 2 ? '#ffd36b' : '#c9507f'} />)}
    {[-96, -74, -48, -20, 10, 40, 68, 92].map((x, i) => <circle key={x} cx={x} cy={3 + 22 * Math.sqrt(1 - (x * x) / 14400)} r={3.400} fill={i % 2 ? '#ffe9a8' : '#fff'} />)}
    <path className="glow" d="M-34 32l-8 24q-2 6 4 6 8 -2 12 -28zM34 32l8 24q2 6 -4 6 -8 -2 -12 -28z" fill="#b9e6ff" opacity={0.8} />
  </>
);
