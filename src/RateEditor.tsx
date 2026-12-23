import { useState, type FormEvent } from 'react';
import { uid, useStore } from './store';
import { BASIS_LABEL, currentRate, priceText, saveRate, today, type Basis, type Rate, type Route, type Vehicle } from './rates';
import { Modal, fmtDate } from './ui';

/** Everything about one vehicle and destination: add a price, correct one, or deactivate it. */
export default function RateEditor({ route, vehicle, onClose }: { route: Route; vehicle: Vehicle; onClose: () => void }) {
  const { data, update } = useStore();
  const history = data.rates
    .filter((r) => r.routeId === route.id && r.vehicleId === vehicle.id)
    .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom));
  const live = currentRate(data.rates, route.id, vehicle.id, today());

  const [editing, setEditing] = useState<Rate>();
  const [basis, setBasis] = useState<Basis>(live?.basis ?? 'trip');
  const [amount, setAmount] = useState('');
  const [slabs, setSlabs] = useState([{ upToT: String(vehicle.capacityT), amount: '' }]);
  const [from, setFrom] = useState(today());
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');

  const load = (r?: Rate) => {
    setEditing(r);
    setError('');
    setSaved('');
    setBasis(r?.basis ?? live?.basis ?? 'trip');
    setAmount(r && r.basis !== 'slab' ? String(r.amount) : '');
    setSlabs(r?.slabs.length ? r.slabs.map((s) => ({ upToT: String(s.upToT), amount: String(s.amount) })) : [{ upToT: String(vehicle.capacityT), amount: '' }]);
    setFrom(r?.effectiveFrom ?? today());
    setNote(r?.note ?? '');
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const rows = slabs.map((s) => ({ upToT: Number(s.upToT), amount: Number(s.amount) })).sort((a, b) => a.upToT - b.upToT);
    if (basis === 'slab' && new Set(rows.map((s) => s.upToT)).size !== rows.length) return setError('Two slabs have the same tonne limit. Each limit can be used once.');
    const clash = history.find((r) => r.effectiveFrom === from && r.id !== editing?.id);
    if (clash && !confirm(`A rate already starts on ${fmtDate(from)} (${priceText(clash)}). Replace it?`)) return;
    const rate: Rate = {
      id: editing?.id ?? uid(), routeId: route.id, vehicleId: vehicle.id, basis,
      amount: basis === 'slab' ? 0 : Number(amount), slabs: basis === 'slab' ? rows : [],
      effectiveFrom: from, active: editing?.active ?? true, note: note.trim(),
    };
    update((d) => ({ ...d, rates: saveRate(d.rates, rate) }));
    load();
    setSaved(`Rate saved, effective ${fmtDate(from)}.`);
  };

  const toggle = (r: Rate) => {
    const next = data.rates.map((x) => (x.id === r.id ? { ...x, active: !x.active } : x));
    const after = currentRate(next, route.id, vehicle.id, today());
    const outcome = after ? `Today's rate will be ${priceText(after)}.` : 'There will be no rate for today.';
    if (!confirm(`${r.active ? 'Deactivate' : 'Reactivate'} the rate from ${fmtDate(r.effectiveFrom)}? ${outcome}`)) return;
    update((d) => ({ ...d, rates: next }));
  };

  return (
    <Modal title={`${vehicle.make} ${vehicle.model} to ${route.destination}`} onClose={onClose}>
      <form onSubmit={submit} className="form">
        <h3 className="wide">{editing ? `Correct the rate from ${fmtDate(editing.effectiveFrom)}` : 'Add a rate'}</h3>
        <label>Pricing basis
          <select value={basis} onChange={(e) => setBasis(e.target.value as Basis)}>
            {(Object.keys(BASIS_LABEL) as Basis[]).map((b) => <option key={b} value={b}>{BASIS_LABEL[b]}</option>)}
          </select>
        </label>
        <label>Effective from<input type="date" required value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        {basis === 'slab' ? (
          <fieldset className="wide">
            <legend>Trip price by load</legend>
            {slabs.map((s, i) => (
              <div className="slab" key={i}>
                <label>Up to (tonnes)<input type="number" required min="0.01" step="0.01" value={s.upToT} onChange={(e) => setSlabs(slabs.map((x, j) => (j === i ? { ...x, upToT: e.target.value } : x)))} /></label>
                <label>Price (₹)<input type="number" required min="0.01" step="0.01" value={s.amount} onChange={(e) => setSlabs(slabs.map((x, j) => (j === i ? { ...x, amount: e.target.value } : x)))} /></label>
                <button type="button" disabled={slabs.length === 1} onClick={() => setSlabs(slabs.filter((_, j) => j !== i))}>Remove</button>
              </div>
            ))}
            <button type="button" onClick={() => setSlabs([...slabs, { upToT: '', amount: '' }])}>Add slab</button>
          </fieldset>
        ) : (
          <label className="wide">Rate (₹ per {basis})<input type="number" required min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
        )}
        <label className="wide">Note (optional)<input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Why the rate changed" /></label>
        {error && <p className="error wide">{error}</p>}
        {saved && <p className="ok-note wide" role="status">{saved}</p>}
        <div className="row wide end">
          {editing && <button type="button" onClick={() => load()}>Cancel correction</button>}
          <button className="primary">{editing ? 'Save correction' : 'Save rate'}</button>
        </div>
      </form>

      <h3>Rate history</h3>
      {history.length === 0 ? <p className="muted">No rate has been entered yet.</p> : (
        <ul className="history">
          {history.map((r) => (
            <li key={r.id} className={r.active ? '' : 'off'}>
              <div>
                <strong>{priceText(r)}</strong>
                <span className="muted">
                  From {fmtDate(r.effectiveFrom)}. {!r.active ? 'Deactivated' : r.id === live?.id ? 'In force today' : r.effectiveFrom > today() ? 'Starts later' : 'Replaced'}
                  {r.note && `. ${r.note}`}
                </span>
              </div>
              <div className="row">
                <button type="button" onClick={() => load(r)}>Correct</button>
                <button type="button" onClick={() => toggle(r)}>{r.active ? 'Deactivate' : 'Reactivate'}</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
