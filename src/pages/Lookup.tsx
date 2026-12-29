import { useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { amountInWords, fmtDotDate } from '../billing';
import { Letterhead } from '../components/Letterhead';
import { shareElementAsPdf } from '../lib/sharePdf';
import { useStore } from '../store';
import { BASIS_LABEL, currentRate, money, nextRate, priceText, quote, today } from '../rates';
import { fmtDate } from '../ui';
import RateEditor from '../RateEditor';

export default function Lookup() {
  const { data } = useStore();
  const [params, setParams] = useSearchParams();
  const [qty, setQty] = useState('');
  const [on, setOn] = useState(today());
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState('');
  const [sharing, setSharing] = useState(false);
  const quoteRef = useRef<HTMLDivElement>(null);

  const vehicles = data.vehicles.filter((v) => v.active);
  const routes = data.routes.filter((r) => r.active).sort((a, b) => a.destination.localeCompare(b.destination));
  const vehicle = vehicles.find((v) => v.id === params.get('vehicle'));
  const route = routes.find((r) => r.id === params.get('to'));
  const sources = [...new Set(routes.map((r) => r.source))];
  const pick = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
    setQty('');
    setCopied('');
  };

  const rate = vehicle && route ? currentRate(data.rates, route.id, vehicle.id, on) : undefined;
  const upcoming = vehicle && route ? nextRate(data.rates, route.id, vehicle.id, on) : undefined;
  const result = rate && quote(rate, qty === '' ? undefined : Number(qty));
  const unit = rate?.basis === 'kg' ? 'kg' : 'tonnes';
  const tonnes = rate?.basis === 'kg' ? Number(qty) / 1000 : Number(qty);
  const overload = vehicle && rate && rate.basis !== 'trip' && tonnes > vehicle.capacityT;

  const text = vehicle && route && rate && result?.ok
    ? `${route.source} to ${route.destination}\n${vehicle.make} ${vehicle.model} (${vehicle.capacityT} t)\n${BASIS_LABEL[rate.basis]}: ${priceText(rate)}\nTotal: ${money(result.total)}${rate.basis === 'trip' ? '' : ` for ${qty} ${unit}`}\nRate as on ${fmtDate(on)}`
    : '';

  const handleSharePdf = async () => {
    if (!quoteRef.current || !vehicle || !route || !result?.ok || sharing) return;
    setSharing(true);
    setCopied('');
    try {
      const slug = (s: string) => s.replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '');
      const filename = `Rate-${slug(route.destination)}-${slug(vehicle.make)}-${slug(vehicle.model)}.pdf`;
      const outcome = await shareElementAsPdf(
        quoteRef.current,
        filename,
        `Rate Quote: ${route.source} to ${route.destination}`,
        `${data.company.name} — ${route.source} to ${route.destination} (${money(result.total)})`,
      );
      if (outcome === 'downloaded') setCopied('PDF downloaded');
    } catch {
      setCopied('Could not generate PDF');
    } finally {
      setSharing(false);
    }
  };

  if (!vehicles.length || !routes.length)
    return <p className="empty">Add at least one <Link to="/vehicles">vehicle</Link> and one <Link to="/routes">destination</Link> to look up rates.</p>;

  return (
    <>
      <h1>Find a rate</h1>
      <div className="lookup">
        <div className="pickers">
          <label>Vehicle
            <select value={vehicle?.id ?? ''} onChange={(e) => pick('vehicle', e.target.value)}>
              <option value="">Choose a vehicle</option>
              {[...new Set(vehicles.map((v) => v.make))].sort().map((make) => (
                <optgroup key={make} label={make}>
                  {vehicles.filter((v) => v.make === make).map((v) => <option key={v.id} value={v.id}>{v.make} {v.model}, {v.capacityT} t</option>)}
                </optgroup>
              ))}
            </select>
          </label>
          <label>Destination
            <select value={route?.id ?? ''} onChange={(e) => pick('to', e.target.value)}>
              <option value="">Choose a destination</option>
              {routes.map((r) => <option key={r.id} value={r.id}>{r.destination}{sources.length > 1 ? ` (from ${r.source})` : ''}</option>)}
            </select>
          </label>
          <label>Rate as on<input type="date" required value={on} onChange={(e) => e.target.value && setOn(e.target.value)} /></label>
          {rate && rate.basis !== 'trip' && (
            <label>Load in {unit}
              <input type="number" inputMode="decimal" min="0" step="any" value={qty} onChange={(e) => { setQty(e.target.value); setCopied(''); }} />
            </label>
          )}
        </div>

        <div className="result" aria-live="polite">
          <div className="sign">
            <span className="from">{route?.source ?? sources[0]}</span>
            <span className="arrow" aria-label="to">➜</span>
            <span className="dest">{route?.destination ?? 'Destination'}</span>
          </div>
          {!vehicle || !route ? <p className="muted pad">Choose a vehicle and a destination to see the rate.</p> : !rate ? (
            <div className="pad">
              <p><strong>No rate for {vehicle.make} {vehicle.model} to {route.destination} on {fmtDate(on)}.</strong></p>
              <button type="button" className="primary" onClick={() => setEditing(true)}>Add this rate</button>
            </div>
          ) : (
            <div className="pad">
              {result!.ok ? (
                <p className="total">{money(result!.total)}<span>{result!.working}</span></p>
              ) : result!.reason === 'need-quantity' ? (
                <p className="total small">{priceText(rate)}<span>Enter the load to calculate the total.</span></p>
              ) : (
                <p className="error">{qty} t is above the highest slab for this rate. Check the load or add a slab.</p>
              )}
              {overload && <p className="error">This load is more than the vehicle's {vehicle.capacityT} t capacity.</p>}
              <dl>
                <div><dt>Vehicle</dt><dd>{vehicle.make} {vehicle.model}</dd></div>
                <div><dt>Capacity</dt><dd>{vehicle.capacityT} t</dd></div>
                <div><dt>Pricing basis</dt><dd>{BASIS_LABEL[rate.basis]}</dd></div>
                <div><dt>Rate</dt><dd>{priceText(rate)}</dd></div>
                <div><dt>Effective from</dt><dd>{fmtDate(rate.effectiveFrom)}</dd></div>
              </dl>
              {upcoming && <p className="warn">Changes to {priceText(upcoming)} from {fmtDate(upcoming.effectiveFrom)}.</p>}
              <div className="row">
                <button type="button" className="primary" disabled={!text} onClick={() => navigator.clipboard.writeText(text).then(() => setCopied('Copied'), () => setCopied('Copying was blocked by the browser'))}>Copy rate</button>
                <button type="button" disabled={!result?.ok || sharing} onClick={handleSharePdf}>
                  {sharing ? 'Preparing PDF…' : 'Share PDF'}
                </button>
                <button type="button" onClick={() => setEditing(true)}>Change rate</button>
                <span role="status" className="muted">{copied}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {route && (
        <section>
          <h2>All vehicles to {route.destination}</h2>
          <ul className="compare">
            {vehicles.map((v) => {
              const r = currentRate(data.rates, route.id, v.id, on);
              return (
                <li key={v.id}>
                  <button type="button" aria-pressed={v.id === vehicle?.id} onClick={() => pick('vehicle', v.id)}>
                    <strong>{v.make} {v.model}</strong>
                    <span className="muted">{v.capacityT} t</span>
                    <span>{r ? priceText(r) : 'No rate'}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {editing && vehicle && route && <RateEditor route={route} vehicle={vehicle} onClose={() => setEditing(false)} />}

      {vehicle && route && rate && result?.ok && (
        <div ref={quoteRef} className="offscreen-pdf" aria-hidden="true">
          <Letterhead company={data.company}>
            <div className="inv-top-grid">
              <div><strong>Route: {route.source} → {route.destination}</strong></div>
              <div className="inv-meta">
                <div>Date : {fmtDotDate(on)}</div>
              </div>
            </div>

            <h2 className="inv-bill-title">RATE QUOTATION</h2>

            <table className="inv-table quote-pdf-table">
              <tbody>
                <tr>
                  <th scope="row">From</th>
                  <td>{route.source}</td>
                </tr>
                <tr>
                  <th scope="row">To</th>
                  <td>{route.destination}</td>
                </tr>
                <tr>
                  <th scope="row">Vehicle</th>
                  <td>{vehicle.make} {vehicle.model}</td>
                </tr>
                <tr>
                  <th scope="row">Capacity</th>
                  <td>{vehicle.capacityT} t</td>
                </tr>
                <tr>
                  <th scope="row">Pricing Basis</th>
                  <td>{BASIS_LABEL[rate.basis]}</td>
                </tr>
                <tr>
                  <th scope="row">Rate</th>
                  <td>{priceText(rate)}</td>
                </tr>
                {rate.basis !== 'trip' && (
                  <tr>
                    <th scope="row">Load Quantity</th>
                    <td>{qty} {unit}</td>
                  </tr>
                )}
                <tr>
                  <th scope="row">Effective From</th>
                  <td>{fmtDate(rate.effectiveFrom)}</td>
                </tr>
                <tr className="quote-total-row">
                  <th scope="row">TOTAL</th>
                  <td><strong>{money(result.total)}</strong> <span className="muted">({result.working})</span></td>
                </tr>
              </tbody>
            </table>

            <p className="inv-words">({amountInWords(result.total)})</p>
            <p className="inv-rcm">{data.company.rcmText}</p>
            <p className="inv-thanks">Thanking You,</p>

            <div className="inv-sign">
              <div className="inv-for">For <strong>{data.company.name.toUpperCase()}</strong></div>
              <div className="inv-sign-space" />
              <div className="inv-sign-label">{data.company.billSignatory}</div>
            </div>
          </Letterhead>
        </div>
      )}
    </>
  );
}
