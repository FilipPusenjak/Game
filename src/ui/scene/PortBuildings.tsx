// The buildings of the port, and the ships that leave from it. Drawn the same way as the others in Building.tsx.
import { at, type Point } from './iso';
import { Box, Shadow, type Draw } from './shapes';

const CREAM = '#fffaf4';
const RED = '#e4572e';
const ICE = '#cdeffa';

/** A round tank standing on the ground. */
const Tank = ({ p: [a, b], r, h, fill, dark, top }: { p: Point; r: number; h: number; fill: string; dark: string; top: string }) => (
  <>
    <path d={`M${a - r} ${b}v${-h}a${r} ${r / 2} 0 0 1 ${2 * r} 0v${h}a${r} ${r / 2} 0 0 1 ${-2 * r} 0z`} fill={fill} />
    <path d={`M${a + r * 0.25} ${b + r * 0.48}q${r * 0.75} -2 ${r * 0.75} ${-r * 0.48}v${-h}h${-r * 0.75}z`} fill={dark} />
    <ellipse cx={a} cy={b - h} rx={r} ry={r / 2} fill={top} />
  </>
);

const iceWorks: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.28, y + 0.66, z);
  const [p, q] = at(x + 0.74, y + 0.7, z);
  return (
    <>
      <Shadow p={at(x + 0.5, y + 0.5, z)} r={44} />
      <Box x={x + 0.36} y={y + 0.12} w={0.46} d={0.34} z={z} h={34} c={['#f2f6fa', '#9fb2c6', '#879cb3']} />
      <Box x={x + 0.42} y={y + 0.18} w={0.12} d={0.12} z={z + 34} h={16} c={['#dfe7ef', '#8fa0b8', '#7a8ba4']} />
      <path d={`M${a - 22} ${b + 4}L${at(x + 0.5, y + 0.4, z + 26).join(' ')}`} stroke="#5b6b82" strokeWidth={11} strokeLinecap="round" />
      <path d={`M${a - 22} ${b + 1}L${at(x + 0.5, y + 0.4, z + 29).join(' ')}`} stroke="#8fa0b8" strokeWidth={6} strokeLinecap="round" />
      {[[-17, -1, 1], [1, -12, 0.8], [17, -21, 0.65]].map(([dx, dy, k]) => (
        <g key={dx} transform={`translate(${a + dx} ${b + dy}) scale(${k})`}><path d="M-10 0l3 -14 9 -4 9 7 -2 12 -9 4z" fill={ICE} /><path d="M2 -18l9 7 -2 12 -9 4 -1 -13z" fill="#9ad6ea" /><path d="M-6 -11l6 -3" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" /></g>
      ))}
      <Tank p={[p, q]} r={15} h={27} fill="#f3925f" dark="#d9703c" top="#ffc09a" />
      <path d={`M${p} ${q - 14}q5 6 3.2 9.5a4 4 0 0 1 -6.4 0q-1.8 -3.5 3.2 -9.5z`} fill={CREAM} />
    </>
  );
};

const gravityWheel: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  const top = b - 40;
  const spoke = (dx: number, dy: number) => <path key={`${dx}${dy}`} d={`M${a} ${top}L${a + dx} ${top + dy}`} stroke="#b9c4d2" strokeWidth={6} strokeLinecap="round" />;
  return (
    <>
      <Shadow p={[a, b]} r={44} />
      <Box x={x + 0.34} y={y + 0.34} w={0.32} d={0.32} z={z} h={24} c={['#dfe7ef', '#8fa0b8', '#7a8ba4']} />
      <path d={`M${a - 7} ${b - 12}v-26h14v26z`} fill="#7a8ba4" /><path d={`M${a + 1} ${b - 11}v-27h6v26z`} fill="#65768f" />
      <ellipse cx={a} cy={top + 7} rx={42} ry={18} fill="none" stroke="#5f6f8c" strokeWidth={13} />
      {[[-40, -4], [40, 4], [-17, 16], [17, -16]].map(([dx, dy]) => spoke(dx, dy))}
      <ellipse cx={a} cy={top} rx={42} ry={18} fill="none" stroke={CREAM} strokeWidth={13} />
      <ellipse cx={a} cy={top} rx={42} ry={18} fill="none" stroke={RED} strokeWidth={3} transform={`translate(0 -4.5)`} />
      <ellipse className="turns" cx={a} cy={top + 1.5} rx={42} ry={18} fill="none" stroke="#3f8fc0" strokeWidth={5} strokeDasharray="7 9.08" />
      <ellipse cx={a} cy={top} rx={10} ry={6} fill="#ffcf6b" stroke="#c98420" strokeWidth={2} />
    </>
  );
};

/** A small ship, standing. */
const Ship = ({ a, b, k = 1, stripe = RED }: { a: number; b: number; k?: number; stripe?: string }) => (
  <g transform={`translate(${a} ${b}) scale(${k})`}>
    <path d="M-12 0l-6 8M12 0l6 8" stroke="#5b5470" strokeWidth={3.4} strokeLinecap="round" />
    <path d="M-12 2v-34q2 -20 12 -27q10 7 12 27v34z" fill={CREAM} /><path d="M3 -57q7 8 9 25v34h-9z" fill="#dccfc8" />
    <path d="M-12 -14h24v7h-24z" fill={stripe} /><circle cy={-32} r={5} fill="#4fb0d0" stroke="#3a2230" strokeWidth={1.4} />
  </g>
);

const dock: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.56, y + 0.56, z + 6);
  const [p, q] = at(x + 0.2, y + 0.24, z + 6);
  return (
    <>
      <Shadow p={at(x + 0.5, y + 0.5, z)} r={46} />
      <Box x={x + 0.06} y={y + 0.06} w={0.88} d={0.88} z={z} h={6} c={['#dbe3ec', '#8d9db3', '#78899f']} />
      <ellipse cx={a} cy={b} rx={32} ry={16} fill="none" stroke="#ffb52e" strokeWidth={3.4} strokeDasharray="8 6" />
      <path d={`M${p - 9} ${q}v-72h18v72z`} fill="#8fa0b8" /><path d={`M${p + 1} ${q}v-72h8v72z`} fill="#6f8099" />
      <path d={`M${p - 9} ${q - 14}l18 -10M${p - 9} ${q - 34}l18 -10M${p - 9} ${q - 54}l18 -10`} stroke="#dfe7ef" strokeWidth={2.6} />
      <path d={`M${p + 6} ${q - 66}L${a - 2} ${b - 58}M${p + 6} ${q - 36}L${a - 8} ${b - 27}`} stroke={RED} strokeWidth={6} strokeLinecap="round" />
      <Ship a={a} b={b - 4} k={0.98} stripe="#1f8a9c" />
      <path d={`M${p + 7} ${q - 20}q14 16 ${a - p - 18} ${b - q + 11}`} fill="none" stroke="#f3925f" strokeWidth={4.6} strokeLinecap="round" />
      <circle className="blink" cx={p} cy={q - 76} r={4} fill="#ffb52e" />
    </>
  );
};

/** The explorer, standing. Its middle is at the bottom. */
export const Explorer = () => (
  <>
    <path d="M-15 -12l-15 14M15 -12l15 14M0 -10v13" stroke="#5b6b82" strokeWidth={5} strokeLinecap="round" /><path d="M-37 3h13M24 3h13M-6 4h12" stroke="#3a2230" strokeWidth={4.6} strokeLinecap="round" />
    <path d="M-10 -14h20l5 12h-30z" fill="#6f6579" />
    <path d="M-52 -58l33 -9v22l-33 9zM52 -58l-33 -9v22l33 9z" fill="#2f63b5" /><path d="M-41 -61v22M-30 -64v22M41 -61v22M30 -64v22M-52 -47l33 -9M52 -47l-33 -9" stroke="#bcd7f5" strokeWidth={1.8} />
    <path d="M-18 -12v-60q2 -30 18 -40q16 10 18 40v60z" fill={CREAM} /><path d="M5 -109q11 11 13 37v60h-12z" fill="#dccfc8" />
    <path d="M-18 -30h36v9h-36z" fill="#1f8a9c" /><path d="M-18 -41h36v4h-36z" fill="#ffb52e" />
    <circle cy={-78} r={9} fill="#4fb0d0" stroke="#3a2230" strokeWidth={2} /><path d="M-5 -81a6 6 0 0 1 5 -4" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" fill="none" />
    <path d="M0 -112v-13" stroke="#6f6579" strokeWidth={2.6} /><circle cy={-127} r={3.6} fill={RED} />
  </>
);
const explorer: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  return (
    <>
      <Shadow p={[a, b]} r={42} />
      <ellipse cx={a} cy={b + 2} rx={42} ry={20} fill="#66758a" opacity={0.5} />
      <g transform={`translate(${a} ${b + 4}) scale(0.74)`}><Explorer /></g>
    </>
  );
};
/** Lying on its side, for the map of the solar system. */
export const FlyingExplorer = ({ size }: { size: number }) => <g transform={`scale(${size}) rotate(90) translate(0 58)`}><path className="flame" d="M-9 -2q9 34 9 40q0 -6 9 -40z" fill="#ffb52e" /><Explorer /></g>;

const tankerDock: Draw = (x, y, z) => {
  const ball = (q: number, w: number, r: number) => {
    const [a, b] = at(x + q, y + w, z + 6);
    return (
      <g key={`${q}${w}`}>
        <path d={`M${a - r * 0.7} ${b}v-12M${a + r * 0.7} ${b}v-12`} stroke="#5b6b82" strokeWidth={4} />
        <circle cx={a} cy={b - r - 6} r={r} fill="#f3925f" /><path d={`M${a} ${b - 2 * r - 6}a${r} ${r} 0 0 1 0 ${2 * r}q${r * 0.7} ${-r} 0 ${-2 * r}z`} fill="#d9703c" />
        <path d={`M${a - r * 0.6} ${b - r * 1.3 - 6}a${r * 0.7} ${r * 0.7} 0 0 1 ${r * 0.5} ${-r * 0.4}`} stroke="#ffe0cc" strokeWidth={3.4} strokeLinecap="round" fill="none" />
        <path d={`M${a - r} ${b - r - 6}h${2 * r}`} stroke={CREAM} strokeWidth={3} opacity={0.75} />
      </g>
    );
  };
  const [p, q] = at(x + 0.72, y + 0.74, z + 6);
  return (
    <>
      <Shadow p={at(x + 0.5, y + 0.5, z)} r={46} />
      <Box x={x + 0.06} y={y + 0.06} w={0.88} d={0.88} z={z} h={6} c={['#dbe3ec', '#8d9db3', '#78899f']} />
      {ball(0.3, 0.28, 18)}{ball(0.7, 0.3, 15)}{ball(0.28, 0.72, 15)}
      <Ship a={p} b={q - 2} k={0.72} stripe="#f3925f" />
    </>
  );
};

const lighthouse: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  return (
    <>
      <Shadow p={[a, b]} r={34} />
      <path className="beam" d={`M${a} ${b - 84}l70 -24v40z`} fill="#fff3b0" opacity={0.42} />
      <path className="beam" d={`M${a} ${b - 84}l-70 -14v32z`} fill="#fff3b0" opacity={0.3} />
      <Box x={x + 0.24} y={y + 0.24} w={0.52} d={0.52} z={z} h={9} c={['#dbe3ec', '#8d9db3', '#78899f']} />
      <path d={`M${a - 14} ${b - 6}l5 -66h18l5 66a14 7 0 0 1 -28 0z`} fill={CREAM} />
      {[[0.1, 0.3], [0.5, 0.7]].map(([f, t]) => <path key={f} d={`M${a - 14 + 5 * f} ${b - 6 - 66 * f}L${a - 14 + 5 * t} ${b - 6 - 66 * t}h${28 - 10 * t}L${a + 14 - 5 * f} ${b - 6 - 66 * f}q${-14 + 5 * f} 9 ${-28 + 10 * f} 0z`} fill={RED} />)}
      <path d={`M${a + 3} ${b - 72}h6l5 66q-3 5 -9 6z`} fill="#000" opacity={0.1} />
      <ellipse cx={a} cy={b - 72} rx={13} ry={5.5} fill="#6f8099" />
      <rect x={a - 7} y={b - 92} width={14} height={19} rx={3} fill="#ffe08a" stroke="#5b6b82" strokeWidth={2.4} /><path d={`M${a - 10} ${b - 91}L${a} ${b - 102}L${a + 10} ${b - 91}z`} fill={RED} />
    </>
  );
};

/** The great harbour: a ring of docks high above the port. */
export const harbour = () => {
  const berth = (dx: number, dy: number, k: number, stripe: string) => <g key={dx} transform={`translate(${dx} ${dy})`}><path d="M0 0v-16" stroke="#8fa0b8" strokeWidth={6} /><g transform={`translate(0 -14)`}><Ship a={0} b={0} k={k} stripe={stripe} /></g></g>;
  return (
    <>
      {berth(-34, -26, 0.72, '#ffb52e')}{berth(44, -24, 0.72, '#1f8a9c')}
      <path d="M0 0L-104 6M0 0L104 -6M0 0L-40 -30M0 0L40 30" stroke="#b9c4d2" strokeWidth={8} />
      <ellipse cy={9} rx={108} ry={36} fill="none" stroke="#5f6f8c" strokeWidth={17} />
      <ellipse rx={108} ry={36} fill="none" stroke={CREAM} strokeWidth={16} />
      <ellipse className="turns" rx={108} ry={36} cy={2} fill="none" stroke="#3f8fc0" strokeWidth={5} strokeDasharray="8 10.2" />
      <ellipse rx={27} ry={14} cy={4} fill="#8fa0b8" /><path d="M-27 0a27 27 0 0 1 54 0a27 13 0 0 1 -54 0z" fill="#dfe7ef" /><path d="M-15 -15a18 18 0 0 1 12 -7" stroke="#fff" strokeWidth={4} strokeLinecap="round" fill="none" />
      <circle className="glow" cy={-14} r={13} fill="#ffe39b" />
      {berth(-84, 28, 0.86, RED)}{berth(8, 44, 0.92, '#3f8a6a')}{berth(92, 24, 0.86, RED)}
    </>
  );
};

/** A tower with a wheel over a deep hole, and a heap of stones that glitter. */
const rareMine: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.46, y + 0.5, z);
  const [p, q] = at(x + 0.8, y + 0.62, z);
  return (
    <>
      <Shadow p={at(x + 0.5, y + 0.5, z)} r={44} />
      <Box x={x + 0.1} y={y + 0.12} w={0.36} d={0.3} z={z} h={22} c={['#e4572e', '#b9431f', '#9c3213']} />
      <ellipse cx={a} cy={b + 8} rx={24} ry={12} fill="#7a4a2c" /><ellipse cx={a} cy={b + 7} rx={18} ry={8.5} fill="#2c1a26" />
      <path d={`M${a - 19} ${b + 12}l15 -66h8l15 66M${a - 14} ${b - 10}h28M${a - 10} ${b - 30}h20`} fill="none" stroke="#17707f" strokeWidth={4.5} strokeLinejoin="round" strokeLinecap="round" />
      <path d={`M${a + 1} ${b - 50}L${at(x + 0.28, y + 0.27, z + 22).join(' ')}`} stroke="#3a2230" strokeWidth={2} />
      <path d={`M${a} ${b - 50}v52`} stroke="#3a2230" strokeWidth={2} />
      <circle cx={a} cy={b - 55} r={9} fill={CREAM} stroke="#17707f" strokeWidth={4} /><path d={`M${a - 8} ${b - 55}h16M${a} ${b - 63}v16`} stroke="#17707f" strokeWidth={2} />
      <path d={`M${p - 20} ${q + 7}l7 -15 9 -6 11 5 10 15 -17 9z`} fill="#8a6a58" /><path d={`M${p - 4} ${q - 14}l11 5 10 15 -17 9z`} fill="#6f5347" />
      {[[-11, 0], [-3, -7], [5, -2], [1, 6], [11, 5]].map(([dx, dy], i) => <path key={dx} d={`M${p + dx - 4} ${q + dy}l4 -4 4 4 -4 4z`} fill={i % 2 ? '#fff0b8' : '#ffcf4a'} />)}
    </>
  );
};

/** A landing plate with a small ship that holds a shining stone in its arms. */
const tugStation: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.42, y + 0.56, z + 5);
  return (
    <>
      <Shadow p={at(x + 0.5, y + 0.5, z)} r={44} />
      <Box x={x + 0.08} y={y + 0.08} w={0.84} d={0.84} z={z} h={5} c={['#e6e1ec', '#a89fb6', '#948ba4']} />
      <ellipse cx={a} cy={b} rx={25} ry={12} fill="none" stroke={RED} strokeWidth={3} strokeDasharray="8 6" />
      <Box x={x + 0.62} y={y + 0.14} w={0.24} d={0.28} z={z + 5} h={26} c={['#f2f6fa', '#9fb2c6', '#879cb3']} />
      <path d={`M${a - 15} ${b + 1}l7 -14M${a + 15} ${b + 1}l-7 -14`} stroke="#5b5470" strokeWidth={3.4} strokeLinecap="round" />
      <rect x={a - 15} y={b - 35} width={30} height={24} rx={9} fill={CREAM} /><path d={`M${a + 4} ${b - 35}h2a9 9 0 0 1 9 9v6a9 9 0 0 1 -9 9h-2z`} fill="#dccfc8" />
      <circle cx={a - 3} cy={b - 24} r={5.5} fill="#3f8fc0" stroke="#3a2230" strokeWidth={2} />
      <path d={`M${a - 12} ${b - 34}q-10 -10 -2 -20M${a + 12} ${b - 34}q10 -10 2 -20`} fill="none" stroke="#e4572e" strokeWidth={4} strokeLinecap="round" />
      <path d={`M${a - 14} ${b - 51}l5 -12 11 -5 11 6 3 11 -9 9 -14 0z`} fill="#b9c4cf" /><path d={`M${a + 2} ${b - 68}l11 6 3 11 -9 9z`} fill="#8c99a8" /><path d={`M${a - 7} ${b - 57}l6 -5M${a - 5} ${b - 51}l3 -2`} stroke="#fff" strokeWidth={2.4} strokeLinecap="round" />
    </>
  );
};

export const PORT_DRAWINGS: Record<string, Draw> = { rareMine, tugStation, iceWorks, gravityWheel, dock, explorer, tankerDock, lighthouse };
