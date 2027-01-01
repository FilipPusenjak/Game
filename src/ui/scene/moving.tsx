// Everything on the map that moves: people, rovers, smoke, and rockets coming and going.
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import type { Colony, World } from '../../sim';
import { Flyer } from './ShoreTown';
import { at } from './iso';

/** True if the player has asked their computer for less movement. */
export function useStill(): boolean {
  const ask = '(prefers-reduced-motion: reduce)';
  const [still, setStill] = useState(() => matchMedia(ask).matches);
  useEffect(() => {
    const m = matchMedia(ask);
    const change = () => setStill(m.matches);
    m.addEventListener('change', change);
    return () => m.removeEventListener('change', change);
  }, []);
  return still;
}

/** One step of a walk, along the front edge of one square, and when in the walk it happens. */
export interface Step {
  key: string;
  kind: 'person' | 'rover';
  look: number;
  path: string;
  from: number;
  to: number;
  seconds: number;
}

const SUITS = ['#e4572e', '#1f8a9c', '#ffb52e', '#a3265f', '#3f8a3a', '#46506e'];

/** Works out who walks where. A walk goes from one building to another and back, along the lines between the squares.
 * Every step belongs to the square behind it, so that buildings in front hide the walker. */
export function walks(world: World, c: Colony, heights: number[]): Map<number, Step[]> {
  const out = new Map<number, Step[]>();
  const { wide, deep } = world.map;
  const built = c.machines.filter(m => m.spot !== null).map(m => m.spot!);
  if (c.people === 0 || built.length === 0) return out;
  const stops = [...new Set([...built, ...c.map.flatMap((g, i) => (g === 'landingSite' ? [i] : []))])].sort((a, b) => a - b);
  const people = Math.min(9, 1 + Math.floor(c.people / 9));
  // Nobody drives a rover through the dining car.
  const rovers = world.rolls ? 0 : c.people >= 40 ? 2 : c.people >= 4 ? 1 : 0;
  for (let n = 0; n < people + rovers; n++) {
    const kind = n < people ? 'person' : 'rover';
    const a = stops[(n * 5 + 1) % stops.length];
    const b = stops[(n * 7 + 3 + (n % 3)) % stops.length];
    // The front corner of a square is where people stand.
    const [x0, y0, x1, y1] = [(a % wide) + 1, Math.floor(a / wide) + 1, (b % wide) + 1, Math.floor(b / wide) + 1];
    const line: [number, number][] = [[x0, y0]];
    const push = (x: number, y: number) => line.push([x, y]);
    const acrossFirst = n % 2 === 0;
    const goX = () => { for (let x = line[line.length - 1][0]; x !== x1;) { x += Math.sign(x1 - x); push(x, line[line.length - 1][1]); } };
    const goY = () => { for (let y = line[line.length - 1][1]; y !== y1;) { y += Math.sign(y1 - y); push(line[line.length - 1][0], y); } };
    if (acrossFirst) { goX(); goY(); } else { goY(); goX(); }
    // Nobody walks where there is no ground. A town in the sky has round corners.
    const floors = world.rolls && Object.values(world.rolls.floors);
    const edge = line.findIndex(([x, y]) => { const ground = c.map[(y - 1) * wide + x - 1]; return floors ? !floors.includes(ground) : ground === world.map.around; });
    if ((world.map.around || floors) && edge >= 0) line.length = edge;
    if (line.length === 0) continue;
    if (line.length < 3 && !world.map.around && !floors) push(line[line.length - 1][0] > 1 ? line[line.length - 1][0] - 1 : line[line.length - 1][0] + 1, line[line.length - 1][1]);
    walk(out, line.slice(0, kind === 'person' ? 6 : 10).filter(([x, y]) => x <= wide && y <= deep), kind, n, wide, heights);
  }
  return out;
}

/** Cuts a walk there and back into steps, and gives each step to the square behind it. */
export function walk(out: Map<number, Step[]>, there: [number, number][], kind: Step['kind'], n: number, wide: number, heights: number[] = []): void {
  const round = [...there, ...there.slice(0, -1).reverse()];
  const legs = round.length - 1;
  if (legs < 2) return;
  const seconds = legs * (kind === 'person' ? 4.2 : 2.1);
  for (let i = 0; i < legs; i++) {
    const [p, q] = [round[i], round[i + 1]];
    const across = p[1] === q[1];
    const square = across ? Math.min(p[0], q[0]) + (p[1] - 1) * wide : p[0] - 1 + Math.min(p[1], q[1]) * wide;
    const z = heights[square] ?? 0;
    const [u, v] = [at(p[0], p[1], z), at(q[0], q[1], z)];
    const step: Step = { key: `${n}.${i}`, kind, look: n, path: `M${u[0].toFixed(1)} ${(u[1] - 3).toFixed(1)}L${v[0].toFixed(1)} ${(v[1] - 3).toFixed(1)}`, from: i / legs, to: (i + 1) / legs, seconds };
    out.set(square, [...(out.get(square) ?? []), step]);
  }
}

export function Walker({ step: { kind, look, path, from, to, seconds } }: { step: Step }) {
  const [a, b] = [from.toFixed(4), to.toFixed(4)];
  return (
    <g opacity={0} className="walker">
      <animateMotion dur={`${seconds}s`} repeatCount="indefinite" calcMode="linear" path={path} keyTimes={from === 0 ? `0;${b};1` : to === 1 ? `0;${a};1` : `0;${a};${b};1`} keyPoints={from === 0 ? '0;1;1' : to === 1 ? '0;0;1' : '0;0;1;1'} />
      <animate attributeName="opacity" calcMode="discrete" dur={`${seconds}s`} repeatCount="indefinite" keyTimes={from === 0 ? `0;${b}` : to === 1 ? `0;${a}` : `0;${a};${b}`} values={from === 0 ? '1;0' : to === 1 ? '0;1' : '0;1;0'} />
      {kind === 'person' ? <Person look={look} /> : <Rover />}
    </g>
  );
}

export function Person({ look }: { look: number }) {
  return (
    <g>
      <ellipse cx={1} cy={0.5} rx={5.5} ry={2.4} fill="#3a1410" opacity={0.25} />
      <g className="bob" style={{ animationDelay: `${-look * 0.17}s` }}>
        <path d="M-4.4 0v-9a4.4 4.4 0 0 1 8.8 0v9h-3.2v-4h-2.4v4z" fill={SUITS[look % SUITS.length]} />
        <circle cx={0} cy={-15} r={5} fill="#fffaf4" />
        <path d="M-1 -17.4h5v4.4h-5a2.2 2.2 0 0 1 0 -4.4z" fill="#3a5a78" />
      </g>
    </g>
  );
}

export function Rover({ paint = '#fffaf4' }: { paint?: string }) {
  return (
    <g>
      <ellipse cx={2} cy={2} rx={18} ry={6} fill="#3a1410" opacity={0.22} />
      <path d="M-15 -5l3 -11h20l8 6v6z" fill={paint} />
      <path d="M2 -14.500h5l5 5H2z" fill="#69c3dd" />
      <path d="M-15 -7h31v4h-31z" fill="#e4572e" />
      {[-10, 0, 10].map(x => <circle key={x} cx={x} cy={-1} r={4} fill="#3a2230" />)}
      <path d="M-9 -16v-7" stroke="#6b5360" strokeWidth={1.6} />
      <circle cx={-9} cy={-24} r={2} fill="#ffb52e" className="blink" />
    </g>
  );
}

const Puffs = ({ a, b, fill = '#fff6ee' }: { a: number; b: number; fill?: string }) => (
  <>{[0, 1, 2].map(i => <circle key={i} className="puff" cx={a} cy={b} r={6} fill={fill} style={{ animationDelay: `${-i * 1.2}s` }} />)}</>
);

/** What a building does while it works: smoke, lights, bubbles. */
export function Alive({ kind, x, y, z }: { kind: string; x: number; y: number; z: number }) {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  const seed = (x * 5 + y * 3) % 7;
  switch (kind) {
    case 'workshop': {
      const [p, q] = at(x + 0.7, y + 0.3, z + 54);
      return <Puffs a={p} b={q} />;
    }
    case 'reactor':
      return <Puffs a={a} b={b - 62} fill="#f3e9f2" />;
    case 'waterPlant':
      return <Puffs a={at(x + 0.72, y + 0.45, z)[0]} b={b - 46} fill="#d8f2f8" />;
    case 'habitat':
      return <circle cx={a} cy={b - 41} r={2.6} fill="#ff6a4d" className="blink" style={{ animationDelay: `${-seed * 0.4}s` }} />;
    case 'greenhouse':
      return <ellipse cx={a} cy={b - 18} rx={30} ry={13} fill="#f7ffd9" className="glow" style={{ animationDelay: `${-seed * 0.7}s` }} />;
    case 'rescueStation':
      return <circle cx={at(x + 0.31, y + 0.31, z + 54)[0]} cy={at(x + 0.31, y + 0.31, z + 54)[1]} r={4} fill="#4aa8ff" className="blink" style={{ animationDelay: `${-seed * 0.4}s` }} />;
    case 'clubHouse':
      return <>{[0, 1].map(i => <path key={i} className="note-up" d={`M${a - 10 + i * 22} ${b - 38}v-13l8 -2.500v12`} fill="none" stroke="#ffe9b8" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" style={{ animationDelay: `${-seed * 0.5 - i * 1.7}s` }} />)}</>;
    case 'gardenDome':
      return <path className="flutter" d={`M${a - 6} ${b - 16}q-5 -6 -7 0q2 5 7 0q5 -6 7 0q-2 5 -7 0`} fill="#fff3b0" style={{ animationDelay: `${-seed * 0.6}s` }} />;
    case 'rareMine': {
      const [p, q] = at(x + 0.8, y + 0.62, z);
      return <>{[[-10, -2], [6, -5], [1, 5]].map(([dx, dy], i) => <path key={dx} className="blink" d={`M${p + dx} ${q + dy - 6}l1.6 4.400 4.400 1.600 -4.400 1.600 -1.600 4.400 -1.600 -4.400 -4.400 -1.600 4.400 -1.600z`} fill="#fff" style={{ animationDelay: `${-i * 0.7 - seed * 0.3}s` }} />)}</>;
    }
    case 'moonMine':
      return <><circle cx={a - 20} cy={b - 50} r={3} fill="#e4572e" className="blink" /><g className="drill"><path d={`M${a - 25} ${b - 14}h10l-5 16z`} fill="#6b6478" /></g></>;
    case 'railDrill': {
      const [p, q] = y < 3 ? at(x + 0.5, y - 0.1, 2) : at(x + 0.5, y + 1.02, 2);
      return <>{[0, 1, 2].map(i => <circle key={i} className="puff" cx={p - 6 + i * 6} cy={q} r={6} fill="#d9cbbd" style={{ animationDelay: `${-i * 1.1 - seed * 0.3}s` }} />)}</>;
    }
    case 'iceCatcher':
      return <Puffs a={at(x + 0.72, y + 0.6, z)[0]} b={at(x + 0.72, y + 0.6, z)[1] - 36} fill="#e6f6fb" />;
    case 'mirrorWagon':
      return <path d={`M${a - 24} ${b - 42}l16 -24`} stroke="#fff" strokeWidth={6} strokeLinecap="round" className="glint" style={{ animationDelay: `${-seed * 0.7}s` }} />;
    case 'silverDrill':
      return <>{[[-16, 2], [20, 8], [6, 13]].map(([dx, dy], i) => <path key={dx} className="blink" d={`M${a + dx} ${b + dy - 6}l1.6 4.400 4.400 1.600 -4.400 1.600 -1.600 4.400 -1.600 -4.400 -4.400 -1.600 4.400 -1.600z`} fill="#fff" style={{ animationDelay: `${-i * 0.7}s` }} />)}</>;
    case 'moonFactory':
      return <Puffs a={a + 22} b={b - 36} fill="#eaf6f8" />;
    case 'fuelWorks':
      return <Puffs a={a} b={b - 34} fill="#f1edf6" />;
    case 'iceWorks':
      return <Puffs a={at(x + 0.48, y + 0.24, z)[0]} b={at(x + 0.48, y + 0.24, z)[1] - 52} fill="#e6f6fb" />;
    case 'moonHotel':
      return <circle cx={a} cy={b - 60} r={3} fill="#ffd36b" className="blink" style={{ animationDelay: `${-seed * 0.4}s` }} />;
    case 'solarField':
      return <path d={`M${a - 14} ${b - 6}l22 -11`} stroke="#fff" strokeWidth={4} strokeLinecap="round" className="glint" style={{ animationDelay: `${-seed * 0.8}s` }} />;
    case 'heatWell': {
      const [p, q] = at(x + 0.4, y + 0.56, z);
      return <Puffs a={p} b={q - 64} fill="#fff0dc" />;
    }
    case 'steelworks': {
      const [p, q] = at(x + 0.23, y + 0.21, z + 70);
      return <Puffs a={p} b={q} fill="#d9d2dd" />;
    }
    case 'fusionPlant':
      return <circle cx={a} cy={b - 36} r={20} fill="#fff" className="glow" style={{ animationDelay: `${-seed * 0.4}s` }} />;
    case 'fishPond':
      return <path className="flutter" d={`M${a - 12} ${b + 1}q7 -5 14 0q-7 5 -14 0l-5 -4v8z`} fill="#ff8a4c" style={{ animationDelay: `${-seed * 0.6}s` }} />;
    case 'deepDrill': {
      const [p, q] = at(x + 0.42, y + 0.5, z);
      return <g className="drill"><rect x={p - 7} y={q - 52} width={14} height={12} rx={3} fill="#e4572e" /></g>;
    }
    case 'glassForest':
      return <path className="flutter" d={`M${a - 8} ${b - 46}q5 -7 10 0q5 -7 10 0`} fill="none" stroke="#3a2230" strokeWidth={2.4} strokeLinecap="round" style={{ animationDelay: `${-seed * 0.6}s` }} />;
    case 'townSquare':
      return <Puffs a={a} b={b - 26} fill="#d8f2f8" />;
    case 'powerBank':
      return <circle cx={at(x + 0.86, y + 0.86, z + 5)[0]} cy={at(x + 0.86, y + 0.86, z + 5)[1]} r={3} fill="#7fffb0" className="blink" style={{ animationDelay: `${-seed * 0.4}s` }} />;
    case 'heliumMine':
      return <circle cx={a + 10} cy={b - 38} r={10} fill="#bff5e2" className="glow" style={{ animationDelay: `${-seed * 0.4}s` }} />;
    case 'refinery':
      return <Puffs a={a + 39} b={b - 66} fill="#f6d9a8" />;
    case 'steamHouse':
      return <Puffs a={at(x + 0.32, y + 0.4, z + 43)[0]} b={at(x + 0.32, y + 0.4, z + 43)[1] - 18} />;
    case 'glowStove':
      return <Puffs a={a + 23} b={b - 78} fill="#e9d6c6" />;
    case 'mouldShop':
      return <circle cx={at(x + 0.36, y + 0.66, z + 16)[0]} cy={at(x + 0.36, y + 0.66, z + 16)[1]} r={4} fill="#ffb36b" className="blink" style={{ animationDelay: `${-seed * 0.4}s` }} />;
    case 'coolFins':
      return <path d={`M${a - 14} ${b - 22}l18 -9`} stroke="#fff" strokeWidth={4} strokeLinecap="round" className="glint" style={{ animationDelay: `${-seed * 0.8}s` }} />;
    case 'wingTower':
      return <g transform={`translate(${a} ${b - 92})`}><g className="soars" style={{ animationDelay: `${-seed * 1.3}s` }}><g transform="scale(0.72)"><Flyer paint={SUITS[seed % SUITS.length]} /></g></g></g>;
    default:
      return null;
  }
}

/** What people at home let the neighbours see: hearts when they are happy, a small cloud when they are not. */
export function Feeling({ level, x, y, z, n }: { level: string; x: number; y: number; z: number; n: number }) {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  const style = { animationDelay: `${-(n % 5) * 1.3}s` };
  if (level === 'happy') return <path className="heart-up" style={style} d={`M${a + 8} ${b - 44}c-9 -7 -6 -13 -2 -13q2 0 2 3q0 -3 2 -3c4 0 7 6 -2 13z`} fill="#ff7a8a" />;
  if (level === 'content') return null;
  return (
    <g className="cloud" style={style}>
      <path d={`M${a - 17} ${b - 46}a7 7 0 0 1 4 -13a10 10 0 0 1 19 -1a8 8 0 0 1 5 14z`} fill={level === 'miserable' ? '#6b6478' : '#b5aebb'} />
      {level === 'miserable' && <path d={`M${a - 9} ${b - 42}l-2 7M${a} ${b - 42}l-2 7M${a + 8} ${b - 42}l-2 7`} stroke="#9fd0e6" strokeWidth={2.4} strokeLinecap="round" />}
    </g>
  );
}

/** What an emergency looks like in one building, from strength 1 to 3. */
export function Trouble({ look, strength, x, y, z, n }: { look: string; strength: number; x: number; y: number; z: number; n: number }) {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  const late = (i: number) => ({ animationDelay: `${-((n * 3 + i * 5) % 7) * 0.13}s` });
  if (look === 'flames') {
    const spots = [[0, 2, 1], [-20, -2, 0.8], [19, 0, 0.85], [-8, -16, 0.7], [11, -14, 0.75]].slice(0, 1 + 2 * (strength - 1));
    return (
      <g className="nohit">
        <ellipse cx={a} cy={b} rx={34} ry={16} fill="#ff7a2e" opacity={0.18 + 0.1 * strength} />
        {spots.map(([dx, dy, k], i) => (
          <g key={i} transform={`translate(${a + dx} ${b + dy}) scale(${k * (0.7 + 0.22 * strength)})`}>
            <g className="fire" style={late(i)}>
              <path d="M-13 0c-6 -13 4 -18 3 -31c8 4 9 11 8 16c3 -2 4 -5 4 -8c8 7 11 15 7 23c-3 7 -18 8 -22 0z" fill="#e4572e" />
              <path d="M-8 1c-3 -8 3 -11 4 -18c6 5 5 9 5 11c2 -1 2 -2 3 -4c4 5 5 8 2 12c-3 4 -12 4 -14 -1z" fill="#ffb52e" />
              <path d="M-3 2c-2 -5 2 -7 2 -10c4 4 4 7 3 10c-1 2 -4 2 -5 0z" fill="#fff2c9" />
            </g>
          </g>
        ))}
        {strength > 1 && [0, 1, 2].map(i => <circle key={i} className="puff" cx={a + 6} cy={b - 34 - 8 * strength} r={7 + 2 * strength} fill="#4a3a44" style={{ animationDelay: `${-i * 1.1}s` }} />)}
      </g>
    );
  }
  if (look === 'jets') return (
    <g className="nohit">
      {[[-16, -14, -1], [17, -18, 1], [2, -34, 1]].slice(0, strength).map(([dx, dy, way], i) => (
        <g key={i} transform={`translate(${a + dx} ${b + dy}) scale(${way} 1)`}>
          <circle r={4.5} fill="#3a2230" />
          <g className="jet" style={late(i)}><path d="M3 -2L30 -14q8 6 4 16L3 3z" fill="#eafaff" opacity={0.85} /><path d="M4 0L24 -6" stroke="#9fd6e8" strokeWidth={2} strokeLinecap="round" /></g>
        </g>
      ))}
    </g>
  );
  if (look === 'sparks') return (
    <g className="nohit">
      {[[-14, -12], [15, -20], [0, -38], [-22, -30]].slice(0, strength + 1).map(([dx, dy], i) => (
        <path key={i} className="zap" style={late(i)} d={`M${a + dx} ${b + dy}l-7 11h6l-4 11 12 -14h-6l5 -8z`} fill="#fff27a" stroke="#d98a00" strokeWidth={1.6} strokeLinejoin="round" />
      ))}
    </g>
  );
  return (
    <g className="nohit">
      <ellipse cx={a} cy={b + 2} rx={36} ry={16} fill="#6b6478" opacity={0.3} />
      {[[-18, 2], [14, 6], [-4, 10], [24, -4], [-28, -6], [4, -6]].slice(0, 2 * strength).map(([dx, dy], i) => <path key={i} d={`M${a + dx - 7} ${b + dy}l3 -9 8 -2 6 6 -2 6z`} fill={i % 2 ? '#8d8998' : '#a7a3b0'} stroke="#5f5a6c" strokeWidth={1} />)}
      <path d={`M${a - 12} ${b - 30}l6 8 -5 6 8 9`} fill="none" stroke="#3a2230" strokeWidth={2.5} strokeLinejoin="round" />
      {strength > 1 && [0, 1].map(i => <circle key={i} className="puff" cx={a} cy={b - 18} r={9} fill="#d9d5e0" style={{ animationDelay: `${-i * 1.6}s` }} />)}
    </g>
  );
}

/** The fire under a rocket that is flying. */
export const Flame = () => (
  <g className="flame">
    <path d="M-20 4Q0 120 20 4z" fill="#ffb52e" />
    <path d="M-11 4Q0 76 11 4z" fill="#fff2c9" />
  </g>
);

/** When a rocket that lifts off passes each height, in seconds. Its smoke stays there for a while. */
const TRAIL = [[22, 0.81], [55, 1.16], [88, 1.4], [121, 1.59], [154, 1.75], [187, 1.88], [220, 2.0], [253, 2.11], [286, 2.21], [319, 2.29], [352, 2.37], [385, 2.45], [418, 2.52], [451, 2.58], [484, 2.64], [517, 2.69], [550, 2.74]];

/** A rocket on the map that leaves: fire on the ground, dust, and smoke along its way. */
export const Takeoff = ({ dust, lost = false, children }: { dust: string; lost?: boolean; children: ReactNode }) => (
  <>
    <ellipse className="fire-below" rx={58} ry={27} fill="#ffb52e" />
    <GroundCloud fill={dust} />
    {TRAIL.filter(([high]) => !lost || high < 230).map(([high, when], i) => <circle key={high} className="trail" cx={[-5, 4, -2, 6][i % 4]} cy={26 - high} r={15 + ((i * 5) % 4) * 2} fill={dust} style={{ animationDelay: `${when + 0.12}s` }} />)}
    <g className={lost ? 'lift lost' : 'lift'}>{children}</g>
  </>
);

/** Dust or steam that rolls away from the ground. */
export const GroundCloud = ({ fill }: { fill: string }) => (
  <g className="roll">{[[-46, 0, 16], [-24, 6, 20], [4, 8, 22], [30, 5, 18], [50, 0, 14]].map(([x, y, r]) => <ellipse key={x} cx={x} cy={y} rx={r} ry={r * 0.6} fill={fill} />)}</g>
);

/** Bits of coloured paper for the great moments. */
export const Confetti = () => (
  <div className="confetti" aria-hidden="true">
    {Array.from({ length: 28 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, background: SUITS[i % SUITS.length], animationDelay: `${(i % 9) * 0.16}s`, '--x': `${((i * 23) % 60) - 30}px`, '--r': `${200 + ((i * 71) % 500)}deg` } as CSSProperties} />)}
  </div>
);
