// The money: investors, and what came in and went out last month.
import { expectedCash, gameData as data, investorOffer, monthName, nextWindow, payoutOn } from '../../sim';
import { Do, money, Panel, signed } from '../parts';
import type { Play } from '../useGame';

export function Company({ play, close }: { play: Play; close: () => void }) {
  const s = play.game;
  const { confidence, log } = s.investors;
  const { giveMoneyAt, payout } = data.investors;
  const window = nextWindow(data.worlds[0], s.month + 1);
  const taken = payoutOn(data, s.cash);
  const [good, bad] = [s.lastMoney.filter(l => l.amount > 0), s.lastMoney.filter(l => l.amount < 0)];
  const most = Math.max(1, ...s.lastMoney.map(l => Math.abs(l.amount)));
  return (
    <Panel title="Company" note={`If you sign nothing more, you will have about ${money(expectedCash(data, s, window))} when the ${data.worlds[0].name} window opens in ${monthName(data, window)}.`} onClose={close}>
      <h3>Investors</h3>
      <div className="mood">
        <i className="bar tall"><i style={{ width: `${confidence}%` }} className={confidence < giveMoneyAt ? 'low' : ''} /><u style={{ left: `${giveMoneyAt}%` }} /></i>
        <p><b>{confidence}</b> out of 100. Below {giveMoneyAt} they give no money.</p>
      </div>
      {log.length > 0 && <ul className="log">{log.slice(-4).reverse().map((l, i) => <li key={i} className={l.points > 0 ? 'up' : 'down'}><b>{l.points > 0 ? '+' : '\u2212'}{Math.abs(l.points)}</b> {l.why}</li>)}</ul>}
      <Do play={play} action={{ do: 'askInvestors' }}>Ask them for {money(investorOffer(data, s))}</Do>
      <p className="note">Asking costs {data.investors.askingCosts} points. Each January they take half of any cash above {money(payout.cashAboveMillions)}{taken > 0 ? `, which would be ${money(taken)} now` : ''}.</p>
      <h3>Last month</h3>
      {s.lastMoney.length === 0 ? <p className="note">Nothing yet.</p> : (
        <ul className="flows">
          {[...good, ...bad].map(l => <li key={l.label + l.kind} className={l.amount < 0 ? 'out' : ''}><span>{l.label}</span><b>{signed(l.amount)}</b><i style={{ width: `${(100 * Math.abs(l.amount)) / most}%` }} /></li>)}
        </ul>
      )}
    </Panel>
  );
}
