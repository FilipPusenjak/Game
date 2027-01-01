// The buildings of a town in the ice: drills, kettles, walls of water, labs, and everything that looks down into the sea.
import { at } from './iso';
import { Box, Shadow, type Draw } from './shapes';

const INK = '#3a2230';
const CREAM = '#fffaf4';
const GOLD = '#ffb52e';
const RED = '#e4572e';
const DEEP = '#1d4b70';

const meltDrill: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  return (
    <>
      <Shadow p={[a, b]} r={36} />
      <Box x={x + 0.14} y={y + 0.2} w={0.34} d={0.56} z={z} h={17} c={['#ffd98a', '#d98e22', '#b56f14']} />
      {/* Three legs, a hose on a drum, and a hot nose that hangs over the floor. */}
      <path d={`M${a + 12} ${b - 62}L${a - 12} ${b + 6}M${a + 12} ${b - 62}L${a + 40} ${b}M${a + 12} ${b - 62}L${a + 16} ${b + 17}`} stroke={INK} strokeWidth={4.5} strokeLinecap="round" />
      <circle cx={a - 22} cy={b - 21} r={12} fill={INK} /><circle cx={a - 22} cy={b - 21} r={7.5} fill="#8d86bd" /><circle cx={a - 22} cy={b - 21} r={2.5} fill={INK} />
      <path d={`M${a - 18} ${b - 32}Q${a - 4} ${b - 70} ${a + 12} ${b - 60}V${b - 34}`} fill="none" stroke="#3c3862" strokeWidth={4} strokeLinecap="round" />
      <circle cx={a + 12} cy={b - 61} r={6} fill={RED} />
      <path d={`M${a + 4} ${b - 36}h16v17l-8 14 -8 -14z`} fill="#eef1f4" /><path d={`M${a + 13} ${b - 36}h7v17l-7 12z`} fill="#b9c4cc" /><path d={`M${a + 4} ${b - 20}h16l-8 15z`} fill="#ff8a3c" /><path d={`M${a + 8} ${b - 20}h8l-4 8z`} fill="#ffe08a" />
    </>
  );
};

const iceMelter: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  return (
    <>
      <Shadow p={[a, b]} r={38} />
      <path d={`M${a - 30} ${b + 4}v-7a30 15 0 0 1 60 0v7a30 15 0 0 1 -60 0z`} fill="#5b5470" /><path d={`M${a - 22} ${b - 3}h44`} stroke="#ff8a3c" strokeWidth={5} strokeLinecap="round" />
      {/* A kettle as big as a bus. */}
      <path d={`M${a - 31} ${b - 10}q-3 -38 31 -40q34 2 31 40q-31 16 -62 0z`} fill="#4fa3c7" /><path d={`M${a + 6} ${b - 50}q27 6 25 40q-10 7 -24 7.500q13 -20 -1 -47.500z`} fill="#377f9f" />
      <path d={`M${a - 23} ${b - 20}q1 -18 15 -23`} stroke="#d6f1f7" strokeWidth={5} strokeLinecap="round" fill="none" />
      <path d={`M${a + 28} ${b - 28}q12 -2 15 -19l8 3q-3 24 -22 29z`} fill="#377f9f" />
      <path d={`M${a - 20} ${b - 44}q20 -32 40 0`} fill="none" stroke={INK} strokeWidth={5} strokeLinecap="round" /><path d={`M${a - 8} ${b - 50}a8 4 0 0 1 16 0z`} fill={INK} />
      <circle cx={a} cy={b - 24} r={9} fill={CREAM} /><path d={`M${a} ${b - 31}q5.500 7 0 11q-5.500 -4 0 -11z`} fill="#4fa3c7" />
    </>
  );
};

const waterWall: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  return (
    <>
      <Shadow p={[a, b]} r={36} />
      {/* A glass tank as tall as a room, with somebody's goldfish in it. */}
      <Box x={x + 0.12} y={y + 0.3} w={0.76} d={0.34} z={z} h={6} c={['#8d8394', '#6f667a', '#5b5470']} />
      <g opacity={0.94}><Box x={x + 0.15} y={y + 0.33} w={0.7} d={0.28} z={z + 6} h={46} c={['#c9f0fa', '#63bcd8', '#3f97b8']} /></g>
      <path d={`M${at(x + 0.19, y + 0.61, z + 46).join(' ')}L${at(x + 0.19, y + 0.61, z + 16).join(' ')}`} stroke="#e6fbff" strokeWidth={4} strokeLinecap="round" opacity={0.9} />
      {[[0.34, 26], [0.58, 36]].map(([u, h], i) => { const [p, q] = at(x + u, y + 0.61, z + h); return <g key={u} transform={`translate(${p} ${q}) scale(${i ? -1 : 1} 1)`}><path d="M-7 0q7 -6 13 0q-6 6 -13 0l-5 -4v8z" fill="#ff8a3c" /><circle cx={3} cy={-1} r={1.2} fill={INK} /></g>; })}
      {[[0.72, 20], [0.75, 30], [0.48, 14]].map(([u, h]) => { const [p, q] = at(x + u, y + 0.61, z + h); return <circle key={h} cx={p} cy={q} r={2.2} fill="none" stroke="#e6fbff" strokeWidth={1.4} />; })}
      <Box x={x + 0.12} y={y + 0.3} w={0.76} d={0.34} z={z + 52} h={5} c={['#a79cb5', '#7c7388', '#665d75']} />
    </>
  );
};

const deepLab: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  const [p, q] = at(x + 0.28, y + 0.72, z);
  return (
    <>
      <Shadow p={[a, b]} r={38} />
      <Box x={x + 0.3} y={y + 0.14} w={0.56} d={0.62} z={z} h={34} c={['#f4efe8', '#d9cfe6', '#b9abd0']} />
      <Box x={x + 0.27} y={y + 0.11} w={0.62} d={0.68} z={z + 34} h={6} c={['#8a73c9', '#6b55a6', '#57438c']} />
      {[0.4, 0.62].map(u => { const [m, n] = at(x + u, y + 0.76, z + 20); return <path key={u} d={`M${m - 6} ${n - 3}l12 6v-12l-12 -6z`} fill="#ffe08a" />; })}
      {/* A long core of ice on two stands, with a line for every thousand years. */}
      <path d={`M${p - 16} ${q + 1}v-15M${p + 18} ${q + 11}v-15`} stroke={INK} strokeWidth={4} strokeLinecap="round" />
      <path d={`M${p - 24} ${q - 22}l50 15v9l-50 -15z`} fill="#bfe8f5" /><path d={`M${p - 24} ${q - 22}l50 15 -3 -4 -50 -15z`} fill="#eafaff" />
      {[-15, -6, 1, 11, 18].map(u => <path key={u} d={`M${p + u} ${q - 19 + (u + 15) * 0.3}v9`} stroke="#4f7f9a" strokeWidth={2} />)}
      <path d={`M${a + 24} ${b - 42}v-16`} stroke={INK} strokeWidth={3} /><circle cx={a + 24} cy={b - 60} r={4.5} fill={RED} />
    </>
  );
};

/** One small yellow submarine, seen from the side. Its nose points to the right. */
export const Sub = ({ lamp = true }: { lamp?: boolean }) => (
  <g>
    {lamp && <path d="M22 -2L74 -20V22z" fill="#fff3b0" opacity={0.34} />}
    <path d="M-27 -7l-8 -7v24l8 -7z" fill="#cf8f14" />
    <path d="M-28 0q0 -13 15 -13h22q16 0 16 13t-16 13h-22q-15 0 -15 -13z" fill={GOLD} /><path d="M-28 1q0 12 15 12h22q16 0 16 -12q-4 6 -17 6h-20q-13 0 -16 -6z" fill="#cf8f14" />
    <path d="M-9 -12v-8h15v8z" fill={GOLD} /><path d="M2 -20v-7h6" fill="none" stroke={INK} strokeWidth={2.600} strokeLinecap="round" />
    <circle cx={12} cy={-1} r={7.500} fill={CREAM} /><circle cx={12} cy={-1} r={5} fill="#69c3dd" /><path d="M9 -3q1 -2 3 -2" stroke="#fff" strokeWidth={1.600} strokeLinecap="round" fill="none" />
    <circle cx={-5} cy={-1} r={4} fill={CREAM} /><circle cx={-5} cy={-1} r={2.400} fill="#69c3dd" />
  </g>
);

const subDock: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  return (
    <>
      <Shadow p={[a, b]} r={40} />
      <path d={`M${a - 42} ${b}a42 21 0 0 1 84 0v5a42 21 0 0 1 -84 0z`} fill="#8d8394" /><ellipse cx={a} cy={b} rx={42} ry={21} fill="#b9aec4" />
      {/* The round hole in the floor. */}
      <ellipse cx={a} cy={b + 1} rx={31} ry={15} fill="#0d2740" /><path d={`M${a - 29} ${b + 5}a31 13 0 0 0 58 0a33 12 0 0 1 -58 0z`} fill="#2f7ea6" />
      {[-3, -1.9, -0.4, 0.7].map(w => <circle key={w} cx={a + Math.cos(w) * 37} cy={b + Math.sin(w) * 18} r={2.5} fill={GOLD} />)}
      {/* Its crane. */}
      <path d={`M${a - 34} ${b - 2}V${b - 54}L${a + 6} ${b - 62}M${a - 34} ${b - 34}L${a - 12} ${b - 58}`} fill="none" stroke={RED} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" /><path d={`M${a + 4} ${b - 61}v26`} stroke={INK} strokeWidth={2.4} />
      <g transform={`translate(${a + 4} ${b - 20}) scale(0.84)`}><Sub lamp={false} /></g>
    </>
  );
};

const wetLab: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  const jar = (u: number, v: number, glow: string) => { const [p, q] = at(x + u, y + v, z + 13); return <g key={`${u}${v}`} transform={`translate(${p} ${q})`}><path d="M-8 -3v-17q0 -4 4 -4h8q4 0 4 4v17a8 4 0 0 1 -16 0z" fill="#d8f4fa" opacity={0.95} /><path d="M-7 -4v-10h14v10a7 3.500 0 0 1 -14 0z" fill={glow} /><path d="M-5 -28h10v5h-10z" fill={INK} /><path d="M-5 -19v11" stroke="#fff" strokeWidth={2} strokeLinecap="round" /></g>; };
  return (
    <>
      <Shadow p={[a, b]} r={38} />
      <Box x={x + 0.12} y={y + 0.14} w={0.76} d={0.28} z={z} h={40} c={['#eafaff', '#9fd0e0', '#7db4c8']} />
      <Box x={x + 0.1} y={y + 0.12} w={0.8} d={0.32} z={z + 40} h={6} c={['#1f8a9c', '#176c7b', '#125763']} />
      {[0.26, 0.52, 0.78].map(u => { const [m, n] = at(x + u, y + 0.42, z + 24); return <path key={u} d={`M${m - 6} ${n - 3}l12 6v-13l-12 -6z`} fill={DEEP} />; })}
      {/* A long table with jars from the sea. */}
      <Box x={x + 0.14} y={y + 0.56} w={0.74} d={0.26} z={z} h={13} c={['#fffaf4', '#d9cfc8', '#bdb1aa']} />
      {jar(0.28, 0.69, '#4fa3c7')}{jar(0.5, 0.69, '#7ce0b4')}{jar(0.72, 0.69, '#ff9a5c')}
    </>
  );
};

const springTurbine: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  return (
    <>
      <Shadow p={[a, b]} r={36} />
      <path d={`M${a - 32} ${b + 3}v-8a32 16 0 0 1 64 0v8a32 16 0 0 1 -64 0z`} fill="#a8502c" /><ellipse cx={a} cy={b - 5} rx={32} ry={16} fill="#e07a45" /><ellipse cx={a} cy={b - 5} rx={22} ry={11} fill="#2a1420" />
      <ellipse cx={a} cy={b - 4} rx={16} ry={7} fill="#ff8a3c" />
      <path d={`M${a} ${b - 4}V${b - 54}`} stroke={INK} strokeWidth={4} />
      {/* The wheel turns as long as the spring is warm. */}
      <g transform={`translate(${a} ${b - 50})`}>{[0, 60, 120, 180, 240, 300].map(r => <path key={r} d="M0 0q5 -12 0 -27q-12 11 0 27z" fill={r % 120 === 0 ? CREAM : '#e8d8c8'} stroke={INK} strokeWidth={1.400} transform={`rotate(${r})`} />)}<circle r={6} fill={RED} /></g>
      <path d={`M${a + 22} ${b - 7}v-12h9l-12 -15v11h-9z`} fill={GOLD} transform={`translate(0 2)`} />
    </>
  );
};

const glassBell: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  return (
    <>
      <Shadow p={[a, b]} r={38} />
      <path d={`M${a - 36} ${b + 4}v-6a36 18 0 0 1 72 0v6a36 18 0 0 1 -72 0z`} fill="#b07a2c" /><ellipse cx={a} cy={b - 2} rx={36} ry={18} fill="#e6a94a" /><ellipse cx={a} cy={b - 2} rx={28} ry={13} fill={DEEP} />
      <path d={`M${a - 28} ${b - 2}q0 -46 28 -48q28 2 28 48a28 13 0 0 1 -56 0z`} fill="#9fdcee" opacity={0.55} /><path d={`M${a - 19} ${b - 12}q1 -22 12 -29`} fill="none" stroke="#fff" strokeWidth={4} strokeLinecap="round" opacity={0.85} />
      <path d={`M${a - 16} ${b + 3}h15M${a - 13} ${b + 3}v5M${a - 4} ${b + 3}v5`} stroke="#8a5a2c" strokeWidth={3} strokeLinecap="round" />
      {[[-12, '#e4572e'], [-4, '#1f8a9c']].map(([dx, c]) => <g key={c as string}><path d={`M${a + (dx as number) - 3.500} ${b + 2}v-8a3.500 3.500 0 0 1 7 0v8z`} fill={c as string} /><circle cx={a + (dx as number)} cy={b - 11} r={3.600} fill="#f3c9a5" /></g>)}
      <path d={`M${a + 12} ${b - 9}q6 -5 11 0q-5 5 -11 0l-4 -3v6z`} fill="#c9f7e6" />
      <circle cx={a} cy={b - 51} r={5} fill={GOLD} />
    </>
  );
};

const jupiterWatch: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  return (
    <>
      <Shadow p={[a, b]} r={36} />
      <path d={`M${a - 30} ${b}v-20a30 15 0 0 1 60 0v20a30 15 0 0 1 -60 0z`} fill={CREAM} /><path d={`M${a + 8} ${b + 14.500}q22 -2 22 -14.500v-20h-22z`} fill="#d3cbd8" />
      <path d={`M${a - 30} ${b - 20}a30 30 0 0 1 60 0a30 15 0 0 1 -60 0z`} fill="#c98a5a" /><path d={`M${a + 8} ${b - 49}q22 6 22 29q0 9 -18 13q9 -22 -4 -42z`} fill="#a86c40" />
      <path d={`M${a - 9} ${b - 48}l15 -3 7 33 -16 1z`} fill={INK} />
      <g transform={`translate(${a + 4} ${b - 40}) rotate(28)`}><path d="M-7 8v-36h14v36z" fill="#eef1f4" /><path d="M2 8v-36h5v36z" fill="#b9c4cc" /><path d="M-9 -28h18v-6h-18z" fill={RED} /></g>
      <path d={`M${a - 6} ${b + 12}v-15a6 4 0 0 1 12 0v15z`} fill="#8a5a2c" />
    </>
  );
};

export const DEEP_DRAWINGS: Record<string, Draw> = { meltDrill, iceMelter, waterWall, deepLab, subDock, wetLab, springTurbine, glassBell, jupiterWatch };
