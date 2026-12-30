import { breakCost, contractKind, freePads, gameData as data, investorOffer, monthName, nextWindow, offersThisMonth, padIsBuilt, padsFreeBy, payoutOn, payPercent, pricesFallFrom, satelliteIncome, shortMonth, type Pad } from '../../sim';
import { Do, money, signed, Tag } from '../parts';
import type { Play } from '../useGame';

export function Company({ play }: { play: Play }) {
  const s = play.game;
  const { settings } = data;
  const world = data.worlds[0];
  const window = nextWindow(world, s.month + 1);
  const offers = offersThisMonth(data, s);
  const free = freePads(s);
  const percent = payPercent(data, s.month);
  // If this is the only pad that would be free for the window, a long contract closes the door to Mars.
  const lastPad = free.length > 0 && padsFreeBy(s, window) <= 1;
  const best = Math.max(...offers.filter(o => !lastPad || o.freeForWindow).map(o => o.likelyPay));
  const working = s.satellites.filter(b => b.worksFrom <= s.month).length;
  const nextBatch = settings.satellites.earnMillions[s.satellites.length];

  return (
    <>
      <section>
        <h2>Launch pads</h2>
        <p className="lead">
          Everything you launch needs a free pad: customers, satellites and Mars ships.
          {free.length > 0 && <strong> {free.length === 1 ? 'One pad is' : `${free.length} pads are`} empty.</strong>}
        </p>
        <div className="pads">
          {s.pads.map(pad => (
            <PadCard key={pad.id} play={play} pad={pad} window={window} />
          ))}
          {s.pads.length < settings.pads.most && (
            <article className="pad new">
              <h3>Another pad</h3>
              <p>Ready next month. You can have up to {settings.pads.most}.</p>
              <Do play={play} action={{ do: 'buildPad' }} quiet>
                Build for {money(settings.pads.priceMillions)}
              </Do>
            </article>
          )}
        </div>
      </section>

      <section>
        <h2>Customers this month</h2>
        <p className="lead">The price is fixed when you sign, and offers change every month. A failed launch costs {money(settings.contracts.failureCostMillions)} and ends the contract.</p>
        <p className="lead">
          {percent === 100
            ? `Prices hold until the end of ${pricesFallFrom(data) - 1}. After that rockets get cheaper, and new contracts pay less every January.`
            : `Rockets keep getting cheaper, so new contracts now pay ${percent}% of what they paid at the start.`}
        </p>
        <div className="offers">
          {offers.map(o => (
            <article key={o.kind.id} className="offer">
              <h3>{o.kind.name}</h3>
              <p className="big">
                {money(o.pay)} <small>a month</small>
              </p>
              {lastPad && !o.freeForWindow ? (
                <Tag tone="bad">Leaves no pad free for {world.name}</Tag>
              ) : (
                o.likelyPay === best && <Tag tone="good">Pays best after failures</Tag>
              )}
              <ul>
                <li>{o.kind.months} months, until {monthName(data, o.endsMonth)}</li>
                <li>Fails in {o.kind.failPercent}% of months. Likely pay {money(o.likelyPay)}</li>
                <li className={o.freeForWindow ? 'yes' : 'no'}>
                  {o.freeForWindow ? 'Pad is free again for the' : 'Pad is busy during the'} {shortMonth(data, window)} {world.name} window
                </li>
              </ul>
              <p className="note">{o.kind.note}</p>
              {free.length > 0 ? (
                <Do play={play} action={{ do: 'sign', pad: free[0].id, contract: o.kind.id }}>
                  Sign on pad {free[0].id}
                </Do>
              ) : (
                <small>No pad is free.</small>
              )}
            </article>
          ))}
        </div>
      </section>

      <Investors play={play} />

      <section className="split">
        <div>
          <h2>Your own satellites</h2>
          <p>
            {working === 0 ? 'None are working yet.' : `${working} ${working === 1 ? 'batch earns' : 'batches earn'} ${money(satelliteIncome(data, s))} a month.`}{' '}
            Each batch works for {settings.satellites.lastMonths / 12} years and uses a pad for one month.
          </p>
          {nextBatch !== undefined && <p>The next batch would earn {money(nextBatch)} a month, or {money(nextBatch * settings.satellites.lastMonths)} in all.</p>}
          <Do play={play} action={{ do: 'launchSatellites' }} quiet>
            Launch a batch for {money(settings.satellites.priceMillions)}
          </Do>
        </div>
        <div>
          <h2>Last month's money</h2>
          {s.lastMoney.length === 0 ? (
            <p>Nothing yet. Press Next month.</p>
          ) : (
            <table className="sums">
              <tbody>
                {s.lastMoney.map(l => (
                  <tr key={l.label + l.kind}>
                    <td>{l.label}</td>
                    <td>{signed(l.amount)}</td>
                  </tr>
                ))}
                <tr className="total">
                  <td>Change</td>
                  <td>{signed(s.history[s.history.length - 1].net)}</td>
                </tr>
              </tbody>
            </table>
          )}
        </div>
      </section>
    </>
  );
}

function Investors({ play }: { play: Play }) {
  const { confidence, log, profit } = play.game.investors;
  const { giveMoneyAt, askingCosts, yearlyLetter, payout } = data.investors;
  const owed = payoutOn(data, play.game.cash);
  return (
    <section className="investors">
      <h2>Investors</h2>
      <div className="split">
        <div>
          <p className="percent">
            {confidence} <small>confidence out of 100</small>
          </p>
          <div className="lasts" aria-hidden="true">
            <i className={`bar ${confidence >= giveMoneyAt ? 'good' : 'bad'}`} style={{ width: `${confidence}%` }} />
            <i className="landing" style={{ left: `${giveMoneyAt}%` }} />
          </div>
          <p className="note">
            Below the line at {giveMoneyAt} they give no more money. They can never close your company. Asking costs {askingCosts} points.
          </p>
          <Do play={play} action={{ do: 'askInvestors' }} quiet>
            Ask for {money(investorOffer(data, play.game))}
          </Do>
        </div>
        <div>
          <h3>What changed their minds</h3>
          {log.length === 0 && <p>Nothing yet.</p>}
          <table className="sums">
            <tbody>
              {log
                .slice(-5)
                .reverse()
                .map((l, i) => (
                  <tr key={i}>
                    <td>
                      {l.why}, {shortMonth(data, l.month)}
                    </td>
                    <td className={l.points > 0 ? 'yes' : 'no'}>{l.points > 0 ? `+${l.points}` : `\u2212${-l.points}`}</td>
                  </tr>
                ))}
            </tbody>
          </table>
          <p className="note">
            So far this year you have {profit >= 0 ? 'made' : 'lost'} {money(Math.abs(profit))}. Every January, each {money(yearlyLetter.millionsForEachPoint)} moves them one point. Launch pads and satellites do not count as losses. Mars ships
            and research do.
          </p>
          <p className="note">
            Every January they also take {payout.sharePercent}% of any cash above {money(payout.cashAboveMillions)}, because money you do not use belongs to them.
            {owed > 0 && <strong> With today’s cash that would be {money(owed)}.</strong>}
          </p>
        </div>
      </div>
    </section>
  );
}

function PadCard({ play, pad, window }: { play: Play; pad: Pad; window: number }) {
  const s = play.game;
  const job = pad.job;
  const state = !padIsBuilt(s, pad) ? 'building' : !job ? 'empty' : job.kind === 'contract' ? 'busy' : 'launching';
  return (
    <article className={`pad ${state}`}>
      <Rocket on={state === 'busy' || state === 'launching'} />
      <h3>Pad {pad.id}</h3>
      {state === 'building' && <p>Being built. Ready in {shortMonth(data, pad.readyMonth)}.</p>}
      {state === 'empty' && <p>Empty. Sign a customer below, or keep it free for your own launches.</p>}
      {job?.kind === 'launch' && <p>{job.what} this month.</p>}
      {job?.kind === 'contract' && (
        <>
          <p>
            <strong>{contractKind(data, job.contract).name}</strong>
            <br />
            {money(job.pay)} a month until {shortMonth(data, job.endsMonth)}
          </p>
          <p className={job.endsMonth <= window ? 'yes' : 'no'}>{job.endsMonth <= window ? 'Free for the next window' : 'Busy during the next window'}</p>
          <details>
            <summary>End it early</summary>
            <Do play={play} action={{ do: 'breakContract', pad: pad.id }} quiet>
              Pay {money(breakCost(data, s, pad.id))} to break it
            </Do>
          </details>
        </>
      )}
    </article>
  );
}

function Rocket({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 60 70" className="rocket" aria-hidden="true">
      <rect x="6" y="62" width="48" height="5" className="ground" />
      <path d="M46 62V16h4v46M46 22h-9M46 38h-9" className="tower" />
      {on && (
        <g className="body">
          <path d="M22 58V24c0-9 5-16 8-19 3 3 8 10 8 19v34z" />
          <path d="M22 46l-6 12h6zM38 46l6 12h-6z" className="fin" />
          <circle cx="30" cy="27" r="4" className="porthole" />
        </g>
      )}
    </svg>
  );
}
