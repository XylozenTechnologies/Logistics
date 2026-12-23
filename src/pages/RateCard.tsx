import { useState } from 'react';
import { useStore } from '../store';
import { BASIS_LABEL, currentRate, money, priceText, today, type Route, type Vehicle } from '../rates';
import RateEditor from '../RateEditor';

export default function RateCard() {
  const { data } = useStore();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<{ route: Route; vehicle: Vehicle }>();
  const vehicles = data.vehicles.filter((v) => v.active);
  const routes = data.routes.filter((r) => r.active).sort((a, b) => a.destination.localeCompare(b.destination));
  const shown = routes.filter((r) => r.destination.toLowerCase().includes(q.toLowerCase()));
  const missing = routes.reduce((n, r) => n + vehicles.filter((v) => !currentRate(data.rates, r.id, v.id, today())).length, 0);

  const exportCsv = () => {
    const cell = (v: unknown) => {
      const s = String(v);
      return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
    };
    const rows = [['Source', 'Destination', 'Vehicle', 'Capacity (t)', 'Basis', 'Rate', 'Effective from']];
    for (const r of routes) for (const v of vehicles) {
      const x = currentRate(data.rates, r.id, v.id, today());
      rows.push([r.source, r.destination, `${v.make} ${v.model}`, String(v.capacityT), x ? BASIS_LABEL[x.basis] : '', x ? priceText(x) : 'No rate', x?.effectiveFrom ?? '']);
    }
    const url = URL.createObjectURL(new Blob(['\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' }));
    Object.assign(document.createElement('a'), { href: url, download: `rate-card-${today()}.csv` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <>
      <div className="bar">
        <h1>Rate card</h1>
        <button type="button" onClick={exportCsv} disabled={!routes.length || !vehicles.length}>Export CSV</button>
      </div>
      <p className="muted">Rates in force today. {missing ? `${missing} ${missing === 1 ? 'combination has' : 'combinations have'} no rate. ` : ''}Select any cell to add or change it.</p>
      <input className="search" type="search" aria-label="Search destinations" placeholder="Search destinations" value={q} onChange={(e) => setQ(e.target.value)} />
      {!vehicles.length || !shown.length ? <p className="empty">{!vehicles.length ? 'Add a vehicle first.' : 'No destinations to show.'}</p> : (
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th scope="col">Destination</th>
                {vehicles.map((v) => <th scope="col" key={v.id}>{v.make} {v.model}<span className="muted">{v.capacityT} t</span></th>)}
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id}>
                  <th scope="row">{r.destination}</th>
                  {vehicles.map((v) => {
                    const x = currentRate(data.rates, r.id, v.id, today());
                    return (
                      <td key={v.id}>
                        <button type="button" className={x ? '' : 'none'} aria-label={`${r.destination}, ${v.make} ${v.model}: ${x ? priceText(x) : 'no rate'}`} onClick={() => setOpen({ route: r, vehicle: v })}>
                          {!x ? 'Add rate' : x.basis === 'slab'
                            ? <>{money(Math.min(...x.slabs.map((s) => s.amount)))}–{money(Math.max(...x.slabs.map((s) => s.amount)))}<span>by load</span></>
                            : <>{money(x.amount)}<span>per {x.basis}</span></>}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {open && <RateEditor {...open} onClose={() => setOpen(undefined)} />}
    </>
  );
}
