// The map of a world: its ground, the buildings on it, and the squares you can choose.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { bodyOf, builtOn, midSentence, cargoOf, crisisHere, crisisOf, emergencyOf, eventOf, threatened, portOf, skyOf, townName, usualWorth, whyNotPlace, wornNow, type GameState, type Colony, type Machine, type Ship, type Idle, type World } from '../../sim';
import { data } from '../data';
import { at, points, TILE, type Shades } from './iso';
import { LedgeRoad, SkyLine } from './Traffic';
import { Box, Building } from './Building';
import { CloudSea, Keel, Mast, SkyWeather, TownBalloon } from './CloudTown';
import { CrisisSky } from './Crises';
import { Ahead, DawnSky, FLOOR, LandMarks, LightBeam, litShades, Wagon } from './RailTown';
import { Alive, Feeling, Flame, GroundCloud, Takeoff, Trouble, useStill, Walker, walks, type Step } from './moving';
import { GreatWorks, whaleDone } from './Projects';
import { TheirTown } from './Vane';
import { Rocket } from './Rocket';
import { Flooded, GroundMarks, Icy, LakeFront, Puddle, SaturnSky, SHORE, tideNow, tilted, TitanWeather, warmthWith, Warmth, weatherNow } from './ShoreTown';

interface Ground { tops: string[]; sides: [string, string]; high: number }
const LOOK: Record<string, Record<string, Ground>> = {
  mars: {
    openGround: { tops: ['#dc7a4c', '#d87447', '#df8154'], sides: ['#a9482c', '#93391f'], high: 0 },
    highGround: { tops: ['#ea9465', '#e98f5f', '#ec9a6c'], sides: ['#b4512f', '#9c3f22'], high: 34 },
    iceField: { tops: ['#d7f1f4', '#cdecf1', '#dff5f7'], sides: ['#86c3d1', '#6aaabd'], high: -6 },
    metalGround: { tops: ['#b9674f', '#b3624b', '#bd6c54'], sides: ['#8d3b2c', '#7a3022'], high: 8 },
    warmGround: { tops: ['#c9573a', '#c25236', '#d05e40'], sides: ['#8a2f22', '#742619'], high: 2 },
  },
  moon: {
    openGround: { tops: ['#c9c6cf', '#c4c1ca', '#cfccd5'], sides: ['#8f8b99', '#7b7786'], high: 0 },
    highGround: { tops: ['#e3e0e6', '#dedbe2', '#e7e5ea'], sides: ['#a39fad', '#8d8998'], high: 34 },
    metalGround: { tops: ['#a59a9c', '#9f9496', '#aba0a2'], sides: ['#776d72', '#665d63'], high: 6 },
    iceField: { tops: ['#bfe3ee', '#b6dfeb', '#c8e8f1'], sides: ['#7fb2c6', '#6a9db2'], high: -6 },
  },
  ceres: {
    openGround: { tops: ['#8c98a8', '#8693a4', '#929eae'], sides: ['#5f6c7f', '#4f5b6e'], high: 0 },
    highGround: { tops: ['#a9b4c2', '#a3aebd', '#b0bac7'], sides: ['#74829a', '#626f86'], high: 34 },
    metalGround: { tops: ['#857a80', '#7f747b', '#8b8086'], sides: ['#5c525b', '#4c434c'], high: 6 },
    iceField: { tops: ['#d3f1fb', '#c8ecf8', '#dcf5fd'], sides: ['#7dbfd8', '#66a8c4'], high: -6 },
  },
  venusSky: {
    openGround: { tops: ['#f3dfbb', '#efd9b2', '#f6e4c4'], sides: ['#c08a4c', '#a06f38'], high: 0 },
  },
  dawnTrain: {
    openGround: { tops: ['#a89b93', '#a3958d', '#aea199'], sides: ['#756960', '#62574f'], high: 0 },
    dustPlain: { tops: ['#a89b93', '#a3958d', '#aea199'], sides: ['#756960', '#62574f'], high: 0 },
    metalGround: { tops: ['#93675a', '#8d6255', '#996d60'], sides: ['#694439', '#58372e'], high: 9 },
    iceField: { tops: ['#d3f1fb', '#c8ecf8', '#dcf5fd'], sides: ['#7dbfd8', '#66a8c4'], high: -6 },
    glassPlain: { tops: ['#5b6d8a', '#556783', '#617390'], sides: ['#3d4b64', '#323e54'], high: 1 },
    silverCliff: { tops: ['#aeb1c4', '#a8abbe', '#b5b8ca'], sides: ['#7f8299', '#6c6f87'], high: 24 },
    hollowGround: { tops: ['#9fc9de', '#97c3d9', '#a7cfe3'], sides: ['#6793ac', '#567f97'], high: 0 },
    wagon: { tops: ['#a3958d', '#a3958d', '#a3958d'], sides: ['#756960', '#62574f'], high: FLOOR },
    sunWagon: { tops: ['#a3958d', '#a3958d', '#a3958d'], sides: ['#756960', '#62574f'], high: FLOOR },
    landingSite: { tops: ['#a3958d', '#a3958d', '#a3958d'], sides: ['#756960', '#62574f'], high: FLOOR },
  },
  kraken: {
    openGround: { tops: ['#d9b778', '#d4b172', '#debd80'], sides: ['#a67c44', '#8c6433'], high: 0 },
    duneSand: { tops: ['#b58f5f', '#b08a5a', '#bb9566'], sides: ['#87633c', '#70502d'], high: 7 },
    graniteIce: { tops: ['#ece0c6', '#e7dabe', '#f1e6cf'], sides: ['#b9a67f', '#a08d67'], high: 13 },
    shoreLow: { tops: ['#a9855a', '#a58156', '#ae8a5f'], sides: ['#7b5a35', '#674927'], high: -4 },
    shoreHigh: { tops: ['#cba86c', '#c6a367', '#d0ae73'], sides: ['#98713c', '#805c2e'], high: 9 },
  },
};
/** What a landing ship stirs up. */
const DUST: Record<string, string> = { mars: '#f0b48c', moon: '#dedbe2', ceres: '#dcebf3', venusSky: '#fff3d8', dawnTrain: '#d9cbbd', kraken: '#e8c48c' };
const groundOf = (world: World, kind: string): Ground => LOOK[bodyOf(world)]?.[kind] ?? LOOK[bodyOf(world)]?.openGround ?? LOOK.mars.openGround;

export const BADGE: Record<Idle, { mark: string; fill: string; words: string }> = {
  broken: { mark: '!', fill: '#c22f1c', words: 'broken' },
  noWorkers: { mark: '?', fill: '#b8720b', words: 'waiting for workers' },
  noPower: { mark: '\u26a1', fill: '#b8720b', words: 'waiting for power' },
  stopped: { mark: '\u2026', fill: '#5b5470', words: 'standing still' },
  spare: { mark: 'z', fill: '#7c7488', words: 'not needed now' },
  resting: { mark: 'z', fill: '#7c7488', words: 'resting, as you asked' },
  empty: { mark: '\u25cb', fill: '#b8720b', words: 'waiting for fuel' },
  hiding: { mark: '\u2193', fill: '#5b5470', words: 'empty, because everybody hides from the radiation' },
  frozen: { mark: '\u2744', fill: '#2f7fb0', words: 'frozen. It is too cold here' },
  tide: { mark: '\u223c', fill: '#5b5470', words: 'waiting for the tide' },
};

/** Why a building stands idle, in words that can follow "It is". */
export function whyIdle(why: Idle, cargo?: string, c?: Colony): string {
  // Not everything that a building waits for is fuel.
  const kind = why === 'empty' && cargo ? cargoOf(data, cargo) : undefined;
  const all = Object.keys({ ...kind?.burns, ...kind?.usesUp });
  const of = all.find(id => c && c.materials[id] < (kind!.burns?.[id] ?? kind!.usesUp?.[id] ?? 0)) ?? all[0];
  return of ? `waiting for ${midSentence(data, data.materials.find(m => m.id === of)!.name)}` : BADGE[why].words;
}

export interface MapProps {
  game: GameState;
  world: World;
  /** why each building that is not working stands idle, by its permanent name */
  idle: Map<string, Idle>;
  /** the building being placed, if any */
  placing: { machine: string; cargo: string } | null;
  chosen: number | null;
  onChoose: (spot: number) => void;
  /** in a town on frozen ground: show how warm every building is, and not only those that freeze or sink */
  warm?: boolean;
}

/** The ships that left this world in the month that just ended. */
function useLifting(s: GameState, world: string): Ship[] {
  const before = useRef(s);
  const [list, setList] = useState<Ship[]>([]);
  useEffect(() => {
    const old = before.current;
    before.current = s;
    if (s.flights === old.flights) return;
    const fresh = s.flights.filter(f => !old.flights.some(o => o.id === f.id)).flatMap(f => f.ships.filter(x => x.from === world));
    if (fresh.length === 0) return;
    setList(fresh);
    setTimeout(() => setList([]), 4600);
  }, [s, world]);
  return list;
}

/** Buildings that were put on this map a moment ago. They come down with a bounce. */
export function useNew(world: string, machines: Machine[]): Set<string> {
  const before = useRef({ world, machines });
  const [fresh, setFresh] = useState<Set<string>>(() => new Set());
  useLayoutEffect(() => {
    const old = before.current;
    before.current = { world, machines };
    if (old.world !== world || old.machines === machines) return;
    const spots = new Map(old.machines.map(m => [m.id, m.spot]));
    const list = machines.filter(m => m.spot !== null && spots.get(m.id) !== m.spot).map(m => m.id);
    if (list.length === 0) return;
    setFresh(new Set(list));
    const timer = setTimeout(() => setFresh(new Set()), 900);
    return () => clearTimeout(timer);
  }, [world, machines]);
  return fresh;
}

const HEAD = 92;
/** The height of a lake at low, usual and high water. */
const WATERLINE = [-27, -15, -3];
const FOOT = 52;
/** A town in the sky has balloons above it and a keel below it. */
const SKY_HEAD = 138;
const SKY_FOOT = 70;
/** A train needs room for its light, and for the land in front of it. */
const TRAIN_HEAD = 138;
const IN_SIGHT = 2.6;
/** How thick the ground is. A floor in the sky is thin. */
const THICK = 46;
const THIN = 13;

/** Rust, a crooked board and sand in front of the door. */
function OldMarks({ x, y, n, sand }: { x: number; y: number; n: number; sand: string }) {
  const side = n % 2 ? 1 : -1;
  return (
    <g transform={`translate(${x} ${y})`} className="nohit">
      <g stroke="#8a4a26" strokeWidth={2.6} strokeLinecap="round" opacity={0.55}>{[[14, -20, 9], [18, -18, 14], [22, -19, 7]].map(([q, w, h]) => <path key={q} d={`M${side * q} ${w}v${h}`} />)}</g>
      <g stroke="#a9773f" strokeWidth={4} strokeLinecap="round"><path d={`M${side * -24} 6l${side * 15} -17`} /><path d={`M${side * -25} -7l${side * 17} 9`} stroke="#8d5f2f" /></g>
      <ellipse cx={side * 15} cy={12} rx={15} ry={6} fill={sand} /><ellipse cx={side * 9} cy={14} rx={9} ry={4} fill="#fff" opacity={0.25} />
    </g>
  );
}

export function WorldMap({ game, world, idle, placing, chosen, onChoose, warm }: MapProps) {
  const [over, setOver] = useState<number | null>(null);
  const { wide, deep } = world.map;
  const c = game.colonies[world.id];
  const standsOn = new Map(c.machines.filter(m => m.spot !== null).map(m => [m.spot!, m]));
  const worth = useMemo(() => {
    if (!placing) return null;
    const others = { ...c, machines: c.machines.filter(m => m.id !== placing.machine) };
    return c.map.map((_, i) => (whyNotPlace(data, world, c, placing.machine, i) ? null : usualWorth(data, world, others, placing.cargo, i)));
  }, [placing, c, world]);

  const still = useStill();
  const heights = useMemo(() => c.map.map(k => groundOf(world, k).high), [c.map, world]);
  // The walkers only change their walks when a building or ten more people arrive.
  const crowd = `${world.id}${Math.min(9, Math.floor(c.people / 9))}${c.people >= 4}${c.people >= 40}${c.machines.map(m => m.spot ?? '').join()}`;
  const steps = useMemo(() => (still ? new Map<number, Step[]>() : walks(world, c, heights)), [crowd, still]);
  const afloat = c.floats;
  const deep0 = afloat ? THIN : THICK;
  const rails = c.rails;
  /** how far a lake reaches out in front of the town */
  const shore = world.lake && c.lake ? SHORE : 0;
  const tide = shore ? tideNow(game, world) : 0;
  const beach = (kind: string) => shore > 0 && kind in world.lake!.shores;
  const [head, foot] = afloat ? [SKY_HEAD, SKY_FOOT] : rails ? [TRAIN_HEAD, FOOT] : [HEAD, FOOT];
  const weather = afloat ? skyOf(data, game, world.id) : null;
  const air = shore ? weatherNow(game, world) : null;
  // Before anybody lives there, a town in the sky is only a plan.
  const plan = afloat && c.people === 0 ? 0.4 : undefined;
  /** squares of a train, which do not roll by */
  const wagons = rails ? new Set(Object.values(world.rolls!.floors)) : null;
  // Drawn from the back to the front, so nearer things cover those behind.
  const order = c.map.map((_, i) => i).filter(i => c.map[i] !== world.map.around && c.map[i] !== 'lakeEdge').sort((a, b) => (a % wide) + Math.floor(a / wide) - (b % wide) - Math.floor(b / wide) || a - b);
  const sight = rails ? IN_SIGHT : 0;
  const width = ((wide + deep + sight + shore) * TILE.w) / 2;
  const height = ((wide + deep + sight + shore) * TILE.h) / 2;
  const middle = ((wide - deep - shore) * TILE.w) / 4;
  const crisis = game.colonies[world.id].people > 0 ? crisisHere(game) : null;
  const storm = game.events.some(e => eventOf(data, e.id).world === bodyOf(world) && !eventOf(data, e.id).hits);
  const lifting = useLifting(game, world.id);
  const fresh = useNew(world.id, c.machines);
  const worn = c.people > 0 ? wornNow(data, c) : 0;
  // A yard with enough metal and fuel shows the ship it could send.
  const port = portOf(data, game, world.id);
  const ready = port ? Math.min(...Object.entries(port.uses).map(([id, n]) => Math.floor(c.materials[id] / n))) : 0;
  const yards = c.machines.filter(m => m.spot !== null && cargoOf(data, m.cargo).port).map(m => m.id);
  const shown = game.designs[Math.min(1, game.designs.length - 1)];
  const alarm = game.alarm?.world === world.id ? game.alarm : null;
  const reach = useMemo(() => (alarm ? threatened(data, alarm, builtOn(data, game, world.id)) : new Map<number, number>()), [alarm]);
  /** One square of land that is still in front of the train. */
  const square = (kind: string, x: number, y: number, n: number, gone: number) => {
    const look = groundOf(world, kind);
    return <><Box x={x} y={y} w={1} d={1} z={-deep0} h={deep0 + look.high} c={litShades([look.tops[n % 3], ...look.sides], x, rails!.lead, wide + 3, gone)} /><g opacity={1 - gone}><LandMarks kind={kind} x={x} y={y} z={look.high} n={n} /></g></>;
  };
  /** The land beside a train comes in from the front, one section every month, while the wagons stand still. */
  const inRows = (list: number[], draw: (i: number) => ReactNode): ReactNode => {
    if (!rails) return list.map(draw);
    const rows = list.slice().sort((a, b) => a - b);
    const isWagon = (i: number) => wagons!.has(c.map[i]);
    const from = rows.findIndex(isWagon);
    const land = (part: number[], side: string) => <g key={`${side}${rails.total}`} className={rails.laid > 0 && !still ? 'rolls-in' : undefined} style={{ '--n': rails.laid } as CSSProperties}>{part.map(draw)}</g>;
    return <>{land(rows.filter((i, k) => !isWagon(i) && k < from), 'back')}<g className={rails.laid > 0 && !still && c.people > 0 ? 'rattles' : undefined}>{rows.filter(isWagon).map(draw)}</g>{land(rows.filter((i, k) => !isWagon(i) && k > from), 'front')}<g key={`ahead${rails.total}`} className={rails.laid > 0 && !still ? 'rolls-in' : undefined} style={{ '--n': rails.laid } as CSSProperties}><Ahead game={game} world={world} c={c} draw={square} /></g></>;
  };
  const ghostAt = placing ? (over !== null && worth?.[over] !== null ? over : chosen) : null;
  const heat = useMemo(() => (c.heat ? warmthWith(game, world, c, placing, ghostAt) : null), [game, world, c, placing, ghostAt]);

  return (
    <svg className={`map ${placing ? 'placing' : ''}`} viewBox={`${(-(deep + shore) * TILE.w) / 2 - 6} ${-head} ${width + 12} ${height + head + foot}`} role="group" aria-label={`Map of ${townName(world)}`} onPointerLeave={() => setOver(null)}>
      {afloat && <CloudSea level={afloat.at} wide={wide} deep={deep} />}
      {weather?.here && <SkyWeather id={weather.kind.id} middle={middle} width={width} height={height} behind />}
      {rails && <DawnSky lead={rails.lead} wide={wide} deep={deep} />}
      {shore > 0 && <SaturnSky deep={deep} clear={air?.id === 'saturnNights'} />}
      <TheirTown game={game} body={bodyOf(world)} wide={wide} />
      {afloat && <g opacity={plan}>{!whaleDone(game) && <TownBalloon wide={wide} deep={deep} />}<Keel wide={wide} deep={deep} /></g>}
      {afloat && <SkyLine game={game} world={world} />}
      <GreatWorks game={game} world={world} behind />
      {!afloat && <SkyLine game={game} world={world} />}
      {shore > 0 && <LakeFront game={game} world={world} c={c} still={still} />}
      <g opacity={plan} className={rails && c.people === 0 ? 'nobody' : undefined}>{inRows(order, i => {
        const x = i % wide;
        const y = Math.floor(i / wide);
        const kind = c.map[i];
        const look = groundOf(world, kind);
        const z = look.high;
        const wagon = wagons?.has(kind);
        // Land that rolls by keeps its colour, so it belongs to its place and not to the square.
        const own = rails && !wagon ? x + rails.total : x;
        const top = look.tops[(own * 7 + y * 13) % 3];
        const shades: Shades = rails ? litShades([top, ...look.sides], x, rails.lead, wide + 3) : [top, ...look.sides];
        const m = standsOn.get(i);
        const value = worth?.[i];
        const bad = alarm?.at[i];
        const canChoose = alarm ? !!bad : placing ? value !== null : !!m;
        const ground = data.terrain.find(t => t.id === kind)!;
        const name = m ? cargoOf(data, m.cargo).name : ground.name;
        const why = m && idle.get(m.id);
        const face = points([at(x, y, z), at(x + 1, y, z), at(x + 1, y + 1, z), at(x, y + 1, z)]);
        const [a, b] = at(x + 0.5, y + 0.5, z);
        return (
          <g
            key={i}
            className={canChoose ? 'tile can' : 'tile'}
            role={canChoose ? 'button' : undefined}
            tabIndex={canChoose ? 0 : undefined}
            aria-label={canChoose ? `${name}, row ${y + 1}, square ${x + 1}${bad ? `, strength ${bad.strength}${bad.trapped ? `, ${bad.trapped} inside` : ''}` : why ? `, ${whyIdle(why, m!.cargo, c)}` : ''}` : undefined}
            onPointerEnter={() => setOver(i)}
            onClick={() => canChoose && onChoose(i)}
            onKeyDown={e => {
              if (canChoose && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                onChoose(i);
              }
            }}
          >
            <title>{why ? `${name}: ${whyIdle(why, m!.cargo, c)}` : name}</title>
            {/* Ground at a lake ends where the water begins. */}
            <Box x={x} y={y} w={1} d={1} z={beach(kind) ? WATERLINE[tide] : -deep0} h={(beach(kind) ? -WATERLINE[tide] : deep0) + (wagon ? 0 : z)} c={shades} />
            {beach(kind) && x === wide - 1 && <polygon points={points([at(wide, y, 0), at(wide, y + 1, 0), at(wide, y + 1, -deep0), at(wide, y, -deep0)])} fill={shades[2]} />}
            {wagon ? <Wagon kind={kind} x={x} y={y} first={x === 0} last={x === wide - 1} turns={!still && rails!.laid > 0 && c.people > 0} /> : <polygon points={face} fill="none" stroke="#fff" strokeOpacity={0.12} />}
            {rails && !wagon && <LandMarks kind={kind} x={x} y={y} z={z} n={own + y * 5} />}
            {kind === 'metalGround' && !m && [[0.3, 0.3], [0.65, 0.55], [0.35, 0.7]].map(([q, w]) => <Box key={q} x={x + q} y={y + w} w={0.14} d={0.14} z={z} h={7} c={['#f0b94a', '#c58a26', '#a87018']} />)}
            {kind === 'iceField' && !m && <path d={`M${a - 18} ${b}l14 -6M${a + 2} ${b + 7}l16 -7`} stroke="#fff" strokeWidth={3} strokeLinecap="round" />}
            {kind === 'warmGround' && !m && (
              <>
                <path d={`M${a - 26} ${b - 2}l12 5 8 -5 10 7 14 -6M${a - 6} ${b - 2}l3 -9M${a + 4} ${b + 5}l-3 8`} fill="none" stroke="#ffb03a" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" className="glow-line" />
                {[[-18, -6], [14, -5]].map(([dx, dy]) => <path key={dx} d={`M${a + dx} ${b + dy}q-5 -6 0 -12t0 -11`} fill="none" stroke="#ffe6d2" strokeWidth={2.6} strokeLinecap="round" opacity={0.75} />)}
              </>
            )}
            {kind === 'boulders' && [[-16, -2, 1], [14, 5, 0.72]].map(([dx, dy, k]) => (
              <g key={dx} transform={`translate(${a + dx} ${b + dy}) scale(${k})`}>
                <ellipse cx={5} cy={4} rx={25} ry={11} fill="#3a1410" opacity={0.2} />
                <path d="M-22 2l5 -20 14 -11 15 5 10 14 -1 12 -18 9 -17 -2z" fill={look.sides[0]} />
                <path d="M-17 -18l14 -11 15 5 -10 9z" fill={look.tops[2]} />
                <path d="M2 -15l10 -9 10 14 -1 12 -18 9z" fill={look.sides[1]} />
              </g>
            ))}
            {shore > 0 && !m && kind !== 'landingSite' && kind !== 'boulders' && <GroundMarks kind={kind} x={x} y={y} z={z} />}
            {beach(kind) && kind === 'shoreLow' && tide === 2 && <Flooded x={x} y={y} z={z} />}
            {kind === 'mastPost' && !m && <Mast p={[a, b]} />}
            {kind === 'landingSite' && (
              <>
                <ellipse cx={a} cy={b} rx={44} ry={22} fill="#f4e6da" />
                <ellipse cx={a} cy={b} rx={33} ry={16} fill="none" stroke="#e4572e" strokeWidth={4} />
                {c.parked && (
                  <g key={c.parked.landed} transform={`translate(${a} ${b + 2})`}>
                    {!still && game.month - c.parked.landed <= 1 ? (
                      <>
                        <g className="lands"><g transform="scale(0.36)"><Flame /><Rocket parts={c.parked.build} paint={c.parked.paint} /></g></g>
                        <GroundCloud fill={DUST[bodyOf(world)] ?? DUST.moon} />
                      </>
                    ) : <g transform="scale(0.36)"><Rocket parts={c.parked.build} paint={c.parked.paint} /></g>}
                  </g>
                )}
              </>
            )}
            {value !== null && value !== undefined && <polygon points={face} className={`spot ${value > 0.05 ? 'good' : value < -0.05 ? 'poor' : 'fine'}`} />}
            {chosen === i && <polygon points={face} className="chosen" />}
            {m && fresh.has(m.id) && <g transform={`translate(${a} ${b})`}><GroundCloud fill={DUST[bodyOf(world)] ?? DUST.moon} /></g>}
            {m && m.id !== placing?.machine && (c.heat?.sunk[m.id] ?? 0) + (heat?.on.get(i)?.feels === 'melts' ? 1 : 0) > 0 && <Puddle x={x} y={y} z={z} sunk={c.heat!.sunk[m.id] ?? 0} />}
            <g transform={m && m.id !== placing?.machine ? tilted(x, y, z, c.heat?.sunk[m.id] ?? 0) : undefined}>{m && m.id !== placing?.machine && <g className={fresh.has(m.id) ? 'pops' : undefined} style={fresh.has(m.id) ? { transformOrigin: `${a}px ${b + 14}px` } : undefined} opacity={why === 'broken' || why === 'noPower' ? 0.62 : 1}><Building kind={c.trips.some(t => t.machine === m.id) ? 'emptyPlace' : m.cargo} x={x} y={y} z={z} />{!why && !(cargoOf(data, m.cargo).catches && c.beams === 0) && <Alive kind={m.cargo} x={x} y={y} z={z} />}{!alarm && !!cargoOf(data, m.cargo).beds && c.people > 0 && <Feeling level={c.level} x={x} y={y} z={z} n={i} />}</g>}</g>
            {m && m.id !== placing?.machine && (why === 'frozen' || heat?.on.get(i)?.feels === 'frozen') && <Icy x={x} y={y} z={z} />}
            {m && m.id !== placing?.machine && worn >= data.settings.wear.asksAt && (i * 7 + 3) % 10 < worn / 10 && <OldMarks x={a} y={b} n={i} sand={DUST[bodyOf(world)] ?? DUST.moon} />}
            {m && yards.includes(m.id) && m.id !== placing?.machine && (
              <g transform={`translate(${a + 4} ${b + 2}) scale(0.42)`} className="nohit">
                {lifting[yards.indexOf(m.id)] && !still ? (
                  <Takeoff dust="#e3e0e6"><Flame /><Rocket parts={lifting[yards.indexOf(m.id)].build} paint={lifting[yards.indexOf(m.id)].paint} /></Takeoff>
                ) : yards.indexOf(m.id) < ready ? <Rocket parts={shown.build} paint={shown.paint} /> : null}
              </g>
            )}
            {ghostAt === i && placing && <g opacity={0.8}><Building kind={placing.cargo} x={x} y={y} z={z} /></g>}
            {bad && <Trouble look={emergencyOf(data, alarm!.id).look} strength={bad.strength} x={x} y={y} z={z} n={i} />}
            {!alarm && why && why !== 'spare' && (
              <g transform={`translate(${a + 26} ${b - 40})`}>
                <circle r={12} fill={BADGE[why].fill} stroke="#fffaf4" strokeWidth={2.5} />
                <text y={5} textAnchor="middle" fontSize={15} fontWeight={800} fill="#fff">{BADGE[why].mark}</text>
              </g>
            )}
            {(steps.get(i) ?? []).map(step => <Walker key={step.key} step={step} />)}
          </g>
        );
      })}</g>
      {!alarm && c.people > 0 && order.map(i => {
        // Light is drawn last, because nothing stands in its way.
        const m = standsOn.get(i);
        const kind = m && m.id !== placing?.machine && !idle.has(m.id) ? cargoOf(data, m.cargo) : null;
        if (!kind || !(kind.beams || (kind.catches && c.beams > 0))) return null;
        const [a, b] = at((i % wide) + 0.5, Math.floor(i / wide) + 0.5, heights[i]);
        return <LightBeam key={i} p={kind.beams ? [a + 18, b - 68] : [a, b - 34]} up={!!kind.beams} />;
      })}
      {heat && !alarm && order.map(i => {
        // Drawn after all buildings, so that no number is hidden.
        const [x, y, z] = [i % wide, Math.floor(i / wide), heights[i]];
        const there = heat.on.get(i);
        if (there && c.people + (placing ? 1 : 0) > 0) return placing || warm || chosen !== null || there.feels !== 'fine' ? <Warmth key={i} x={x} y={y} z={z} n={there.n} feels={there.feels} /> : null;
        const free = heat.free.get(i);
        return free && worth?.[i] !== null && worth !== null ? <Warmth key={i} x={x} y={y} z={z} n={free.n} feels={free.feels} small /> : null;
      })}
      <LedgeRoad game={game} world={world} ground={[groundOf(world, c.map[0]).tops[1], ...groundOf(world, c.map[0]).sides]} />
      <GreatWorks game={game} world={world} behind={false} />
      {alarm && order.map(i => {
        // Drawn last, so no building hides a warning.
        const bad = alarm.at[i];
        const picked = bad && chosen === i;
        if (!bad?.trapped && !reach.has(i) && !picked) return null;
        const [x, y, z] = [i % wide, Math.floor(i / wide), heights[i]];
        const [a, b] = at(x + 0.5, y + 0.5, z);
        return (
          <g key={i}>
            {picked && <polygon points={points([at(x, y, z), at(x + 1, y, z), at(x + 1, y + 1, z), at(x, y + 1, z)])} className="picked" />}
            {bad && bad.trapped > 0 && (
              <g transform={`translate(${a + (x % 2 ? -26 : 10)} ${b - 50})`} className="nohit">
                <path d="M-17 -13h34a6 6 0 0 1 6 6v14a6 6 0 0 1 -6 6h-13l-4 7 -4 -7h-13a6 6 0 0 1 -6 -6v-14a6 6 0 0 1 6 -6z" fill="#fffaf4" stroke="#b3261a" strokeWidth={2.5} />
                <circle cx={-9} cy={-4} r={4} fill="#b3261a" /><path d="M-16 8a7 6 0 0 1 14 0z" fill="#b3261a" />
                <text x={9} y={6} textAnchor="middle" fontSize={17} fontWeight={800} fill="#b3261a">{bad.trapped}</text>
              </g>
            )}
            {reach.has(i) && (
              <g transform={`translate(${a} ${b - 44})`} className="nohit">
                <rect x={-21} y={-12} width={42} height={23} rx={11.5} fill="#3a2230" opacity={0.86} />
                <text y={5} textAnchor="middle" fontSize={14} fontWeight={800} fill="#ffcf7a">{reach.get(i)}%</text>
              </g>
            )}
          </g>
        );
      })}
      {afloat && <CloudSea level={afloat.at} wide={wide} deep={deep} front />}
      {weather?.here && <SkyWeather id={weather.kind.id} middle={middle} width={width} height={height} />}
      {air && <TitanWeather id={air.id} middle={middle} width={width} height={height} still={still} />}
      {crisis && <CrisisSky art={crisisOf(data, crisis.id).art} middle={middle} width={width} height={height} />}
      {storm && (
        <g className="dust">
          <defs><radialGradient id="haze"><stop offset="0.45" stopColor="#c9703f" /><stop offset="1" stopColor="#c9703f" stopOpacity={0} /></radialGradient></defs>
          <ellipse cx={middle} cy={height / 2} rx={width * 0.62} ry={height * 0.72} fill="url(#haze)" />
          {[0.18, 0.4, 0.58, 0.8].map((y, i) => (
            <path key={y} d={`M${middle - width * (0.4 - 0.06 * i)} ${height * y}q${width * 0.18} ${i % 2 ? 26 : -26} ${width * 0.36} 0t${width * 0.34} 0`} fill="none" stroke="#f3c49a" strokeWidth={i % 2 ? 7 : 11} strokeLinecap="round" />
          ))}
        </g>
      )}
    </svg>
  );
}

