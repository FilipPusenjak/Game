// The chart of a lake on Titan: land, shallows that open and close with the tide, storms, boats, and the places that are worth a journey.
import { Fragment } from 'react';
import { harbour, shoreOf, stormsAt, tideAt, type GameState, type LakeRules, type SailPlan } from '../../sim';
import { data } from '../data';
import { Boat, boatPaint } from './ShoreTown';

const S = 40;
const INK = '#3a2230';
export const LOADS: Record<string, string> = { fuel: '#e4572e', tar: '#2b1a24' };
const WATER: Record<string, string> = { openLake: '#5d4366', theThroat: '#7a3550', shallows: '#8b6a80', mudFlats: '#9c7d84' };
const LAND: Record<string, string> = { lakeCoast: '#dcb877', lakeIsland: '#dcb877', lakeRidge: '#c99c58' };

const middle = (rules: LakeRules, spot: number): [number, number] => [(spot % rules.wide) * S + S / 2, Math.floor(spot / rules.wide) * S + S / 2];

/** A storm, seen from far above. */
const Swirl = ({ x, y, later }: { x: number; y: number; later?: boolean }) => (
  <g transform={`translate(${x} ${y})`} className="nohit" opacity={later ? 0.55 : 1}>
    {later ? <path d="M-11 5a11 11 0 1 1 8 6M3 -4a5 5 0 1 0 1 7" fill="none" stroke="#fff" strokeWidth={2.4} strokeDasharray="3.500 3.500" strokeLinecap="round" /> : <><circle r={S * 0.56} fill="#efe6f2" opacity={0.3} /><g className="turns"><path d="M-12 6a13 13 0 1 1 9 7M5 -4a6 6 0 1 0 1 8M14 -8q5 9 0 17" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" /></g></>}
  </g>
);

/** What lies at a place, or something nobody knows yet. */
export const PlaceMark = ({ of, n, full }: { of: string | null; n: number; /** 0 to 1 */ full: number }) => {
  const round = 2 * Math.PI * 16.5;
  return (
    <g>
      <circle r={19} fill={INK} opacity={0.28} cx={1.500} cy={2.500} /><circle r={18.5} fill="#fffaf4" />
      {of === null ? <><circle r={14} fill="#8a4b8f" /><text y={7} textAnchor="middle" fontSize={21} fontWeight={800} fill="#fff">?</text></> : (
        <><circle r={16.5} fill="none" stroke="#e6d3bf" strokeWidth={3.600} /><circle r={16.5} fill="none" stroke={LOADS[of]} strokeWidth={3.600} strokeDasharray={`${round * full} ${round}`} transform="rotate(-90)" /><circle r={13} fill={LOADS[of]} /><text y={4.800} textAnchor="middle" fontSize={13.5} fontWeight={800} fill="#fff">{Math.floor(n)}</text></>
      )}
    </g>
  );
};

export function LakeChart({ game: s, rules, worldId, chosen, choose, plans, boats }: { game: GameState; rules: LakeRules; worldId: string; /** the square that the player has tapped */ chosen: number | null; choose: (spot: number) => void; /** the two ways to the chosen place */ plans: { quick: SailPlan | null; careful: SailPlan | null } | null; /** the houses of the boats, in the order of their names */ boats: string[] }) {
  const lake = s.colonies[worldId].lake!;
  const { wide, deep } = rules;
  const tide = tideAt(rules, s.month);
  const [now, next] = [stormsAt(rules, s.luck, worldId, s.month), stormsAt(rules, s.luck, worldId, s.month + 1)];
  const home = harbour(rules);
  const line = (path: number[]) => [home, ...path].map((i, k) => `${k ? 'L' : 'M'}${middle(rules, i).join(' ')}`).join('');
  /** the middle of a storm is enough. It is five squares large */
  const eyes = (set: Set<number>) => [...set].filter(i => [i - 1, i + 1, i - wide, i + wide].filter(k => set.has(k)).length >= 3);
  const picks = [...lake.places.map(p => ({ spot: p.spot, name: shoreOf(rules, p.place).name, of: shoreOf(rules, p.place).of as string | null, n: p.has, full: p.has / shoreOf(rules, p.place).most })), ...(lake.blip ? [{ spot: lake.blip.spot, name: rules.blips.finds.find(f => f.id === lake.blip!.find)!.name, of: null, n: 0, full: 1 }] : [])];
  return (
    <svg className="lakechart" viewBox={`-4 -4 ${wide * S + 8} ${deep * S + 8}`} role="group" aria-label="Chart of the lake">
      <defs><clipPath id="chart-edge"><rect width={wide * S} height={deep * S} rx={16} /></clipPath><pattern id="mud" width={9} height={9} patternUnits="userSpaceOnUse"><circle cx={2.5} cy={2.5} r={1.5} fill="#6b4c3a" /><circle cx={7} cy={7} r={1.100} fill="#6b4c3a" /></pattern></defs>
      <rect x={-4} y={-4} width={wide * S + 8} height={deep * S + 8} rx={19} fill={INK} />
      <g clipPath="url(#chart-edge)">
        <rect width={wide * S} height={deep * S} fill={WATER.openLake} />
        {lake.chart.map((kind, i) => {
          const [x, y] = [(i % wide) * S, Math.floor(i / wide) * S];
          const water = rules.waters.find(w => w.id === kind)!;
          if (water.land || kind === rules.waters[0].id) return null;
          const dry = (water.tide ?? 0) > tide;
          return <Fragment key={i}><rect x={x - 1} y={y - 1} width={S + 2} height={S + 2} rx={9} fill={dry ? '#b8935e' : WATER[kind]}><title>{`${water.name}. ${water.note}`}</title></rect>{dry && <rect x={x} y={y} width={S} height={S} rx={9} fill="url(#mud)" opacity={0.75} />}{!dry && (kind === 'theThroat' ? <path d={`M${x + 11} ${y + 9}l9 7 9 -7M${x + 11} ${y + 18}l9 7 9 -7M${x + 11} ${y + 27}l9 7 9 -7`} fill="none" stroke="#ffb9a6" strokeWidth={2.400} strokeLinecap="round" /> : <path d={`M${x + 8} ${y + 15}q6 -5 12 0t12 0M${x + 8} ${y + 27}q6 -5 12 0t12 0`} fill="none" stroke="#d9c2cf" strokeWidth={2} strokeLinecap="round" opacity={0.8} />)}</Fragment>;
        })}
        {[8, 23, 31, 47, 60, 71].map(i => lake.chart[i] === rules.waters[0].id && <path key={i} d={`M${(i % wide) * S + 9} ${Math.floor(i / wide) * S + 22}q5 -4 11 0t11 0`} fill="none" stroke="#8a6f95" strokeWidth={2} strokeLinecap="round" />)}
        {/* Land is drawn in round pieces that run into one another. */}
        {lake.chart.map((kind, i) => LAND[kind] && <rect key={i} x={(i % wide) * S - 2} y={Math.floor(i / wide) * S - 1} width={S + 4} height={S + 5} rx={13} fill="#a67a42" />)}
        {lake.chart.map((kind, i) => LAND[kind] && <rect key={i} x={(i % wide) * S - 2} y={Math.floor(i / wide) * S - 4} width={S + 4} height={S + 4} rx={13} fill={LAND[kind]} />)}
        {lake.chart.map((kind, i) => kind === 'lakeRidge' && <path key={i} d={`M${(i % wide) * S + 5} ${Math.floor(i / wide) * S + 25}l9 -14 7 9 5 -6 9 11z`} fill="#a67a42" stroke="#e9cf9c" strokeWidth={1.800} strokeLinejoin="round" />)}
      </g>
      {plans?.careful && plans.careful.path.join() !== plans.quick?.path.join() && <path d={line(plans.careful.path)} className="sailway careful" />}
      {plans?.quick && <path d={line(plans.quick.path)} className="sailway" />}
      <g transform={`translate(${middle(rules, home).join(' ')})`} className="nohit"><path d="M-17 20v-17l17 -12 17 12v17z" fill="#c25f38" /><path d="M-20 5l20 -15 20 15" fill="none" stroke="#1f8a9c" strokeWidth={6} strokeLinejoin="round" strokeLinecap="round" /><path d="M-8 20v-11a8 8 0 0 1 16 0v11z" fill={INK} /></g>
      {eyes(next).map(i => <Swirl key={`n${i}`} x={middle(rules, i)[0]} y={middle(rules, i)[1]} later />)}
      {eyes(now).map(i => <Swirl key={i} x={middle(rules, i)[0]} y={middle(rules, i)[1]} />)}
      {picks.map(p => {
        const [x, y] = middle(rules, p.spot);
        return (
          <g key={p.spot} transform={`translate(${x} ${y})`} role="button" tabIndex={0} aria-pressed={chosen === p.spot} aria-label={p.of ? `${p.name}, ${Math.floor(p.n)} t of ${data.materials.find(m => m.id === p.of)!.name.toLowerCase()}` : p.name} className={`place ${chosen === p.spot ? 'on' : ''} ${p.of ? '' : 'odd'}`} onClick={() => choose(p.spot)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(p.spot); } }}>
            <title>{p.name}</title><circle r={24} fill="transparent" />{chosen === p.spot && <circle r={23.500} fill="none" stroke="#ffb52e" strokeWidth={4.500} />}<PlaceMark of={p.of} n={p.n} full={p.full} />
          </g>
        );
      })}
      {lake.trips.map(t => {
        // Out and home again, along the way that the captain took.
        const done = (s.month - t.left + 0.5) / Math.max(1, t.back - t.left);
        const far = (done <= 0.5 ? 2 * done : 2 - 2 * done) * t.path.length;
        const k = Math.min(t.path.length, Math.max(1, Math.round(far)));
        const [x, y] = middle(rules, t.path[k - 1]);
        const out = done <= 0.5;
        const before = k > 1 ? t.path[k - 2] : home;
        const right = (middle(rules, before)[0] < x) === out;
        const here = lake.trips.filter(o => o !== t).length > 0 ? (boats.indexOf(t.from) % 3) * 7 - 7 : 0;
        return <g key={`${t.from}${t.left}`} transform={`translate(${x + here} ${y + 9 + here / 2})`} className="nohit sails-chart"><path d="M-17 8q17 6 34 0" stroke="#ffcf8a" strokeWidth={2} fill="none" opacity={0.8} /><g transform={`scale(${right ? -0.62 : 0.62} 0.62)`}><Boat paint={boatPaint(Math.max(0, boats.indexOf(t.from)))} /></g></g>;
      })}
    </svg>
  );
}

/** The water of the coming months: how high it stands, and what is open then. */
export function TideTable({ months }: { months: { month: number; name: string; tide: number; weather: string | null; sure: boolean }[] }) {
  return (
    <ol className="tides" aria-label="The water in the coming months">
      {months.map((m, i) => (
        <li key={m.month} className={`${i === 0 ? 'now' : ''} ${m.sure ? '' : 'guess'}`} title={`${m.name}: ${['low', 'usual', 'high'][m.tide]} water${m.weather ? `, ${m.weather.toLowerCase()}` : ''}`}>
          <span aria-hidden="true"><i style={{ height: `${[26, 58, 92][m.tide]}%` }} />{m.weather && <em />}</span><small>{m.name.slice(0, 3)}</small><b className="sr">{['low', 'usual', 'high'][m.tide]} water{m.weather ? `, ${m.weather}` : ''}</b>
        </li>
      ))}
    </ol>
  );
}
