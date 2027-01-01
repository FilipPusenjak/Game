// The metal market on Earth: what every metal costs, what lies in the warehouse, and who sells it.
import { useState, type PointerEvent } from 'react';
import {
  cargoFor, digsNow, freightPlan, isOpen, metals, nextWindow, placesOn, planMonth, priceNow, rulesFor, sale, shortMonth, tonnesInWords, townName, usualPrice, usualSales, veinAt, windowOpen, worldOf, type GameData, type GameState, type Material, type SellRule,
} from '../../sim';
import { data } from '../data';
import { money, More, Panel } from '../parts';
import { Ingot } from '../scene/Ingot';
import type { Play } from '../useGame';

/** $2.4M. A price always shows its first decimal, because small steps matter here. */
export const perTonne = (x: number) => `$${x.toFixed(x < 10 ? 1 : 0)}M`;
const tonnes = (n: number) => `${n >= 10 || Number.isInteger(n) ? Math.round(n) : n.toFixed(1)} t`;

/** One month of digging for every mine that has a crew, by metal and by the world it leaves from. */
export function diggers(s: GameState): { ore: string; town: string; tonnes: number; left: number | null }[] {
  const list: { ore: string; town: string; tonnes: number; left: number | null }[] = [];
  for (const w of data.worlds) {
    const c = s.colonies[w.id];
    if (!isOpen(w) || c.people === 0) continue;
    const rules = rulesFor(data, s, w.id);
    const world = worldOf(rules, w.id);
    for (const m of planMonth(rules, c, s.month).running) {
      const vein = veinAt(rules, c, m);
      if (vein && world.vein) list.push({ ore: world.vein.of, town: w.id, tonnes: digsNow(rules, world, c, m), left: Math.max(0, vein.of - vein.used) });
      const kind = rules.cargo.find(k => k.id === m.cargo)!;
      for (const x of metals(data)) if (kind.digs?.[x.id]) list.push({ ore: x.id, town: w.id, tonnes: kind.digs[x.id], left: null });
    }
  }
  return list;
}

/** Where a metal can be found, in a few words. */
export function foundIn(id: string): string {
  const land = data.exploring.landforms.find(f => f.town?.vein?.of === id);
  if (land) return `Lies under ${land.name.toLowerCase()}`;
  const kind = data.cargo.find(k => k.digs?.[id]);
  return kind ? `From ${kind.plural.toLowerCase()} on ${kind.onlyTo.map(w => data.worlds.find(x => x.id === w)!.name).join(' and ')}` : '';
}

const WIDE = 300;
const HIGH = 84;
/** The price of the last months as one line, with the usual price behind it. */
function Graph({ s, x, usual }: { s: GameState; x: Material; usual: number }) {
  const past = s.market.past[x.id] ?? [];
  const list = past.length > 0 && past[past.length - 1] === s.market.level[x.id] ? past : [...past, s.market.level[x.id]];
  const [at, setAt] = useState<number | null>(null);
  const top = Math.max(1.6, ...list) * 1.06;
  const px = (i: number) => (list.length === 1 ? WIDE - 8 : 8 + (i * (WIDE - 16)) / (list.length - 1));
  const py = (v: number) => HIGH - 6 - (v / top) * (HIGH - 14);
  const line = list.map((v, i) => `${i ? 'L' : 'M'}${px(i).toFixed(1)} ${py(v).toFixed(1)}`).join('');
  const monthAt = (i: number) => s.month - (list.length - 1 - i);
  const look = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const share = ((e.clientX - box.left) / box.width) * WIDE;
    setAt(Math.max(0, Math.min(list.length - 1, Math.round(((share - 8) / (WIDE - 16)) * (list.length - 1)))));
  };
  const seen = at === null ? null : Math.min(at, list.length - 1);
  return (
    <figure className="pricegraph">
      <svg viewBox={`0 0 ${WIDE} ${HIGH}`} role="img" aria-label={`The price of ${x.name.toLowerCase()} in the last ${list.length} months: from ${perTonne(usual * Math.min(...list))} to ${perTonne(usual * Math.max(...list))}, now ${perTonne(usual * list[list.length - 1])}`} onPointerMove={look} onPointerDown={look} onPointerLeave={() => setAt(null)}>
        <path d={`M0 ${HIGH - 6}H${WIDE}`} stroke="#ead7c6" strokeWidth={1.5} />
        <path d={`M0 ${py(1)}H${WIDE}`} stroke="#b79f90" strokeWidth={1.2} strokeDasharray="4 4" />
        {list.length > 1 && <><path d={`${line}L${px(list.length - 1)} ${HIGH - 6}L${px(0)} ${HIGH - 6}z`} fill="#17707f" opacity={0.1} /><path d={line} fill="none" stroke="#17707f" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" /></>}
        {seen !== null && <path d={`M${px(seen)} 4V${HIGH - 6}`} stroke="#74525a" strokeWidth={1} />}
        <circle cx={px(seen ?? list.length - 1)} cy={py(list[seen ?? list.length - 1])} r={4.5} fill="#17707f" stroke="#fff" strokeWidth={2} />
      </svg>
      <figcaption>{seen !== null ? <><b>{perTonne(usual * list[seen])}</b> in {shortMonth(data, monthAt(seen))}</> : <>Dashed line: the usual {perTonne(usual)}</>}</figcaption>
    </figure>
  );
}

const RULES: { id: SellRule; name: string; note: string }[] = [
  { id: 'hand', name: 'I sell', note: 'Nothing is sold without you.' },
  { id: 'good', name: 'Good price', note: 'The office sells as long as the price is good.' },
  { id: 'always', name: 'At once', note: 'The office sells everything in the month when it lands.' },
];

/** How much can be sold before the price is no longer a good one, in whole tonnes. */
function goodAmount(rules: GameData, s: GameState, id: string): number {
  let n = 0;
  while (n < s.market.stock[id] && sale(rules, s.market, id, n + 1).level >= data.market.office.goodFrom) n++;
  return n;
}

function Sell({ play, rules, x, n }: { play: Play; rules: GameData; x: Material; n: number }) {
  const s = play.game;
  const { millions, level } = sale(rules, s.market, x.id, n);
  return (
    <button type="button" aria-label={`Sell ${tonnes(n)} of ${x.name.toLowerCase()} for ${money(millions)}`} onClick={() => play.act({ do: 'sell', ore: x.id, tonnes: n })}>
      <span>Sell {tonnes(n)}</span><b>+{money(millions)}</b><small>then {perTonne(usualPrice(rules, x.id) * level)}</small>
    </button>
  );
}

function Price({ play, rules, x, digs }: { play: Play; rules: GameData; x: Material; digs: ReturnType<typeof diggers> }) {
  const s = play.game;
  const now = priceNow(rules, s, x.id);
  const usual = usualPrice(rules, x.id);
  const percent = Math.round(100 * (now / usual - 1));
  const have = s.market.stock[x.id];
  const good = goodAmount(rules, s, x.id);
  // a small bite, as much as the price bears, and everything
  const amounts = [...new Set([...(good >= 20 ? [10] : []), good >= 5 ? good : 10, have])].filter(n => n <= have && (n === have || have - n >= 5)).sort((a, b) => a - b);
  const rule = s.market.rules[x.id] ?? 'hand';
  const news = s.market.news.map(n => ({ ...n, is: data.market.news.list.find(y => y.id === n.id)! })).filter(n => n.is?.ore === x.id);
  const mines = digs.filter(d => d.ore === x.id);
  return (
    <article className="job metalcard">
      <header>
        <Ingot colour={x.colour!} size={48} />
        <div>
          <h4>{x.name}</h4>
          <p className="note">{mines.length > 0 ? `You dig ${tonnes(Math.round(10 * mines.reduce((n, m) => n + m.tonnes, 0)) / 10)} a month` : foundIn(x.id)}</p>
        </div>
        <strong>{perTonne(now)}<small className={percent >= 10 ? 'up' : percent <= -10 ? 'down' : ''}>{percent === 0 ? 'usual price' : `${percent > 0 ? '\u25b2' : '\u25bc'} ${Math.abs(percent)}%`}</small></strong>
      </header>
      <Graph s={s} x={x} usual={usual} />
      {news.map(n => <details key={n.id} className="marketnews"><summary><b>{n.is.title}</b><small>until {shortMonth(data, n.until)}</small></summary><p>{n.is.text}</p></details>)}
      <p className="stockline"><b>{have > 0 ? tonnes(have) : 'Nothing'}</b> on Earth</p>
      {have > 0 && (
        <div className="sellrow">
          {amounts.map(n => <Sell key={n} play={play} rules={rules} x={x} n={n} />)}
        </div>
      )}
      <div className="salesrule" role="group" aria-label={`Who sells ${x.name.toLowerCase()}?`}>
        {RULES.map(r => <button key={r.id} type="button" className={rule === r.id ? 'on' : ''} aria-pressed={rule === r.id} title={r.note} onClick={() => play.act({ do: 'sellRule', ore: x.id, rule: r.id })}>{r.name}</button>)}
      </div>
    </article>
  );
}

/** What lies in the towns, and the ships that could take it home. */
function WayHome({ s, digs }: { s: GameState; digs: ReturnType<typeof diggers> }) {
  const coming = [...s.market.coming].sort((a, b) => a.lands - b.lands);
  return (
    <section className="wayhome">
      <h3>On the way to Earth</h3>
      <ul className="homeward">
        {data.worlds.filter(w => !w.of && w.freight && isOpen(w)).map(w => {
          const plan = freightPlan(data, s, w.id, true)!;
          const lives = placesOn(s, w.id).some(t => s.colonies[t].people > 0);
          if (!lives || (plan.ready === 0 && plan.ships === 0 && !digs.some(d => placesOn(s, w.id).includes(d.town)))) return null;
          const each = Math.round(worldOf(rulesFor(data, s, w.id), w.id).freight!.eachShip);
          const opens = nextWindow(w, windowOpen(w, s.month) ? s.month : s.month + 1);
          const left = Math.round((plan.ready - plan.load.reduce((n, l) => n + l.tonnes, 0)) * 10) / 10;
          return (
            <li key={w.id}>
              <b>{tonnes(plan.ready)} wait on {w.name}</b>
              <span>{[
                plan.eachMonth > 0 ? `${Math.round(plan.eachMonth)} t leave every month` : '',
                each > 0 ? (plan.ships > 0 ? `${plan.ships} empty ${plan.ships === 1 ? 'ship leaves' : 'ships leave'} in ${shortMonth(data, opens)}, ${each} t each` : `No empty ship waits there. The next one you land will take ${each} t`) : '',
              ].filter(Boolean).join('. ')}</span>
              {each > 0 && plan.ships > 0 && left >= 1 && <small className="problem">{tonnes(left)} will have to wait.</small>}
            </li>
          );
        })}
        {coming.slice(0, 6).map((c, i) => (
          <li key={`${c.from}${c.lands}${i}`}>
            <b>{shortMonth(data, c.lands)}</b>
            <span>{tonnesInWords(data, c.tonnes)} from {data.worlds.find(w => w.id === c.from)!.name}</span>
          </li>
        ))}
        {coming.length > 6 && <li className="note">and {coming.length - 6} more</li>}
      </ul>
      {coming.length === 0 && <p className="note">No metal is flying at the moment.</p>}
    </section>
  );
}

export type MarketPart = 'market' | 'trade' | 'tours' | 'shop';
const PARTS: [MarketPart, string][] = [['market', 'Metal'], ['trade', 'Routes'], ['tours', 'Tours'], ['shop', 'Shop']];
/** Four things are sold: metal to Earth, wares between the player's own worlds, tours, and rockets with their ideas. */
export const MarketTabs = ({ now, go }: { now: MarketPart; go: (x: MarketPart) => void }) => (
  <div className="tabs four">{PARTS.map(([id, name]) => <button key={id} type="button" className={now === id ? 'on' : ''} aria-pressed={now === id} onClick={() => now !== id && go(id)}>{name}</button>)}</div>
);

export function Market({ play, visit, tab, close }: { play: Play; visit: (world: string) => void; /** opens another part of the market */ tab: (x: MarketPart) => void; close: () => void }) {
  const s = play.game;
  const rules = rulesFor(data, s);
  const digs = diggers(s);
  const mine = (x: Material) => s.market.stock[x.id] > 0 || digs.some(d => d.ore === x.id) || s.market.coming.some(c => c.tonnes[x.id] > 0) || data.worlds.some(w => s.colonies[w.id].materials[x.id] >= 0.1);
  const all = metals(data);
  const [yours, others] = [all.filter(mine), all.filter(x => !mine(x))];
  const sold = usualSales(s);
  const towns = data.worlds.filter(w => isOpen(w) && s.colonies[w.id].people > 0 && w.vein);
  const kind = (w: string) => cargoFor(rulesFor(data, s, w), s, worldOf(data, w)).find(k => k.digsVein);
  return (
    <Panel wide title="Market" note={sold >= 0.1 ? `Metal brought in about ${money(sold)} a month in the last two years.` : 'Earth pays well for metal from other worlds.'} onClose={close}>
      <MarketTabs now="market" go={tab} />
      {yours.length === 0 && (
        <section className="firstmine">
          <p><b>Nobody digs yet.</b> Send a mine on the next ship, or let a steelworks build one. {towns.length > 1 ? 'Each of your towns has its own metal:' : 'Every kind of land has its own metal:'}</p>
          <ul className="veins">{towns.filter(w => kind(w.id)).map(w => <li key={w.id}><Ingot colour={data.materials.find(m => m.id === w.vein!.of)!.colour!} size={34} /><span><b>{data.materials.find(m => m.id === w.vein!.of)!.name}</b> under {townName(w)}</span><button type="button" className="btn quiet small" onClick={() => visit(w.id)}>Go there</button></li>)}</ul>
        </section>
      )}
      {yours.length > 0 && <div className="jobs metals">{yours.map(x => <Price key={x.id} play={play} rules={rules} x={x} digs={digs} />)}</div>}
      {yours.length > 0 && <WayHome s={s} digs={digs} />}
      {digs.length > 0 && (
        <More label="Your mines">
          <ul className="minelist">
            {digs.map((d, i) => <li key={i}><span>{townName(data.worlds.find(w => w.id === d.town)!)}</span><span>{tonnes(d.tonnes)} of {data.materials.find(m => m.id === d.ore)!.name.toLowerCase()} a month</span><span className={d.left === 0 ? 'problem' : ''}>{d.left === null ? 'never empty' : d.left === 0 ? 'empty, move it' : `${d.left} months left`}</span></li>)}
          </ul>
        </More>
      )}
      {others.length > 0 && (
        <More label={yours.length ? 'Metals you do not have yet' : 'What each metal costs'}>
          <ul className="minelist">{others.map(x => <li key={x.id}><span><Ingot colour={x.colour!} size={26} /> <b>{x.name}</b></span><span>{perTonne(priceNow(rules, s, x.id))} a tonne</span><span>{foundIn(x.id)}</span></li>)}</ul>
        </More>
      )}
      <More label="How does the market work?">
        <p>Every tonne you sell lowers the price a little. It comes back by itself, about half of the way in a year. So it pays to sell several metals, and not too much of one in the same month.</p>
        <p>News from Earth moves the prices too. The sales office takes {data.market.office.commissionPercent}% of what it sells. For “Good price” it sells while a tonne brings {Math.round(100 * data.market.office.goodFrom)}% of the usual price or more.</p>
        <p>Every ship you land on {data.worlds.find(w => w.freight && w.freight.eachShip > 0)!.name} flies home empty at the next window, and takes metal along. None leave during a final test.</p>
      </More>
    </Panel>
  );
}
