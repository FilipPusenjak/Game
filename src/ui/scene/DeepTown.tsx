// A town dug into the ice, seen from the side like a slice: the open sky at the top, rooms in the ice, and the dark sea below.
import { useMemo, useState, type ReactNode } from 'react';
import {
  bodyOf, builtOn, canMelt, cargoOf, crisisHere, crisisOf, depthAt, digsAlone, diveSpots, docksAt, drillsDo, emergencyOf, finished, isMeasured, isSolid, radiationOn, rulesFor,
  threatened, townName, usualWorth, warmth, whyNotPlace, workAt, worldOf, type Colony, type Dive, type SeaSpot, type World,
} from '../../sim';
import { data } from '../data';
import { at } from './iso';
import { Building } from './Building';
import { CrisisSky } from './Crises';
import { Sub } from './DeepBuildings';
import { Alive, Feeling, Flame, GroundCloud, Person, Trouble, useStill } from './moving';
import { Rocket } from './Rocket';
import { LampGarden } from './Projects';
import { SkyLine } from './Traffic';
import { TheirDomes } from './Vane';
import { BADGE, useNew, whyIdle, type MapProps } from './WorldMap';

/** One room, and one square of the sea. Rooms are wider where there is space for them. */
const ROOM = 112;
const wider = () => (matchMedia('(min-width: 821px)').matches ? 136 : ROOM);
const H = 92;
const S = 58;
const SKY = 64;
const RULER = 62;
/** A building is a little smaller than on other worlds, because it stands in a room. */
const SIZE = 0.84;
const INK = '#3a2230';

interface Ice { face: string; line: string; room: string; floor: string }
const ICE: Record<string, Ice> = {
  icePlain: { face: '#b9dcea', line: '#dff2f8', room: '#eef7fa', floor: '#cfe4ec' },
  iceSalt: { face: '#d9b3ad', line: '#c07a72', room: '#f7e3dd', floor: '#e6c4bb' },
  iceClear: { face: '#8fcbe6', line: '#d9f4ff', room: '#dff5fd', floor: '#b4dcec' },
  iceOld: { face: '#a9bfd0', line: '#6f8aa3', room: '#e3e9f0', floor: '#c3cfdb' },
  iceWarm: { face: '#a5d8cf', line: '#e2fbf4', room: '#e2f6ef', floor: '#bfe2d8' },
};
const kindOfRoom = (world: World, ground: string) => world.ice!.kinds.find(k => k.becomes === ground || k.id === ground)?.id ?? 'icePlain';
const part = (c: string, i: number) => parseInt(c.slice(1 + 2 * i, 3 + 2 * i), 16);
const mix = (a: string, b: string, t: number) => `#${[0, 1, 2].map(i => Math.round(part(a, i) + (part(b, i) - part(a, i)) * t).toString(16).padStart(2, '0')).join('')}`;
/** Daylight ends a few metres down. */
const SHADE = [0, 0.04, 0.14, 0.28, 0.4, 0.5, 0.58];
const deeper = (c: string, level: number) => mix(c, '#20406a', SHADE[Math.min(SHADE.length - 1, Math.floor(level))]);

/** Radiation as a colour, from red at the top to green far below. */
export const radiationColour = (n: number, safe: number): string => (n > safe * 3 ? '#c22f1c' : n > safe * 1.5 ? '#d9731c' : n > safe * 0.6 ? '#c79a1c' : '#3f8a3a');

/** What the ice looks like on one square. */
function Marks({ kind, n, level }: { kind: string; n: number; level: number }): ReactNode {
  const c = deeper(ICE[kind].line, level);
  const k = (n * 37) % 11;
  if (kind === 'iceSalt') return <path d={`M${8 + k} 0q14 24 2 44t10 48M${58 - k} 0q-10 30 6 52t-4 40M${92 - k} 6q8 26 -6 42t4 40`} fill="none" stroke={c} strokeWidth={4.5} strokeLinecap="round" opacity={0.5} />;
  if (kind === 'iceClear') return <><path d={`M${20 + k} 12l22 -6 -8 30zM${66 + k} 44l26 8 -18 20zM${14 + k} 58l16 4 -6 18z`} fill={c} opacity={0.42} /><path d={`M${52 + k} 10l16 24M${30 - k} 46l12 20`} stroke="#fff" strokeWidth={2.5} strokeLinecap="round" opacity={0.5} /></>;
  if (kind === 'iceOld') return <path d={[9, 21, 30, 44, 52, 66, 80].map((y, i) => `M0 ${y}q28 ${i % 2 ? 5 : -5} 56 0t56 0`).join('')} fill="none" stroke={c} strokeWidth={2.4} opacity={0.6} />;
  if (kind === 'iceWarm') return <>{[[16, 20, 5], [44, 62, 7], [84, 26, 6], [66, 48, 4], [96, 72, 5], [24, 76, 4]].map(([x, y, r], i) => <circle key={i} cx={x + ((k + i) % 5) - 2} cy={y} r={r} fill={c} opacity={0.5} />)}</>;
  return <path d={`M${14 + k * 2} 22l18 -6M${60 + k} 58l22 -8M${30 + k} 74l12 -4M${84 - k} 20l10 -3`} stroke={c} strokeWidth={3.4} strokeLinecap="round" opacity={0.8} />;
}

/** A square of ice that is being melted, as far as the drill has come. */
const Melting = ({ share, still }: { share: number; still: boolean }) => (
  <g className="nohit">
    <path d={`M${56 - 40 * share} 84v${-26 - 30 * share}q0 -20 20 -20h${80 * share - 40 > 0 ? 80 * share - 40 : 0}q20 0 20 20v${26 + 30 * share}z`} fill="#dff3fa" opacity={0.9} />
    {!still && [0, 1, 2].map(i => <circle key={i} className="puff" cx={48 + i * 9} cy={52} r={8} fill="#f4fbfd" style={{ animationDelay: `${-i * 1.1}s` }} />)}
  </g>
);

/** What a submarine found on one square of the sea. */
function InTheDark({ x, closed }: { x: SeaSpot; closed: boolean }): ReactNode {
  if (x.far === 0) return (
    <g>
      <path d="M0 58l18 -5 10 -2 14 -32 9 2 4 12 6 -16 10 1 9 28 12 6 20 6z" fill="#2b2030" /><path d="M42 19l9 2 -2 30 -18 4zM61 17l10 1 4 30 -13 5z" fill="#4a3444" />
      <ellipse cx={46} cy={20} rx={5.5} ry={2.6} fill="#ffb04a" /><ellipse cx={66} cy={17.500} rx={5.5} ry={2.6} fill="#ffb04a" />
      {[0, 1, 2].map(i => <circle key={i} className="warm-puff" cx={i % 2 ? 66 : 46} cy={12} r={5.5} fill="#8a6a72" style={{ animationDelay: `${-i * 1.3}s` }} />)}
      {closed && <g transform="translate(92 40)"><circle r={10} fill="#eafaff" /><path d="M-5 0l4 4 7 -8" fill="none" stroke="#1f6f5a" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" /></g>}
    </g>
  );
  switch (x.kind) {
    case 'iceForest': return <path d="M8 0l6 34 7 -34zM26 0l8 46 9 -46zM52 0l5 26 7 -26zM70 0l8 42 9 -42zM94 0l5 24 6 -24z" fill="#bfe6f4" opacity={0.85} />;
    case 'saltFall': return <><path d="M44 0q8 20 2 34t4 24h12q4 -12 0 -26t6 -32z" fill="#dff3fa" opacity={0.75} /><path d="M50 4q4 18 1 30t3 20" fill="none" stroke="#fff" strokeWidth={2.5} /></>;
    case 'stoneGarden': return <>{[[14, 52, 9], [34, 54, 7], [54, 51, 10], [76, 54, 8], [96, 52, 9], [44, 46, 5], [86, 46, 5]].map(([a, b, r]) => <g key={a}><ellipse cx={a} cy={b} rx={r} ry={r * 0.8} fill="#4a4256" /><path d={`M${a - r * 0.5} ${b - r * 0.3}a${r * 0.6} ${r * 0.5} 0 0 1 ${r * 0.6} ${-r * 0.3}`} stroke="#8d86a4" strokeWidth={1.8} fill="none" strokeLinecap="round" /></g>)}</>;
    case 'deepTrench': return <><path d="M0 40l34 4 10 14h24l8 -12 36 -6v18H0z" fill="#241f33" /><path d="M40 44l8 14h16l8 -14q-16 6 -32 0z" fill="#03060d" /></>;
    case 'oldProbe': return <g transform="translate(56 38) rotate(-14)"><path d="M-20 -8h24a8 8 0 0 1 0 16h-24z" fill="#cfd6dc" /><path d="M-20 -8v16h-7v-16z" fill="#8d97a3" /><path d="M-4 -8v-16" stroke="#8d97a3" strokeWidth={2.5} /><path d="M-4 -24h15v9h-15z" fill="#e4572e" /><circle cx={4} r={3.4} fill={INK} /></g>;
    case 'hummingWater': return <>{[9, 18, 27].map(r => <ellipse key={r} className="hums" cx={56} cy={29} rx={r * 1.5} ry={r} fill="none" stroke="#9fd6e8" strokeWidth={2.4} style={{ animationDelay: `${r * 0.05}s` }} />)}</>;
    default: return null;
  }
}

/** Where a submarine is now, between its dock and the place it goes to. Half of the time it is on its way home. */
function onTheWay(c: Colony, world: World, d: Dive, month: number, W: number): { x: number; y: number; home: boolean } {
  const dock = c.machines.find(m => m.id === d.from);
  const { wide, deep } = world.map;
  const from = { x: (((dock?.spot ?? 0) % wide) + 0.5) * W, y: deep * H + 14 };
  const to = { x: ((d.spot % wide) + 0.5) * W, y: deep * H + (Math.floor(d.spot / wide) + 0.5) * S };
  const part = Math.min(1, Math.max(0.15, (month - d.left + 0.5) / Math.max(1, d.back - d.left)));
  const t = part < 0.5 ? part * 2 : 2 - part * 2;
  return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t, home: part >= 0.5 };
}

export const Jupiter = ({ x, y, r }: { x: number; y: number; r: number }) => (
  <g className="nohit">
    <clipPath id="jupiter"><circle cx={x} cy={y} r={r} /></clipPath>
    <circle cx={x} cy={y} r={r + 9} fill="#f0c9a0" opacity={0.14} />
    <g clipPath="url(#jupiter)">
      <circle cx={x} cy={y} r={r} fill="#efd2ae" />
      {[[-0.72, 0.16, '#d9a77a'], [-0.4, 0.2, '#c98a5e'], [-0.06, 0.1, '#e6bb8e'], [0.16, 0.24, '#bf7c55'], [0.56, 0.14, '#d9a77a'], [0.82, 0.12, '#c99a72']].map(([dy, h, c]) => <path key={dy as number} d={`M${x - r} ${y + r * (dy as number)}q${r * 0.5} ${r * 0.07} ${r} 0t${r} 0v${r * (h as number)}q${-r * 0.5} ${r * 0.07} ${-r} 0t${-r} 0z`} fill={c as string} />)}
      <ellipse cx={x - r * 0.3} cy={y + r * 0.32} rx={r * 0.21} ry={r * 0.12} fill="#b04a33" /><ellipse cx={x - r * 0.3} cy={y + r * 0.31} rx={r * 0.13} ry={r * 0.06} fill="#d4705a" />
      <path d={`M${x + r * 0.2} ${y - r}a${r} ${r} 0 0 1 0 ${2 * r}a${r * 1.25} ${r * 1.15} 0 0 0 0 ${-2 * r}z`} fill="#1a1230" opacity={0.42} />
    </g>
  </g>
);

interface Props extends MapProps {
  /** a tap on solid ice: the drills should go there, or not any more */
  onMelt: (spot: number) => void;
  /** the square of the sea that is chosen */
  sea: number | null;
  onSea: (spot: number) => void;
}

export function DeepTown({ game, world: plain, idle, placing, chosen, onChoose, onMelt, sea: picked, onSea }: Props) {
  const still = useStill();
  const [W] = useState(wider);
  const [over, setOver] = useState<number | null>(null);
  const c = game.colonies[plain.id];
  const world = useMemo(() => worldOf(rulesFor(data, game, plain.id), plain.id), [game.science, c.ice, c.people, plain]);
  const { wide, deep } = world.map;
  const ice = c.ice!;
  const sea = c.sea!;
  const rules = world.ice!;
  const width = wide * W;
  const floor = deep * H;
  const bottom = floor + world.sea!.deep * S;
  const lived = c.people > 0;
  const standsOn = new Map(c.machines.filter(m => m.spot !== null).map(m => [m.spot!, m]));
  const fresh = useNew(world.id, c.machines);
  const open = (i: number) => c.map[i] !== undefined && !isSolid(world, c, i);
  const worth = useMemo(() => {
    if (!placing) return null;
    const others = { ...c, machines: c.machines.filter(m => m.id !== placing.machine) };
    return c.map.map((_, i) => (whyNotPlace(data, world, c, placing.machine, i) ? null : usualWorth(data, world, others, placing.cargo, i)));
  }, [placing, c, world]);
  const alarm = game.alarm?.world === world.id ? game.alarm : null;
  const reach = useMemo(() => (alarm ? threatened(data, alarm, builtOn(data, game, world.id)) : new Map<number, number>()), [alarm]);
  const rate = drillsDo(data, c);
  const meltable = new Set(lived && rate > 0 && !placing && !alarm ? canMelt(world, c) : []);
  const ghostAt = placing ? (over !== null && over < c.map.length && worth?.[over] !== null ? over : chosen) : null;
  const storm = ice.storm && game.month >= ice.storm.starts;
  const crisis = lived ? crisisHere(game) : null;
  const docks = docksAt(data, c, game.month);
  const allDocks = c.machines.filter(m => m.spot !== null && cargoOf(data, m.cargo).dives);
  // Anything that a dock could ever reach can be looked at. Places for the next dive are marked.
  const near = new Set(lived ? allDocks.flatMap(m => diveSpots(world, c, m)) : []);
  const closed = world.sea!.closed > 0;
  const alive = sea.step >= 3;
  const garden = finished(data, game).some(p => p.id === 'lampGarden');

  /** the longest shaft, where the lift runs */
  const shaft = useMemo(() => {
    let best: [number, number, number] = [0, 0, 0];
    for (let x = 0; x < wide; x++) {
      let from = -1;
      for (let y = 1; y <= deep; y++) {
        if (y < deep && open(y * wide + x)) { if (from < 0) from = y; continue; }
        if (from >= 0 && y - 1 - from > best[2] - best[1]) best = [x, from, y - 1];
        from = -1;
      }
    }
    return best[2] > best[1] ? best : null;
  }, [c.map]);

  /** Everything inside one square: its building, a warning, a crowd, a flame. Buildings are drawn for a floor that is seen from above. */
  const [mx, my] = at(0.5, 0.5, 0);
  const inRoom = (i: number, draw: ReactNode, size = SIZE) => <g transform={`translate(${(i % wide) * W + W / 2} ${depthAt(world, i) * H + H - 31}) scale(${size}) translate(${-mx} ${-my})`}>{draw}</g>;

  const room = (i: number) => {
    const [x, y] = [(i % wide) * W, depthAt(world, i) * H];
    const level = depthAt(world, i);
    const look = ICE[kindOfRoom(world, c.map[i])];
    const dark = i < ice.above;
    const f = y + H - 8;
    return (
      <g key={i}>
        <path d={`M${x + 5} ${f}V${y + 36}q0 -28 30 -28h${W - 70}q30 0 30 28V${f}z`} fill={dark ? mix(look.room, '#1b2a4a', 0.72) : mix(look.room, '#ffdf9e', 0.16 + level * 0.05)} />
        <path d={`M${x + 5} ${f}l13 -29h${W - 36}l13 29z`} fill={dark ? mix(look.floor, '#1b2a4a', 0.72) : mix(look.floor, '#e0a860', 0.1 + level * 0.03)} />
        {kindOfRoom(world, c.map[i]) === 'iceOld' && <path d={`M${x + 12} ${y + 30}q40 -6 88 0M${x + 10} ${y + 42}q44 5 92 0M${x + 12} ${y + 52}q44 -5 88 0`} stroke="#8ea5ba" strokeWidth={1.800} fill="none" opacity={0.7} />}
        {kindOfRoom(world, c.map[i]) === 'iceWarm' && [24, 56, 86].map(u => <path key={u} d={`M${x + u} ${y + 14}q4 7 0 11q-4 -4 0 -11z`} fill="#7cc7d8" />)}
        {!dark && <circle cx={x + 24} cy={y + 24} r={4} fill="#fff3b0" />}
      </g>
    );
  };
  /** Passages between rooms, drawn before the rooms themselves. */
  const passages = (i: number) => {
    const [x, y] = [(i % wide) * W, depthAt(world, i) * H];
    const level = depthAt(world, i);
    if (level === 0 || !open(i)) return null;
    const warm = i < ice.above ? '#31466a' : mix(ICE[kindOfRoom(world, c.map[i])].room, '#e0a860', 0.25);
    return (
      <g key={i}>
        {i % wide < wide - 1 && open(i + 1) && <path d={`M${x + W - 14} ${y + H - 8}v-30q0 -14 14 -14t14 14v30z`} fill={warm} />}
        {open(i - wide) && <path d={`M${x + W - 32} ${y - 9}h18v32h-18z`} fill={warm} />}
      </g>
    );
  };

  const tile = (i: number) => {
    const level = depthAt(world, i);
    const [x, y] = [(i % wide) * W, level * H];
    const kind = c.map[i];
    const solid = !open(i);
    const m = standsOn.get(i);
    const why = m && idle.get(m.id);
    const value = worth?.[i];
    const bad = alarm?.at[i];
    const waits = ice.queue.indexOf(i);
    const digs = solid && !alarm && !placing && (meltable.has(i) || waits >= 0);
    const can = alarm ? !!bad : placing ? value !== null : !!m || digs;
    const ground = data.terrain.find(t => t.id === kind)!;
    const months = rate > 0 ? Math.max(1, Math.ceil((workAt(world, c, i) - (waits === 0 ? ice.done : 0)) / rate)) : 0;
    const name = m ? cargoOf(data, m.cargo).name : ground.name;
    const say = digs ? `${name}, ${waits >= 0 ? `number ${waits + 1} for the drills. Tap to leave it` : 'melt it'}, ${months} ${months === 1 ? 'month' : 'months'}` : name;
    const act = () => (digs ? onMelt(i) : can && onChoose(i));
    const box = `M${x + 3} ${y + H - 5}V${y + 34}q0 -30 32 -30h${W - 70}q32 0 32 30V${y + H - 5}z`;
    return (
      <g
        key={i}
        className={can ? 'tile can' : 'tile'}
        role={can ? 'button' : undefined}
        tabIndex={can ? 0 : undefined}
        aria-label={can ? `${say}, ${rules.levels[level].name}, place ${(i % wide) + 1}${bad ? `, strength ${bad.strength}${bad.trapped ? `, ${bad.trapped} inside` : ''}` : why ? `, ${whyIdle(why, m?.cargo, c)}` : ''}` : undefined}
        onPointerEnter={() => setOver(i)}
        onClick={act}
        onKeyDown={e => { if (can && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); act(); } }}
      >
        <title>{why ? `${name}: ${whyIdle(why, m?.cargo, c)}` : digs ? say : name}</title>
        {/* Something to tap on. */}
        <rect x={x} y={level === 0 ? y + 4 : y} width={W} height={H} fill="#fff" opacity={0} />
        {digs && waits < 0 && !digsAlone(game, world.id) && (
          <g className="hint"><path d={box} fill="#fff" fillOpacity={0.1} stroke="#fff" strokeOpacity={0.7} strokeWidth={2} strokeDasharray="2 9" strokeLinecap="round" /><text className="howlong" x={x + W / 2} y={y + 56} textAnchor="middle" fontSize={19} fontWeight={800} fill="#fff" stroke="#20406a" strokeWidth={4} paintOrder="stroke">{months}<tspan fontSize={13}> mo</tspan></text></g>
        )}
        {waits >= 0 && (
          <g>
            <g transform={`translate(${x + (W - ROOM) / 2} ${y})`}><Melting share={waits === 0 ? Math.min(1, ice.done / Math.max(0.1, workAt(world, c, i))) : 0} still={still || waits > 0} /></g>
            <path d={box} fill="none" stroke="#ff8a3c" strokeWidth={3.4} strokeDasharray={waits === 0 ? undefined : '8 7'} strokeLinecap="round" />
            <circle cx={x + 24} cy={y + 24} r={12} fill="#ff8a3c" stroke="#fffaf4" strokeWidth={2.4} /><text x={x + 24} y={y + 29.5} textAnchor="middle" fontSize={15} fontWeight={800} fill="#3a1410">{waits + 1}</text>
            <text x={x + W / 2} y={y + 56} textAnchor="middle" fontSize={19} fontWeight={800} fill="#fff" stroke="#7a3410" strokeWidth={4} paintOrder="stroke">{months}<tspan fontSize={13}> mo</tspan></text>
          </g>
        )}
        {kind === 'landingSite' && (
          <>
            <ellipse cx={x + W / 2} cy={y + H - 14} rx={44} ry={13} fill="#f4e6da" /><ellipse cx={x + W / 2} cy={y + H - 14} rx={32} ry={9} fill="none" stroke="#e4572e" strokeWidth={4} />
            {c.parked && (
              <g key={c.parked.landed} transform={`translate(${x + W / 2} ${y + H - 12})`}>
                {!still && game.month - c.parked.landed <= 1 ? <><g className="lands"><g transform="scale(0.36)"><Flame /><Rocket parts={c.parked.build} paint={c.parked.paint} /></g></g><GroundCloud fill="#e6f6fb" /></> : <g transform="scale(0.36)"><Rocket parts={c.parked.build} paint={c.parked.paint} /></g>}
              </g>
            )}
          </>
        )}
        {value !== null && value !== undefined && <path d={box} className={`spot ${value > 0.05 ? 'good' : value < -0.05 ? 'poor' : 'fine'}`} />}
        {chosen === i && <path d={box} className="chosen" />}
        {m && m.id !== placing?.machine && (
          <g className={fresh.has(m.id) ? 'pops' : undefined} style={fresh.has(m.id) ? { transformOrigin: `${x + W / 2}px ${y + H - 12}px` } : undefined} opacity={why === 'broken' || why === 'noPower' ? 0.62 : 1}>
            {inRoom(i, <><Building kind={m.cargo} x={0} y={0} z={0} />{!why && !still && <Alive kind={m.cargo} x={0} y={0} z={0} />}{!alarm && !!cargoOf(data, m.cargo).beds && lived && <Feeling level={c.level} x={0} y={0} z={0} n={i} />}</>)}
          </g>
        )}
        {ghostAt === i && placing && <g opacity={0.8}>{inRoom(i, <Building kind={placing.cargo} x={0} y={0} z={0} />)}</g>}
        {bad && inRoom(i, <Trouble look={emergencyOf(data, alarm!.id).look} strength={bad.strength} x={0} y={0} z={0} n={i} />)}
        {!alarm && why && why !== 'spare' && (
          <g transform={`translate(${x + W - 22} ${y + 24})`}><circle r={12} fill={BADGE[why].fill} stroke="#fffaf4" strokeWidth={2.5} /><text y={5} textAnchor="middle" fontSize={15} fontWeight={800} fill="#fff">{BADGE[why].mark}</text></g>
        )}
      </g>
    );
  };

  /** Somebody walks up and down in front of the buildings that have people in them. */
  const walkers = lived && !alarm ? [...standsOn.values()].filter(m => depthAt(world, m.spot!) > 0 && m.spot! >= ice.above && (cargoOf(data, m.cargo).workers || cargoOf(data, m.cargo).beds)).slice(0, Math.min(14, Math.ceil(c.people / 2))) : [];

  const water = (i: number) => {
    const s = sea.spots[i];
    const [x, y] = [(i % wide) * W, floor + Math.floor(i / wide) * S];
    const known = s.seen !== null;
    const warm = isMeasured(world, c, i) ? warmth(world, s) : null;
    const can = lived && !placing && !alarm && (known || near.has(i));
    const going = sea.dives.some(d => d.spot === i);
    const label = known ? `${s.far === 0 ? s.name : world.sea!.water.find(k => k.id === s.kind)!.name}, ${warm} degrees warmer` : 'Nobody has been here';
    return (
      <g
        key={`s${i}`}
        className={can ? 'tile can' : 'tile'}
        role={can ? 'button' : undefined}
        tabIndex={can ? 0 : undefined}
        aria-label={can ? `The sea: ${label}, row ${Math.floor(i / wide) + 1}, place ${(i % wide) + 1}` : undefined}
        onPointerEnter={() => setOver(null)}
        onClick={() => can && onSea(i)}
        onKeyDown={e => { if (can && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onSea(i); } }}
      >
        <title>{label}</title>
        <rect x={x} y={y} width={W} height={S} fill={known ? '#2f86ab' : '#000'} opacity={known ? 0.5 : 0} />
        {known && (s.far <= 2) && <rect x={x} y={y} width={W} height={S} fill="#ff9a4a" opacity={[0.3, 0.17, 0.08][s.far]} />}
        {known && <g transform={`translate(${x} ${y}) scale(${W / ROOM} 1)`}><InTheDark x={s} closed={closed} /></g>}
        {known && alive && s.far <= 1 && (
          <g transform={`translate(${x + (W - ROOM) / 2} ${y})`} className="nohit">{[[14, 20], [30, 40], [84, 16], [98, 34], [72, 46], [52, 8]].slice(0, s.far === 0 ? 6 : 3).map(([a, b], n) => <circle key={n} className="alive" cx={a} cy={b} r={3.2} fill={n % 2 ? '#9ff5d6' : '#c9b4ff'} style={{ animationDelay: `${-n * 0.7 - i * 0.31}s` }} />)}</g>
        )}
        {warm !== null && warm > 0 && s.far !== 0 && <text x={x + W - 7} y={y + S - 8} textAnchor="end" fontSize={15} fontWeight={800} fill="#ffd9a0">+{warm}°</text>}
        {known && s.far === 0 && <text x={x + W / 2} y={y + S - 5} textAnchor="middle" fontSize={12.5} fontWeight={800} fill="#ffe6c2">{s.name}</text>}
        {!known && near.has(i) && !placing && !alarm && <g className={docks.some(d => d.home > 0) ? 'hint' : undefined} opacity={docks.some(d => d.home > 0) ? 1 : 0.45}><rect x={x + 5} y={y + 5} width={W - 10} height={S - 10} rx={12} fill="none" stroke="#9fd6e8" strokeWidth={2} strokeDasharray="4 8" strokeLinecap="round" /><text x={x + W / 2} y={y + S / 2 + 7} textAnchor="middle" fontSize={20} fontWeight={800} fill="#9fd6e8">?</text></g>}
        {going && <circle cx={x + W / 2} cy={y + S / 2} r={6} fill="none" stroke="#ffb52e" strokeWidth={3} />}
        {picked === i && <rect x={x + 2} y={y + 2} width={W - 4} height={S - 4} rx={12} className="chosen" fillOpacity={0.15} />}
      </g>
    );
  };

  // Turbines hang on cables, each in a spring of its own.
  const springs = sea.spots.map((x, i) => ({ x, i })).filter(({ x }) => x.far === 0 && x.seen !== null);
  const turbines = c.machines.filter(m => m.spot !== null && cargoOf(data, m.cargo).springFed);
  const bells = c.machines.filter(m => m.spot !== null && m.cargo === 'glassBell');

  return (
    <svg className={`map slice ${placing ? 'placing' : ''}`} viewBox={`${-RULER} ${-SKY} ${width + RULER + 8} ${bottom + SKY + 10}`} role="group" aria-label={`A slice through ${townName(world)}`} onPointerLeave={() => setOver(null)}>
      <defs>
        <linearGradient id="night" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0f0c22" /><stop offset="1" stopColor="#2a2a52" /></linearGradient>
        <linearGradient id="deepsea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#123a5c" /><stop offset="0.35" stopColor="#0a2238" /><stop offset="1" stopColor="#040a14" /></linearGradient>
        <clipPath id="slice"><rect x={0} y={-SKY} width={width} height={bottom + SKY} rx={26} /></clipPath>
      </defs>
      <g clipPath="url(#slice)">
        {/* ---------- the sky ---------- */}
        <rect x={0} y={-SKY} width={width} height={SKY + H + 20} fill="url(#night)" />
        {Array.from({ length: 34 }, (_, i) => <circle key={i} cx={(i * 211) % width} cy={-SKY + ((i * 67) % (SKY + H - 30))} r={i % 5 === 0 ? 2 : 1.2} fill="#fff" opacity={0.3 + ((i * 7) % 6) * 0.1} />)}
        <Jupiter x={width * 0.79} y={-4} r={118} />
        <g className="nohit"><circle cx={width * 0.56} cy={-40} r={11} fill={storm ? '#ffb52e' : '#e6c65a'} /><circle cx={width * 0.56 - 3} cy={-42} r={3} fill="#c96a2e" /><circle cx={width * 0.56 + 4} cy={-37} r={2.2} fill="#a8502c" />{storm && <path className="blink" d={`M${width * 0.56} ${-51}q-10 -16 -20 -14M${width * 0.56} ${-51}q4 -18 16 -18M${width * 0.56} ${-51}v-12`} stroke="#ff7a2e" strokeWidth={3.5} strokeLinecap="round" fill="none" />}</g>
        <g transform={`translate(${deep * 53 * 1.19} 24) scale(1.19)`}><SkyLine game={game} world={world} /></g>
        {crisis && <CrisisSky art={crisisOf(data, crisis.id).art} middle={width / 2} width={width} height={H} />}
        {/* Hills of ice far away, and who lives on them. */}
        <path d={`M0 ${H - 26}q60 -26 130 -10t150 -14 130 12 150 -16 140 14 150 -12 158 10 160 -8 150 6V${H + 20}H0z`} fill="#7f9fc0" />
        {game.rival.places.includes(bodyOf(world)) && <g transform={`translate(196 ${H - 50}) scale(0.62)`}><TheirDomes /></g>}
        {/* ---------- the ice ---------- */}
        <rect x={0} y={H - 8} width={width} height={floor - H + 8} fill="#b9dcea" />
        {SHADE.slice(1).map((_, k) => <rect key={k} x={0} y={(k + 1) * H} width={width} height={H + 1} fill={deeper(ICE.icePlain.face, k + 1)} />)}
        {c.map.map((kind, i) => {
          // Other kinds of ice are round patches that run into each other.
          const level = depthAt(world, i);
          const id = kindOfRoom(world, kind);
          if (level === 0) return null;
          const [x, y] = [(i % wide) * W, level * H];
          const face = deeper(ICE[id].face, level);
          const same = (k: number) => c.map[k] !== undefined && depthAt(world, k) > 0 && kindOfRoom(world, c.map[k]) === id;
          const [right, down] = [i % wide < wide - 1 && same(i + 1), same(i + wide)];
          return (
            <g key={i}>
              {id !== 'icePlain' && <><rect x={x - 7} y={y - 5} width={W + 14} height={H + 10} rx={34} fill={face} />{right && <rect x={x + W - 34} y={y} width={68} height={H} fill={face} />}{down && <rect x={x} y={y + H - 34} width={W} height={68} fill={deeper(ICE[id].face, level + 0.5)} />}</>}
            </g>
          );
        })}
        {c.map.map((kind, i) => (depthAt(world, i) > 0 && isSolid(world, c, i) ? <g key={i} transform={`translate(${(i % wide) * W} ${depthAt(world, i) * H}) scale(${W / ROOM} 1)`}><Marks kind={kindOfRoom(world, kind)} n={i} level={depthAt(world, i)} /></g> : null))}
        {c.map.map((_, i) => passages(i))}
        {c.map.map((_, i) => (depthAt(world, i) > 0 && open(i) ? room(i) : null))}
        {shaft && (() => {
          const x = shaft[0] * W + W - 23;
          const [from, to] = [shaft[1] * H + H - 12, shaft[2] * H + H - 12];
          return (
            <g className="nohit">
              <path d={`M${x - 6} ${from - 44}V${to}M${x + 6} ${from - 44}V${to}`} stroke="#5b6f8a" strokeWidth={2} opacity={0.75} />
              <g transform={still || !lived ? `translate(${x} ${to})` : undefined}>
                {!still && lived && <animateTransform attributeName="transform" type="translate" dur={`${6 + 3 * (shaft[2] - shaft[1])}s`} repeatCount="indefinite" values={`${x} ${from};${x} ${to};${x} ${to};${x} ${from};${x} ${from}`} keyTimes="0;0.42;0.5;0.92;1" />}
                <path d="M-8 0v-20a4 4 0 0 1 4 -4h8a4 4 0 0 1 4 4v20z" fill="#e4572e" /><path d="M-5 -19h10v9h-10z" fill="#ffe6a8" />
              </g>
            </g>
          );
        })()}
        {/* The ground on top, with snow on it. */}
        <path d={`M0 ${H - 8}${`q${W / 2} -8 ${W} 0`.repeat(wide)}V${H + 10}${`q${-W / 4} 9 ${-W / 2} 0`.repeat(wide * 2)}z`} fill="#eef8fc" />
        {[0, 1, 2, 3, 4, 5, 6, 7, 8].filter(x => c.map[x] === 'europaRidge').map(x => <path key={x} d={`M${x * W - 6} ${H - 6}q20 -20 ${W / 2} -19t${W / 2 + 10} 19z`} fill="#dff0f7" />)}
        {[0, 1, 2, 3, 4, 5, 6, 7, 8].filter(x => c.map[x] === 'iceSpikes').map(x => <g key={x} transform={`translate(${x * W} ${H}) scale(${W / ROOM} 1)`}><path d="M4 2l14 -52 13 52zM26 2l20 -82 20 82zM58 2l15 -60 15 60zM82 2l11 -38 12 38z" fill="#a9cfe2" /><path d="M46 -80l20 82h-22zM73 -58l15 60h-17zM18 -50l13 52h-14z" fill="#7fa9c4" /></g>)}
        {/* ---------- the sea ---------- */}
        <rect x={0} y={floor - 4} width={width} height={bottom - floor + 4} fill="url(#deepsea)" />
        {sea.spots.map((_, i) => water(i))}
        <path d={`M0 ${floor - 9}H${width}V${floor - 1}${Array.from({ length: Math.round(width / 34) }, (_, i) => `q-8 ${[7, 15, 5, 11, 20, 6, 9][i % 7]} -15 ${[6, 14, 4, 10, 19, 5, 8][i % 7]}q-3 ${-[6, 14, 4, 10, 19, 5, 8][i % 7]} -19 ${-[6, 14, 4, 10, 19, 5, 8][i % 7]}`).join('')}H0z`} fill={deeper(ICE.icePlain.face, 6)} />
        {garden && <LampGarden spots={springs.map(({ i }) => [((i % wide) + 0.5) * W, floor + (Math.floor(i / wide) + 1) * S] as [number, number])} />}
        {turbines.slice(0, springs.length).map((m, n) => { const { i } = springs[n]; const [a, b] = [((i % wide) + 0.5) * W + 20, floor + Math.floor(i / wide) * S + 6]; const [p, q] = [((m.spot! % wide) + 0.5) * W, (depthAt(world, m.spot!) + 1) * H - 8]; return <g key={m.id} className="nohit"><path d={`M${p} ${q}C${p} ${(q + b) / 2} ${a} ${(q + b) / 2} ${a} ${b}`} fill="none" stroke="#ffb04a" strokeWidth={2.6} opacity={0.7} /><g transform={`translate(${a} ${b})`}><g className={idle.has(m.id) || still ? undefined : 'spins'}>{[0, 120, 240].map(r => <path key={r} d="M0 0q5 -7 0 -15q-7 6 0 15z" fill="#fffaf4" transform={`rotate(${r})`} />)}</g><circle r={3} fill="#e4572e" /></g></g>; })}
        {bells.map(m => <g key={m.id} className="nohit" transform={`translate(${((m.spot! % wide) + 0.5) * W} ${floor - 4})`}><path d="M-25 0h50q4 40 -25 44q-29 -4 -25 -44z" fill="#9fdcee" opacity={0.5} /><path d="M-18 6q0 22 10 30" stroke="#fff" strokeWidth={3} strokeLinecap="round" fill="none" opacity={0.7} /><path d="M-27 -2h54v6h-54z" fill="#e6a94a" /></g>)}
        {lived && allDocks.map(m => { const d = docks.find(x => x.machine.id === m.id); return d && d.home > 0 ? <g key={m.id} className="nohit" transform={`translate(${((m.spot! % wide) + 0.5) * W} ${floor + 20}) scale(0.72)`}><path d="M0 -14v-22" stroke="#ffb52e" strokeWidth={3} /><g className={still ? undefined : 'floats-a-bit'}><Sub lamp={false} /></g></g> : null; })}
        {sea.dives.map(d => { const p = onTheWay(c, world, d, game.month, W); const left = ((d.spot % wide) + 0.5) * W < (((c.machines.find(m => m.id === d.from)?.spot ?? 0) % wide) + 0.5) * W; return <g key={`${d.from}${d.left}${d.spot}`} className="nohit dives" style={{ transform: `translate(${p.x}px, ${p.y}px)` }}><g transform={`scale(${left !== p.home ? -0.82 : 0.82} 0.82)`}><g className={still ? undefined : 'floats-a-bit'}><Sub /></g></g></g>; })}
        {/* ---------- what stands in the rooms ---------- */}
        {c.map.map((_, i) => tile(i))}
        {walkers.map((m, n) => { const x = (m.spot! % wide) * W; const y = depthAt(world, m.spot!) * H + H - 9; return <g key={m.id} className="nohit" transform={`translate(${x + 18 + ((n * 17) % 20)} ${y})`}><g className={still ? undefined : 'paces'} style={{ animationDelay: `${-n * 1.7}s`, animationDuration: `${7 + (n % 4)}s` }}><Person look={n} /></g></g>; })}
        {ice.above > 0 && <rect className="nohit" x={0} y={H} width={width} height={(ice.above / wide - 1) * H} fill="#101a38" opacity={0.3} />}
        {storm && lived && <g className="nohit rays">{Array.from({ length: 22 }, (_, i) => <path key={i} d={`M${(i * 137) % width} ${-SKY + ((i * 41) % 60)}l-16 ${SKY + H * (i % 3 === 0 ? 1.7 : 1.1)}`} stroke={i % 2 ? '#8ff0b0' : '#d8a0ff'} strokeWidth={3} strokeLinecap="round" style={{ animationDelay: `${-((i * 7) % 11) * 0.23}s` }} />)}</g>}
        {!lived && <rect className="nohit" x={0} y={H} width={width} height={bottom - H} fill="#101a38" opacity={0.24} />}
      </g>
      {/* ---------- how much radiation there is ---------- */}
      <g className="nohit">
        {rules.levels.map((l, y) => {
          const n = Math.round(radiationOn(world, y) * (storm ? rules.storms.times : 1));
          return <g key={l.name} transform={`translate(${-RULER / 2 - 3} ${y * H + H / 2 + (y === 0 ? 14 : 4)})`}><title>{`${l.name}. ${l.under}. Radiation ${n}.`}</title><rect x={-25} y={-15} width={50} height={30} rx={15} fill={radiationColour(n, rules.radiation.safe)} /><text y={6.500} textAnchor="middle" fontSize={18} fontWeight={800} fill="#fff">{n}</text></g>;
        })}
        <g transform={`translate(${-RULER / 2 - 3} 10)`}><circle r={15} fill="#ffcf3a" stroke={INK} strokeWidth={2} />{[0, 120, 240].map(r => <path key={r} d="M0 0L-5.800 -10a11.500 11.500 0 0 1 11.600 0z" fill={INK} transform={`rotate(${r})`} />)}<circle r={3.400} fill="#ffcf3a" /><circle r={2.200} fill={INK} /></g>
      </g>
      {alarm && c.map.map((_, i) => {
        // Drawn last, so no building hides a warning.
        const bad = alarm.at[i];
        const mine = bad && chosen === i;
        if (!bad?.trapped && !reach.has(i) && !mine) return null;
        const [x, y] = [(i % wide) * W, depthAt(world, i) * H];
        return (
          <g key={i} className="nohit">
            {mine && <rect x={x + 3} y={y + 4} width={W - 6} height={H - 9} rx={28} className="picked" />}
            {bad && bad.trapped > 0 && (
              <g transform={`translate(${x + 26} ${y + 20})`}>
                <path d="M-17 -13h34a6 6 0 0 1 6 6v14a6 6 0 0 1 -6 6h-13l-4 7 -4 -7h-13a6 6 0 0 1 -6 -6v-14a6 6 0 0 1 6 -6z" fill="#fffaf4" stroke="#b3261a" strokeWidth={2.5} />
                <circle cx={-9} cy={-4} r={4} fill="#b3261a" /><path d="M-16 8a7 6 0 0 1 14 0z" fill="#b3261a" /><text x={9} y={6} textAnchor="middle" fontSize={17} fontWeight={800} fill="#b3261a">{bad.trapped}</text>
              </g>
            )}
            {reach.has(i) && <g transform={`translate(${x + W / 2} ${y + 22})`}><rect x={-21} y={-12} width={42} height={23} rx={11.5} fill={INK} opacity={0.86} /><text y={5} textAnchor="middle" fontSize={14} fontWeight={800} fill="#ffcf7a">{reach.get(i)}%</text></g>}
          </g>
        );
      })}
    </svg>
  );
}

/** A square of ice or sea on its own, for cards. */
export function IcePicture({ kind, size = 44 }: { kind: string; size?: number }) {
  return <svg className="icepic" width={size} height={(size * H) / ROOM} viewBox={`0 0 ${ROOM} ${H}`} aria-hidden="true"><rect width={ROOM} height={H} rx={20} fill={ICE[kind].face} /><Marks kind={kind} n={3} level={0} /></svg>;
}
export function SeaPicture({ x, size = 92 }: { x: SeaSpot; size?: number }) {
  const known = x.seen !== null;
  return <svg className="icepic" width={size} height={(size * S) / ROOM} viewBox={`0 0 ${ROOM} ${S}`} aria-hidden="true"><rect width={ROOM} height={S} rx={10} fill={known ? '#1f5f80' : '#0a2238'} />{known ? <>{x.far <= 2 && <rect width={ROOM} height={S} rx={10} fill="#ff9a4a" opacity={[0.3, 0.17, 0.08][x.far]} />}<InTheDark x={x} closed={false} /></> : <text x={ROOM / 2} y={S / 2 + 9} textAnchor="middle" fontSize={26} fontWeight={800} fill="#9fd6e8">?</text>}</svg>;
}
