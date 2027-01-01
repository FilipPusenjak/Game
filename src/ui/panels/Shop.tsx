// The shop on Earth: one of the player's own rockets in the window, and the people who come in and ask for an idea.
import { useState } from 'react';
import { designOf, fitsTaste, modelKey, modelPlan, monthName, salesEachMonth, shortMonth, showCosts, tasteNow, techOf, rivalIsHere, rocketStats, rulesFor, whyNot, worldOf, type Action, type Design, type GameState } from '../../sim';
import { data } from '../data';
import { After, money, More, Panel, signed } from '../parts';
import { ShopFront } from '../scene/Liner';
import { Rocket, RocketPicture, rocketHeight } from '../scene/Rocket';
import type { Play } from '../useGame';
import { MarketTabs, type MarketPart } from './Market';

/** How often somebody orders one, in words that mean something. */
export function howOften(orders: number): string {
  if (orders < 0.004) return 'Nobody';
  const months = Math.round(1 / orders);
  return months <= 1 ? 'Every month' : months >= 48 ? 'Hardly ever' : `Every ${months} months`;
}
const likes = (fit: number) => (fit >= 0.75 ? 'They love it' : fit >= 0.45 ? 'They like it' : fit >= 0.2 ? 'Not quite' : 'Not at all');

/** The rocket behind the glass, with its price on a card. */
function Window({ build, paint, name, price }: { build: Record<string, string> | null; paint: number; name: string; price: string }) {
  const tall = build ? rocketHeight(build) : 1;
  const k = 92 / Math.max(190, tall);
  return (
    <svg className="shopwindow" viewBox="0 0 360 250" role="img" aria-label={build ? `${name} stands in the window for ${price}` : 'The window is empty'}>
      <ShopFront>
        {build && (
          <>
            <ellipse cx={130} cy={196} rx={34} ry={7} fill="#b0476b" /><path d="M96 196v6a34 7 0 0 0 68 0v-6z" fill="#8a2c52" />
            <g transform={`translate(130 190) scale(${k})`}><Rocket parts={build} paint={paint} /></g>
            <g transform="translate(196 176) rotate(-7)"><path d="M-25 -13h50v27h-50z" fill="#fffaf4" stroke="#3a2230" strokeWidth={2} /><text y={6} textAnchor="middle" fontSize={15} fontWeight={700} fontFamily="Fredoka, sans-serif" fill="#3a2230">{price}</text></g>
          </>
        )}
      </ShopFront>
    </svg>
  );
}

function Buyer({ play }: { play: Play }) {
  const s = play.game;
  const { buyer } = s.sales;
  if (!buyer) return null;
  const who = data.sales.ideas.buyers[buyer.who];
  const t = techOf(data, buyer.idea);
  const row = data.science.rows.find(r => r.id === t.row);
  const { sell, give } = data.sales.ideas;
  const vane = rivalIsHere(data, s) ? (n: number) => `, ${data.rival.short} ${n === 1 ? 'a month' : `${n} months`} faster` : () => '';
  const ways: [Action & { do: 'buyer' }, string, string][] = [
    [{ do: 'buyer', answer: 'sell' }, `Sell it for ${money(buyer.millions)}`, `Confidence \u2212${Math.abs(sell.confidence)}${vane(sell.helpsThem)}`],
    [{ do: 'buyer', answer: 'give' }, 'Give it to everybody', `Confidence +${give.confidence}, ${give.science} science${vane(give.helpsThem)}`],
    [{ do: 'buyer', answer: 'keep' }, 'Keep it', 'Somebody else will ask for something else'],
  ];
  return (
    <section className="tradecard buyercard">
      <header>
        <svg width={54} height={54} viewBox="0 0 54 54" aria-hidden="true"><circle cx={27} cy={27} r={27} fill={row?.colour ?? '#6b6480'} /><path d="M27 10a13 13 0 0 1 7 24v5H20v-5a13 13 0 0 1 7 -24zM21 43h12M23 47h8" fill="none" stroke="#fff" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" /></svg>
        <div><h3>{who.name}</h3><p>would like “{t.name}”</p></div>
      </header>
      <p className="note">{who.says} Until {monthName(data, buyer.until)}.</p>
      <ul className="ideaways">{ways.map(([action, label, note]) => <li key={action.answer}><button type="button" className={action.answer === 'sell' ? 'btn' : 'btn quiet'} onClick={() => play.act(action)}>{label}</button><small>{note}</small></li>)}</ul>
      <More label={`What is “${t.name}”?`}><p>{t.note}</p><p>You keep it yourself, whatever you answer. An idea can be sold only once.</p></More>
    </section>
  );
}

const Fit = ({ n }: { n: number }) => <span className="bar" aria-hidden="true"><i style={{ width: `${100 * n}%`, background: n >= 0.45 ? 'var(--green)' : undefined }} /></span>;

/** One of the player's own rockets. */
function Model({ s, design, on, pick }: { s: GameState; design: Design; on: boolean; pick: () => void }) {
  const fit = fitsTaste(data, rocketStats(data, s, design.build), tasteNow(data, s));
  const shown = s.sales.model && modelKey(s.sales.model.build) === modelKey(design.build);
  return (
    <button type="button" className={on ? 'on' : ''} aria-pressed={on} onClick={pick}>
      <RocketPicture parts={design.build} paint={design.paint} height={92} />
      <b>{design.name}</b><Fit n={fit} /><small>{shown ? 'in the window' : likes(fit)}</small>
    </button>
  );
}

export function Shop({ play, tab, draw, close }: { play: Play; tab: (x: MarketPart) => void; /** opens the rocket workshop */ draw: () => void; close: () => void }) {
  const s = play.game;
  const rules = rulesFor(data, s);
  const { model } = s.sales;
  const taste = tasteNow(data, s);
  const inside = model && s.designs.find(d => modelKey(d.build) === modelKey(model.build));
  const [chosen, setChosen] = useState<number | null>(null);
  const [tag, setTag] = useState<string | null>(null);
  const price = tag ?? model?.price ?? 'fairPrice';
  // What is on the screen: a drawing that was just tapped, or else what stands in the window.
  const design = chosen !== null ? designOf(s, chosen) : inside || (model ? undefined : s.designs[0]);
  const shown = design ?? (model ? { id: -1, name: model.name, paint: model.paint, build: model.build } : null);
  const plan = shown && modelPlan(data, s, { build: shown.build, price });
  const inWindow = !!model && !!shown && modelKey(model.build) === modelKey(shown.build);
  const same = inWindow && model.price === price;
  const action: Action = { do: 'model', design: design?.id ?? null, price };
  const why = design && !same ? whyNot(data, s, action) : null;
  const costs = shown ? showCosts(rules, s, shown.build) : 0;
  const soldIdeas = Object.entries(s.sales.ideas);
  const monthly = Math.round(10 * salesEachMonth(data, s)) / 10;
  return (
    <Panel wide title="Market" note={model ? `Your shop ${monthly < 0 ? 'costs' : 'brings'} about ${money(Math.abs(monthly))} a month. ${s.sales.sold} ${s.sales.sold === 1 ? 'rocket' : 'rockets'} sold so far.` : 'Other companies would like rockets like yours.'} onClose={close}>
      <MarketTabs now="shop" go={tab} />
      <div className="tradeview">
        <div className="shopfloor">
          {taste && <p className="taste"><b>Buyers look for: {taste.name.toLowerCase()}</b><small>{taste.note}</small></p>}
          <Window build={shown?.build ?? null} paint={shown?.paint ?? 0} name={shown?.name ?? ''} price={plan ? money(plan.price) : ''} />
          <div className="models" role="group" aria-label="Your drawings">{s.designs.map(d => <Model key={d.id} s={s} design={d} on={d === design} pick={() => setChosen(d.id)} />)}</div>
          <button type="button" className="btn quiet" onClick={draw}>Draw another rocket</button>
        </div>
        <div className="shopside">
          <Buyer play={play} />
          {shown && plan && (
            <section className="tradecard">
              <header><div><h3>{shown.name}</h3><p>{same ? 'stands in the window' : inWindow ? 'for another price' : 'could stand in the window'}</p></div></header>
              <div className="cabins prices" role="group" aria-label="Price">
                {rules.sales.models.prices.map(p => <button key={p.id} type="button" className={p.id === price ? 'on' : ''} aria-pressed={p.id === price} title={p.note} onClick={() => setTag(p.id)}><b>{p.name}</b><small>{money(modelPlan(data, s, { build: shown.build, price: p.id }).price)}</small></button>)}
              </div>
              <dl className="trio">
                <div><dt>One is sold</dt><dd>{howOften(plan.orders)}</dd></div>
                <div><dt>You keep</dt><dd>{money(Math.round(plan.profit))}</dd></div>
                <div><dt>A month</dt><dd className={plan.orders > 0 ? 'good' : 'poor'}>{signed(Math.round(10 * plan.orders * plan.profit) / 10)}</dd></div>
              </dl>
              {plan.orders < 0.004 && <p className="problem">{plan.fit < 0.3 ? 'Nobody looks for a rocket like this now.' : 'Too dear for what it can do.'}</p>}
              {plan.risk >= 5 && <p className="problem">{plan.risk}% of them will be lost, and everybody will see it.</p>}
              {plan.fresh < 0.95 && <p className="note">Many have seen it already: {Math.round(100 * (1 - plan.fresh))}% less interest.</p>}
              {plan.yard ? <p className="ok">Built on {worldOf(data, plan.yard).name}, which saves {Math.round(100 * data.sales.models.yardSaves)}%.</p> : <p className="note">A rocket yard with metal and fuel to spare would build them {Math.round(100 * data.sales.models.yardSaves)}% cheaper.</p>}
              {design && !same && (
                <div className="buildway">
                  <button type="button" className="btn" disabled={!!why} onClick={() => { play.act(action); setChosen(null); setTag(null); }}>{costs > 0 ? `Put it in the window for ${money(costs)}` : 'Change the price'}</button>
                  {why && <small className="problem">{why}</small>}
                  <After play={play} action={action} onlyBad />
                </div>
              )}
              {model && same && <button type="button" className="link" onClick={() => play.act({ do: 'model', design: null, price })}>Empty the window</button>}
            </section>
          )}
          {!s.sales.buyer && <p className="note">From time to time somebody comes in and asks for one of your ideas.</p>}
          {(s.sales.last.length > 0 || soldIdeas.length > 0) && (
            <More label="What you have sold">
              <ul className="minelist">
                {s.sales.last.map((x, i) => <li key={i}><span>{x.name}</span><span>{money(Math.round(x.millions))}{x.yard ? ', from your own yard' : ''}</span><span>{shortMonth(data, x.month)}</span></li>)}
                {soldIdeas.map(([id, how]) => <li key={id}><span>“{techOf(data, id).name}”</span><span>{how === 'sold' ? 'sold' : 'given to everybody'}</span><span /></li>)}
              </ul>
            </More>
          )}
          <More label="How does the shop work?">
            <p>One of your drawings stands in the window. How well it fits what buyers look for, how new it is and what it costs decide how often somebody orders one. Somebody else builds them, and the difference is yours.</p>
            <p>What buyers look for changes every two or three years. A rocket that everybody has seen sells less. Another set of parts makes it new.</p>
            <p>A new rocket in the window costs {money(data.sales.models.showMillions)}.{rivalIsHere(data, s) ? ` ${data.rival.short} always buys the first one and takes it apart, which makes their next step a month faster.` : ''}</p>
          </More>
        </div>
      </div>
    </Panel>
  );
}
