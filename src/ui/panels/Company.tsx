// The Earth side: launch pads, customers, satellites and investors.
import { contractKind, freePads, gameData as data, investorOffer, monthName, offersThisMonth, padIsBuilt, satelliteIncome, shortMonth } from '../../sim';
import { Do, money, Panel, signed } from '../parts';
import type { Play } from '../useGame';

export function Company({ play, close }: { play: Play; close: () => void }) {
  const s = play.game;
  const free = freePads(s);
  const offers = offersThisMonth(data, s);
  return (
    <Panel wide title="Company" note="Rockets for customers pay for everything on Mars." onClose={close}>
      <h3>Launch pads</h3>
      <ul className="pads">
        {s.pads.map(p => (
          <li key={p.id} className={p.job ? 'busy' : ''}>
            <b>Pad {p.id}</b>
            <span>{!padIsBuilt(s, p) ? `Ready in ${shortMonth(data, p.readyMonth)}` : p.job?.kind === 'contract' ? `${contractKind(data, p.job.contract).name}, ${money(p.job.pay)} a month until ${shortMonth(data, p.job.endsMonth)}` : p.job ? p.job.what : 'Free'}</span>
          </li>
        ))}
      </ul>
      <Do play={play} action={{ do: 'buildPad' }} quiet>Build another pad for {money(data.settings.pads.priceMillions)}</Do>
      <h3>Customers {free.length ? '' : '(every pad is busy)'}</h3>
      <div className="offers">
        {offers.map(o => (
          <article key={o.kind.id}>
            <h4>{o.kind.name}</h4>
            <p className="makes">{money(o.pay)} a month</p>
            <p>{o.kind.months} months, until {monthName(data, o.endsMonth)}. {o.freeForWindow ? 'Done before the next Mars window.' : 'The pad will be busy at the next Mars window.'}</p>
            <Do play={play} action={{ do: 'sign', pad: free[0]?.id ?? 0, contract: o.kind.id }}>Sign</Do>
          </article>
        ))}
      </div>
      <h3>Your own satellites</h3>
      <p>{s.satellites.length === 0 ? 'None yet.' : `${s.satellites.length} ${s.satellites.length === 1 ? 'batch earns' : 'batches earn'} ${money(satelliteIncome(data, s))} a month.`}</p>
      <Do play={play} action={{ do: 'launchSatellites' }} quiet>Launch a batch for {money(data.settings.satellites.priceMillions)}</Do>
      <h3>Investors</h3>
      <p>Their confidence is {s.investors.confidence} out of 100. {s.investors.log.slice(-2).map(l => `${l.why} (${l.points > 0 ? '+' : ''}${l.points})`).join('. ')}</p>
      <Do play={play} action={{ do: 'askInvestors' }} quiet>Ask for {money(investorOffer(data, s))}</Do>
      <h3>Last month</h3>
      <table>
        <tbody>
          {s.lastMoney.map(l => <tr key={l.label + l.kind}><td>{l.label}</td><td>{signed(l.amount)}</td></tr>)}
          <tr><th>Together</th><th>{signed(s.lastMoney.reduce((n, l) => n + l.amount, 0))}</th></tr>
        </tbody>
      </table>
    </Panel>
  );
}
