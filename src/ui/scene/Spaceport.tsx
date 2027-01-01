// The launch site on Earth: every pad with the rocket that stands on it, and rockets that leave.
import { useEffect, useRef, useState } from 'react';
import { grounded, missionOf, padIsBuilt, satelliteStats, shortMonth, specialOf, type GameState, type Pad, type Painted } from '../../sim';
import { data } from '../data';
import { Box } from './Building';
import { Barrier } from './Crises';
import { at, points } from './iso';
import { Flame, Rover, Takeoff, useStill, walk, Walker, type Step } from './moving';
import { Rocket } from './Rocket';
import { TheirHill } from './Vane';

/** Where each pad stands: the squares of the launch site. */
const SPOTS: [number, number][] = [[1, 1], [3, 1], [1, 3], [3, 3], [5, 1], [5, 3]];
const WIDE = 7;
const DEEP = 5;
const SCALE = 0.46;

const TRAFFIC = new Map<number, Step[]>();
walk(TRAFFIC, [[1, 3], [2, 3], [3, 3], [4, 3], [5, 3], [6, 3]], 'rover', 0, WIDE);
walk(TRAFFIC, [[1, 1], [2, 1], [2, 2], [3, 2]], 'person', 1, WIDE);
walk(TRAFFIC, [[7, 3], [6, 3], [6, 4], [5, 4], [4, 4]], 'person', 2, WIDE);

interface Leaving {
  key: string;
  pad: number;
  rocket: Painted;
  lost: boolean;
}

export const padWork = (pad: Pad): string | null =>
  !pad.job ? null : pad.job.kind === 'mission' ? missionOf(data, pad.job.mission).name : pad.job.kind === 'satellite' ? `Your satellite: ${satelliteStats(data, pad.job.satellite).job.name.toLowerCase()}` : pad.job.kind === 'special' ? specialOf(data, pad.job.special).name : pad.job.what;

/** Notices the rockets that left their pads since the last look. */
export function useLeaving(s: GameState): Leaving[] {
  const before = useRef(s);
  const [list, setList] = useState<Leaving[]>([]);
  useEffect(() => {
    const old = before.current;
    before.current = s;
    if (s.month !== old.month + 1) return;
    const fresh: Leaving[] = [];
    old.pads.forEach((p, i) => {
      if (!p.job || p.job.endsMonth > s.month) return;
      const { rocket } = p.job;
      fresh.push({ key: `${s.month}.${p.id}`, pad: i, rocket, lost: s.news.some(n => n.month === s.month && n.title === `${rocket.name} was lost`) });
    });
    if (fresh.length === 0) return;
    setList(l => [...l, ...fresh]);
    setTimeout(() => setList(l => l.filter(x => !fresh.includes(x))), 4600);
  }, [s]);
  return list;
}

export function Spaceport({ game: s, leaving, choose }: { game: GameState; leaving: Leaving[]; choose: () => void }) {
  const still = useStill();
  const width = ((WIDE + DEEP) * 106) / 2;
  const height = ((WIDE + DEEP) * 55) / 2;
  const squares = Array.from({ length: WIDE * DEEP }, (_, i) => [i % WIDE, Math.floor(i / WIDE)] as [number, number]).sort((a, b) => a[0] + a[1] - b[0] - b[1] || a[0] - b[0]);
  return (
    <svg className={leaving.length > 0 ? 'map spaceport trembles' : 'map spaceport'} viewBox={`${(-DEEP * 106) / 2 - 6} -150 ${width + 12} ${height + 206}`} role="group" aria-label="The launch site on Earth">
      <g className="clouds">{[[-150, -96, 1], [120, -124, 0.8], [330, -70, 1.15]].map(([x, y, k]) => <g key={x} transform={`translate(${x} ${y}) scale(${k})`} fill="#fff" opacity={0.75}><ellipse rx={52} ry={15} /><ellipse cx={-14} cy={-11} rx={26} ry={15} /><ellipse cx={18} cy={-8} rx={22} ry={12} /></g>)}</g>
      <TheirHill game={s} />
      {squares.map(([x, y]) => {
        const n = SPOTS.findIndex(p => p[0] === x && p[1] === y);
        const pad = s.pads[n];
        const sea = y === DEEP - 1;
        const road = !sea && (y === 2 || x === 0);
        const top = sea ? ['#5bb8d4', '#53b1ce'][x % 2] : road ? '#d9cfc2' : ['#8fc07a', '#89ba73', '#95c681'][(x * 5 + y * 3) % 3];
        const [a, b] = at(x + 0.5, y + 0.5);
        const work = pad && padWork(pad);
        return (
          <g key={`${x}.${y}`}>
            <Box x={x} y={y} w={1} d={1} z={sea ? -52 : -46} h={46} c={sea ? [top, '#3f9dbd', '#358aa8'] : [top, '#6b8f58', '#5a7c49']} />
            {sea && x % 2 === 0 && <path className="glint" style={{ animationDelay: `${-x}s` }} d={`M${a - 22} ${b + 6}q8 -6 16 0t16 0`} fill="none" stroke="#dff3f8" strokeWidth={3} strokeLinecap="round" />}
            {pad && (
              <g className="tile can" role="button" tabIndex={0} aria-label={`Pad ${pad.id}: ${work ?? (padIsBuilt(s, pad) ? 'free' : 'being built')}`} onClick={choose} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(); } }}>
                <title>{`Pad ${pad.id}: ${work ?? (padIsBuilt(s, pad) ? 'free' : `ready in ${shortMonth(data, pad.readyMonth)}`)}`}</title>
                <polygon points={points([at(x + 0.02, y + 0.02), at(x + 0.98, y + 0.02), at(x + 0.98, y + 0.98), at(x + 0.02, y + 0.98)])} fill="#cfc6bd" />
                <ellipse cx={a} cy={b} rx={38} ry={19} fill={padIsBuilt(s, pad) ? '#eee7de' : '#b8a99b'} />
                <ellipse cx={a} cy={b} rx={29} ry={14} fill="none" stroke={pad.job ? '#e4572e' : '#8fc07a'} strokeWidth={4} />
                {pad.job ? <Standing key={pad.job.signed} s={s} pad={pad} a={a} b={b} /> : (
                  <text x={a} y={b + 6} textAnchor="middle" fontSize={17} fontWeight={800} fill="#5b4a50">{padIsBuilt(s, pad) ? pad.id : '…'}</text>
                )}
              </g>
            )}
            {pad && grounded(s) && <Barrier x={a} y={b + 14} />}
            {!pad && n >= 0 && n < data.settings.pads.most && <polygon points={points([at(x + 0.08, y + 0.08), at(x + 0.92, y + 0.08), at(x + 0.92, y + 0.92), at(x + 0.08, y + 0.92)])} fill="none" stroke="#fff" strokeWidth={3} strokeDasharray="8 8" opacity={0.55} />}
            {!still && leaving.filter(l => l.pad === n && n >= 0).map(l => (
              <g key={l.key} transform={`translate(${a} ${b + 2})`} className="nohit">
                <Takeoff dust="#fffaf4" lost={l.lost}><g transform={`scale(${SCALE})`}><g transform="scale(1 1.35)"><Flame /></g><Rocket parts={l.rocket.build} paint={l.rocket.paint} /></g></Takeoff>
                {l.lost && <g className="burst" transform="translate(0 -210)"><circle r={34} fill="#ffb52e" /><circle r={20} fill="#fff2c9" />{[[-34, 8], [28, -20], [10, 34], [-20, -30]].map(([dx, dy]) => <circle key={dx} cx={dx} cy={dy} r={13} fill="#8a7a78" />)}</g>}
              </g>
            ))}
            {x === 0 && y === 0 && <Hangar />}
            {x === 6 && y === 0 && <Tower />}
            {x === 0 && y === 3 && <g transform={`translate(${a} ${b})`}><Rover paint="#ffe08a" /></g>}
            {!sea && !road && n < 0 && (x + y) % 2 === 1 && (x < 6 || y > 0) && <Trees a={a} b={b} />}
            {!still && (TRAFFIC.get(x + y * WIDE) ?? []).map(step => <Walker key={step.key} step={step} />)}
          </g>
        );
      })}
      {s.pads.map((pad, n) => {
        if (!pad.job) return null;
        const [a, b] = at(SPOTS[n][0] + 0.5, SPOTS[n][1] + 0.5);
        return (
          <g key={pad.id} transform={`translate(${a + 32} ${b + 8})`} className="nohit">
            <circle r={13} fill="#fffaf4" stroke="#e4572e" strokeWidth={3} />
            <text y={5} textAnchor="middle" fontSize={14} fontWeight={800} fill="#3a2230">{pad.job.endsMonth - s.month}</text>
          </g>
        );
      })}
    </svg>
  );
}

/** A rocket on its pad, with its tower. It steams in its last month. */
function Standing({ s, pad, a, b }: { s: GameState; pad: Pad; a: number; b: number }) {
  const job = pad.job!;
  const left = job.endsMonth - s.month;
  return (
    <g>
      <path d={`M${a - 27} ${b - 2}v-92M${a - 19} ${b + 2}v-92M${a - 27} ${b - 20}l8 6M${a - 27} ${b - 40}l8 6M${a - 27} ${b - 60}l8 6M${a - 27} ${b - 80}l8 6M${a - 19} ${b - 62}h10`} stroke="#c9503a" strokeWidth={3} fill="none" />
      <g transform={`translate(${a + 3} ${b + 2}) scale(${SCALE})`}><Rocket parts={job.rocket.build} paint={job.rocket.paint} /></g>
      {left <= 1 && [0, 1, 2].map(i => <circle key={i} className="puff" cx={a + 12} cy={b - 6} r={7} fill="#fff" style={{ animationDelay: `${-i * 1.2}s` }} />)}
    </g>
  );
}

function Hangar() {
  return (
    <>
      <Box x={0.1} y={0.14} w={0.8} d={0.72} z={0} h={44} c={['#fffaf4', '#e6d6c6', '#cfbba8']} />
      <polygon points={points([at(0.22, 0.86), at(0.78, 0.86), at(0.78, 0.86, 34), at(0.22, 0.86, 34)])} fill="#1f8a9c" />
      <polygon points={points([at(0.1, 0.86, 44), at(0.9, 0.86, 44), at(0.9, 0.86, 38), at(0.1, 0.86, 38)])} fill="#e4572e" />
    </>
  );
}

function Tower() {
  const [a, b] = at(6.5, 0.5);
  return (
    <>
      <Box x={6.36} y={0.36} w={0.28} d={0.28} z={0} h={62} c={['#fffaf4', '#e6d6c6', '#cfbba8']} />
      <Box x={6.28} y={0.28} w={0.44} d={0.44} z={62} h={16} c={['#e4572e', '#69c3dd', '#4fa9c4']} />
      <circle cx={a} cy={b - 92} r={3.4} fill="#ff6a4d" className="blink" />
    </>
  );
}

const Trees = ({ a, b }: { a: number; b: number }) => (
  <>{[[-16, 2, 1], [10, -4, 0.8], [14, 8, 1.1]].map(([x, y, k]) => <g key={x} transform={`translate(${a + x} ${b + y}) scale(${k})`}><path d="M-2 0h4v-7h-4z" fill="#8a5a3c" /><path d="M0 -32l11 26h-22z" fill="#4c8a3c" /><path d="M0 -32l11 26H0z" fill="#3f7731" /></g>)}</>
);
