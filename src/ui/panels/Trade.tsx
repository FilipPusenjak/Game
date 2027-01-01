// Trade routes: which town makes what, who would like to have it, and the roads and ship lines between them.
import { useState } from 'react';
import {
  joinedTo, joinsTowns, levelOf, midSentence, monthName, routeBetween, routeGives, routeKind, routeName, routePrice, routeRoom, routeRuns, routesAt, routesMost, shortMonth, sizeOf, townName, tradeOpen, tradePlaces, tradePlan, tradeReach, tradeRules, tradeSpirit, wareOf, whyNot, worldOf, wornNow, yardForRoute,
  type Action, type GameState, type Route, type TradePlan, type World,
} from '../../sim';
import { data } from '../data';
import { After, money, More, Panel, signed } from '../parts';
import { TradeNet } from '../scene/TradeNet';
import { WareIcon } from '../scene/Wares';
import type { Play } from '../useGame';
import { MarketTabs } from './Market';

const tonnes = (n: number) => `${n >= 10 || Number.isInteger(n) ? Math.round(n) : n.toFixed(1)} t`;
const nameOf = (id: string) => townName(worldOf(data, id)).replace(/^the /, 'The ');
const perMonth = (n: number) => `${n > 0 ? '+' : n < 0 ? '\u2212' : ''}$${Math.abs(n).toFixed(1)}M a month`;

/** What people in one place have of every ware that somebody else makes. */
function Shelf({ place, places, plan }: { place: World; places: World[]; plan: TradePlan }) {
  const wares = [...new Set(places.filter(p => p.ware !== place.ware).map(p => p.ware!))];
  const wants = plan.wants[place.id];
  return (
    <ul className="shelf">
      {wares.map(id => {
        const got = plan.gets[place.id][id] ?? 0;
        const has = plan.has[place.id].includes(id);
        return (
          <li key={id} className={has ? 'has' : ''} title={`${wareOf(data, id).name}: ${tonnes(got)} of the ${tonnes(wants)} that people would buy`}>
            <WareIcon id={id} size={38} pale={got === 0} />
            <small>{wareOf(data, id).name}</small>
            <span className="bar" aria-hidden="true"><i style={{ width: `${Math.min(100, (100 * got) / Math.max(0.1, wants))}%` }} /></span>
            <small>{tonnes(got)} of {tonnes(wants)}</small>
          </li>
        );
      })}
    </ul>
  );
}

/** A route in a few words: what is there, or what it would cost and bring. */
function Way({ s, from, to, plan, pick }: { s: GameState; from: string; to: World; plan: TradePlan; pick: () => void }) {
  const old = routeBetween(s, from, to.id);
  const why = whyNot(data, s, { do: 'route', from, to: to.id });
  const gives = old ? null : routeGives(data, s, from, to.id);
  const full = old && old.level > 0 && plan.used[old.id] >= plan.room[old.id] - 0.05;
  return (
    <li>
      <button type="button" onClick={pick}>
        <WareIcon id={to.ware!} size={32} />
        <b>{nameOf(to.id)}</b>
        {old ? <span className={full ? 'full' : 'works'}>{old.level === 0 ? `ready in ${shortMonth(data, old.next!.ready)}` : `${tonnes(plan.used[old.id])} of ${tonnes(plan.room[old.id])}${full ? ', full' : ''}`}</span> : why && !why.startsWith('It costs') ? <small>{why}</small> : <span>{money(routePrice(tradeRules(data, s), s, from, to.id))}<small className={gives!.millions > 0 ? 'good' : 'poor'}>{perMonth(gives!.millions)}</small></span>}
      </button>
    </li>
  );
}

function PlaceCard({ s, place, places, plan, pick }: { s: GameState; place: World; places: World[]; plan: TradePlan; pick: (to: string) => void }) {
  const ware = wareOf(data, place.ware!);
  const rules = tradeRules(data, s);
  const sold = plan.list.filter(x => x.from === place.id);
  const out = sold.reduce((n, x) => n + x.tonnes, 0);
  const [have, most] = [routesAt(s, place.id).length, routesMost(rules, place.id)];
  const c = s.colonies[place.id];
  const spirit = tradeSpirit(rules, s, place.id);
  const worn = wornNow(data, c);
  const grumpy = spirit < 1 && levelOf(data, c).effects.some(e => e.change === 'settings.work.handsTimes' && (e.times ?? 1) < 1);
  const line = place.supplyLine?.routePartner;
  const goods = line && Object.keys(line.priceMillions).map(g => data.goods.find(x => x.id === g)!.name.toLowerCase()).join(' and ');
  return (
    <section className="tradecard">
      <header><WareIcon id={ware.id} size={54} /><div><h3>{nameOf(place.id)}</h3><p>{ware.name}: {tonnes(plan.makes[place.id])} a month, {out >= 0.05 ? `${tonnes(out)} sold` : 'nobody gets any yet'}</p></div></header>
      {spirit < 1 && <p className="problem">{worn > 0 ? `${worn}% worn` : ''}{worn > 0 && grumpy ? ' and ' : ''}{grumpy ? levelOf(data, c).name : ''}, so it makes and buys {Math.round(100 * (1 - spirit))}% less.</p>}
      <Shelf place={place} places={places} plan={plan} />
      <h4>Routes from here <small>{have} of {most}</small></h4>
      <ul className="partners">{places.filter(p => p !== place).map(p => <Way key={p.id} s={s} from={place.id} to={p} plan={plan} pick={() => pick(p.id)} />)}</ul>
      {line && <p className={joinedTo(s, place.id, line.world) ? 'ok' : 'note'}>{joinedTo(s, place.id, line.world) ? `Its ${goods} come from ${worldOf(data, line.world).name} now, as long as there is some to spare.` : `If goods can travel here from ${worldOf(data, line.world).name}, its ${goods} come from there too, and no longer from Earth.`}</p>}
      <More label={`About ${midSentence(data, ware.name)}`}>
        <p>{ware.note}</p>
        <p>A tonne brings {money(ware.near)} in another town on the same world, and {money(ware.far)} on another world.</p>
        {place.trade && <p>{place.trade.words}</p>}
      </More>
    </section>
  );
}

/** One button that builds a route or the next size of it, with what it costs and what stands in the way. */
function Build({ play, action, label, note }: { play: Play; action: Action; label: string; note?: string }) {
  const why = whyNot(data, play.game, action);
  return (
    <div className="buildway">
      <button type="button" className={`btn ${note ? 'quiet' : ''}`} disabled={!!why} onClick={() => play.act(action)}>{label}</button>
      {why ? <small className="problem">{why}</small> : note ? <small>{note}</small> : null}
    </div>
  );
}

function RouteCard({ play, from, to, plan, back }: { play: Play; from: string; to: string; plan: TradePlan; back: () => void }) {
  const s = play.game;
  const rules = tradeRules(data, s);
  const ends: [string, string] = [from, to];
  const old: Route | undefined = routeBetween(s, from, to);
  const road = joinsTowns(s, ends);
  const kind = routeKind(rules, ends);
  const level = (old?.level ?? 0) + 1;
  const next = old?.next ? null : kind.sizes[level - 1];
  const gives = next ? routeGives(data, s, from, to) : null;
  const yard = road ? null : yardForRoute(data, s);
  const loads = old ? plan.list.filter(x => x.way.includes(old.id)) : [];
  const price = next ? routePrice(rules, s, from, to) : 0;
  const full = old && old.level > 0 && plan.used[old.id] >= plan.room[old.id] - 0.05;
  const act = { do: 'route' as const, from, to };
  return (
    <section className="tradecard">
      <header><div><h3>{routeName(data, ends)}</h3><p>{old && old.level > 0 ? sizeOf(rules, ends, old.level).name : old ? `${sizeOf(rules, ends, old.next!.level).name}, being built` : road ? 'There is no road yet' : 'There is no ship line yet'}</p></div><button type="button" className="link" onClick={back}>{nameOf(from)}</button></header>
      {old && old.level > 0 && (
        <>
          <div className="stockline"><b className={full ? 'late' : ''}>{tonnes(plan.used[old.id])} of {tonnes(plan.room[old.id])}{full ? ', full' : ''}</b><small>{money(routeRuns(rules, ends, old.level))} a month to run</small></div>
          <span className={`bar tall ${full ? 'full' : ''}`} aria-hidden="true"><i style={{ width: `${(100 * plan.used[old.id]) / plan.room[old.id]}%` }} /></span>
          <ul className="loads">{loads.map((x, i) => <li key={i}><WareIcon id={x.ware} size={26} /><span>{tonnes(x.tonnes)} {nameOf(x.from)} {'\u2192'} {nameOf(x.to)}</span><small>{money(x.millions)}</small></li>)}</ul>
          {loads.length === 0 && <p className="note">Nothing travels here now.</p>}
        </>
      )}
      {old?.next && <p className="line">{sizeOf(rules, ends, old.next.level).name}, ready in {monthName(data, old.next.ready)}.</p>}
      {next && (
        <div className="nextsize">
          <h4>{old ? `Next: ${midSentence(data, next.name)}` : next.name}</h4>
          <dl className="trio"><div><dt>Carries</dt><dd>{tonnes(routeRoom(rules, ends, level))}</dd></div><div><dt>Ready in</dt><dd>{next.months} months</dd></div><div><dt>It brings</dt><dd className={gives!.millions > 0 ? 'good' : 'poor'}>{signed(gives!.millions)}<small> a month</small></dd></div></dl>
          {gives!.wares.length > 0 && <ul className="newwares">{gives!.wares.map(x => <li key={x.place + x.ware}><WareIcon id={x.ware} size={28} /><small>for {nameOf(x.place)}</small></li>)}</ul>}
          <Build play={play} action={act} label={`Build it for ${money(price)}`} />
          {yard && <Build play={play} action={{ ...act, yard: yard.world }} label={`Build it ${worldOf(data, yard.world).name === 'Moon' ? 'on the Moon' : `on ${worldOf(data, yard.world).name}`} for ${money(routePrice(rules, s, from, to, yard.world))}`} note={`The rocket yard takes ${Object.entries(yard.uses).map(([id, n]) => `${n} t of ${data.materials.find(m => m.id === id)!.name.toLowerCase()}`).join(' and ')}.`} />}
          <After play={play} action={act} onlyBad />
          {gives!.millions > 0 && <p className="note">It pays for itself in about {Math.max(1, Math.round(price / gives!.millions / 12))} {Math.round(price / gives!.millions / 12) <= 1 ? 'year' : 'years'}.</p>}
        </div>
      )}
      {!next && !old?.next && <p className="note">It cannot get any bigger.</p>}
      {old && (
        <More label="Close this route">
          <p>Nobody gets any money back. Both places have room for another route then.</p>
          <button type="button" className="btn quiet" onClick={() => { play.act({ do: 'closeRoute', route: old.id }); back(); }}>Close it</button>
        </More>
      )}
    </section>
  );
}

export function Trade({ play, metals, close }: { play: Play; metals: () => void; close: () => void }) {
  const s = play.game;
  const places = tradePlaces(data, s);
  const plan = tradePlan(data, s);
  const [from, setFrom] = useState(places[0].id);
  const [to, setTo] = useState<string | null>(null);
  const reach = tradeReach(data, s);
  const { wish } = s.trade;
  const prize = data.trade.wishes.prize;
  const here = places.find(p => p.id === from) ?? places[0];
  // The first tap chooses a place, and the second one where its route goes.
  const tap = (id: string) => {
    if (to !== null || id === here.id) { setFrom(id); setTo(null); } else setTo(id);
  };
  return (
    <Panel wide title="Market" note={plan.income > 0 ? `Trade between your worlds brings in ${money(plan.income)} a month. The routes cost ${money(plan.cost)}.` : 'Every town makes something that nobody else makes.'} onClose={close}>
      <MarketTabs now="trade" metals={metals} trade={() => undefined} />
      {places.length < 2 ? <p>Trade needs two places where people live.</p> : (
        <div className="tradeview">
          <div>
            <TradeNet game={s} places={places} plan={plan} from={here.id} to={to} tap={tap} pick={r => { setFrom(r.ends[0]); setTo(r.ends[1]); }} />
            <div className="reach"><b>Wares from elsewhere</b><span className="bar tall" aria-hidden="true"><i style={{ width: `${(100 * reach.has) / Math.max(1, reach.all)}%` }} /></span><strong>{reach.has} of {reach.all}</strong></div>
            {wish && places.some(p => p.id === wish.place) && (
              <button type="button" className="wish" onClick={() => { setFrom(wish.place); setTo(null); }}>
                <WareIcon id={wish.ware} size={38} /><span><b>{nameOf(wish.place)} wishes for {midSentence(data, wareOf(data, wish.ware).name)}</b><small>Until {monthName(data, wish.until)}. They would pay {money(prize.cash)}, and be much happier.</small></span>
              </button>
            )}
            <More label="How does trade work?">
              <p>The main job of a town decides what it makes, and two towns with the same job make the same thing. Everybody buys what others make.</p>
              <p>Goods travel over as many routes as they need. Every route has room for only so many tonnes, and every place for only so many routes.</p>
              <p>A tonne pays most on another world. People are happier for every ware of which they get at least {Math.round(100 * data.trade.enough)}% of what they want.</p>
              <p>Worn and unhappy towns make and buy less. Renovate them, and trade comes back.</p>
            </More>
          </div>
          {to && places.some(p => p.id === to) ? <RouteCard key={`${here.id}${to}`} play={play} from={here.id} to={to} plan={plan} back={() => setTo(null)} /> : <PlaceCard s={s} place={here} places={places} plan={plan} pick={setTo} />}
        </div>
      )}
    </Panel>
  );
}

/** A small line for other cards: what a town makes, and how many wares people there have from others. */
export function MadeHere({ game: s, world, open }: { game: GameState; world: World; open: () => void }) {
  const c = s.colonies[world.id];
  if (!world.ware || c.people === 0 || !tradeOpen(data, s)) return null;
  return (
    <button type="button" className="madehere" onClick={open}>
      <WareIcon id={world.ware} size={34} />
      <span>{wareOf(data, world.ware).name}</span>
      <span className="from">{c.wares.length > 0 ? c.wares.map(w => <WareIcon key={w} id={w} size={26} />) : <small>nothing from others</small>}</span>
    </button>
  );
}
