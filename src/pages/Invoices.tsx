import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { amountInWords, fmtDotDate, type Invoice } from '../billing';
import { money, today } from '../rates';
import { uid, useStore } from '../store';
import { Modal } from '../ui';

function monthBounds(iso = today()) {
  const [y, m] = iso.split('-').map(Number);
  const last = new Date(y, m, 0).getDate();
  const pad = (n: number) => String(n).padStart(2, '0');
  return { from: `${y}-${pad(m)}-01`, to: `${y}-${pad(m)}-${pad(last)}` };
}

export default function InvoicesPage() {
  const { data, update } = useStore();
  const [open, setOpen] = useState(false);

  const customerMap = useMemo(() => new Map(data.customers.map((c) => [c.id, c])), [data.customers]);

  const sorted = useMemo(
    () => [...data.invoices].sort((a, b) => b.date.localeCompare(a.date) || b.billNo.localeCompare(a.billNo)),
    [data.invoices],
  );

  const deleteInvoice = (inv: Invoice) => {
    if (!confirm(`Delete Bill #${inv.billNo}? Its ${inv.tripIds.length} trip challans will become unbilled again.`)) return;
    update((d) => ({
      ...d,
      invoices: d.invoices.filter((x) => x.id !== inv.id),
      trips: d.trips.map((t) => (t.invoiceId === inv.id ? { ...t, invoiceId: undefined } : t)),
    }));
  };

  return (
    <>
      <div className="bar">
        <h1>Monthly Invoices</h1>
        <button
          type="button"
          className="primary"
          disabled={!data.customers.length}
          onClick={() => setOpen(true)}
        >
          Generate bill
        </button>
      </div>
      <p className="muted">
        Consolidate unbilled trip challans for a monthly contract customer into a single bill with RCM declaration and total in words.
      </p>

      {!sorted.length ? (
        <p className="empty">No consolidated bills generated yet.</p>
      ) : (
        <div className="scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Bill No.</th>
                <th>Bill Date</th>
                <th>Customer</th>
                <th>Vehicle / Unit</th>
                <th>Billing Period</th>
                <th className="num">Trips</th>
                <th className="num">Total</th>
                <th className="actions-cell">Actions</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((inv) => {
                const cust = customerMap.get(inv.customerId);
                return (
                  <tr key={inv.id}>
                    <td className="nowrap"><strong>{inv.billNo}</strong></td>
                    <td className="nowrap">{fmtDotDate(inv.date)}</td>
                    <td>{cust?.name ?? 'Unknown'}</td>
                    <td>
                      {inv.vehicleLabel}
                      {inv.unitLabel ? <span className="muted"> · {inv.unitLabel}</span> : ''}
                    </td>
                    <td className="period-cell">{fmtDotDate(inv.periodFrom)} – {fmtDotDate(inv.periodTo)}</td>
                    <td className="num">{inv.tripIds.length}</td>
                    <td className="num"><strong>{money(inv.total)}</strong></td>
                    <td className="actions-cell">
                      <div className="row nowrap">
                        <Link className="button small-btn" to={`/invoice/${inv.id}`}>View / Print</Link>
                        <button type="button" className="small-btn danger-btn" onClick={() => deleteInvoice(inv)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {open && <GenerateBillModal onClose={() => setOpen(false)} />}
    </>
  );
}

function GenerateBillModal({ onClose }: { onClose: () => void }) {
  const { data, update } = useStore();
  const navigate = useNavigate();
  const bounds = monthBounds();

  const defaultCustomer =
    data.customers.find((c) => c.active && c.contractType === 'monthly') ??
    data.customers.find((c) => c.active) ??
    data.customers[0];

  const [customerId, setCustomerId] = useState(defaultCustomer?.id ?? '');
  const [periodFrom, setPeriodFrom] = useState(bounds.from);
  const [periodTo, setPeriodTo] = useState(bounds.to);
  const [vehicleFilter, setVehicleFilter] = useState('');
  const [vehicleLabel, setVehicleLabel] = useState('EICHER 17 FT. VEHICLE');
  const [unitLabel, setUnitLabel] = useState(defaultCustomer?.unit ?? '');
  const [billNo, setBillNo] = useState(String(data.company.nextBillNo));
  const [billDate, setBillDate] = useState(today());
  const [excluded, setExcluded] = useState<string[]>([]);
  const [error, setError] = useState('');

  const matchingTrips = useMemo(() => {
    return data.trips
      .filter((t) => !t.invoiceId)
      .filter((t) => t.customerId === customerId)
      .filter((t) => !vehicleFilter || t.vehicleId === vehicleFilter)
      .filter((t) => t.date >= periodFrom && t.date <= periodTo)
      .sort((a, b) => a.date.localeCompare(b.date) || a.challanNo.localeCompare(b.challanNo));
  }, [data.trips, customerId, vehicleFilter, periodFrom, periodTo]);

  const selectedTrips = matchingTrips.filter((t) => !excluded.includes(t.id));
  const total = selectedTrips.reduce((sum, t) => sum + t.total, 0);
  const words = amountInWords(total);

  const toggleTrip = (id: string) => {
    setExcluded((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleCustomerChange = (id: string) => {
    setCustomerId(id);
    setExcluded([]);
    const cust = data.customers.find((c) => c.id === id);
    if (cust?.unit) setUnitLabel(cust.unit);
  };

  const handleVehicleFilter = (id: string) => {
    setVehicleFilter(id);
    setExcluded([]);
    const v = data.vehicles.find((x) => x.id === id);
    if (v) setVehicleLabel(`${v.make} ${v.model} VEHICLE`.toUpperCase());
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const cleanedBillNo = billNo.trim();
    if (!cleanedBillNo) return setError('Bill number is required.');
    if (data.invoices.some((i) => i.billNo.trim() === cleanedBillNo)) {
      return setError(`Bill number ${cleanedBillNo} already exists.`);
    }
    if (!selectedTrips.length) {
      return setError('Select at least one unbilled trip challan to consolidate.');
    }

    const inv: Invoice = {
      id: uid(),
      billNo: cleanedBillNo,
      date: billDate,
      customerId,
      vehicleLabel: vehicleLabel.trim() || 'VEHICLE',
      unitLabel: unitLabel.trim(),
      periodFrom,
      periodTo,
      tripIds: selectedTrips.map((t) => t.id),
      total,
      amountWords: words,
      rcmText: data.company.rcmText,
    };

    const numericNo = Number(cleanedBillNo);
    const nextNo = Number.isInteger(numericNo) && numericNo >= data.company.nextBillNo
      ? numericNo + 1
      : data.company.nextBillNo;

    update((d) => ({
      ...d,
      company: { ...d.company, nextBillNo: nextNo },
      invoices: [...d.invoices, inv],
      trips: d.trips.map((t) => (inv.tripIds.includes(t.id) ? { ...t, invoiceId: inv.id } : t)),
    }));
    onClose();
    navigate(`/invoice/${inv.id}`);
  };

  return (
    <Modal title="Generate consolidated bill" onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <label>
          Bill No.
          <input required value={billNo} onChange={(e) => setBillNo(e.target.value)} />
        </label>
        <label>
          Bill date
          <input type="date" required value={billDate} onChange={(e) => setBillDate(e.target.value)} />
        </label>
        <label className="wide">
          Customer
          <select value={customerId} onChange={(e) => handleCustomerChange(e.target.value)}>
            {data.customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.contractType === 'monthly' ? 'Monthly' : 'Per trip'})
              </option>
            ))}
          </select>
        </label>
        <label>
          Period from
          <input type="date" required value={periodFrom} onChange={(e) => { setPeriodFrom(e.target.value); setExcluded([]); }} />
        </label>
        <label>
          Period to
          <input type="date" required value={periodTo} onChange={(e) => { setPeriodTo(e.target.value); setExcluded([]); }} />
        </label>
        <label>
          Filter by vehicle
          <select value={vehicleFilter} onChange={(e) => handleVehicleFilter(e.target.value)}>
            <option value="">All vehicles</option>
            {data.vehicles.map((v) => <option key={v.id} value={v.id}>{v.make} {v.model}</option>)}
          </select>
        </label>
        <label>
          Unit label
          <input value={unitLabel} onChange={(e) => setUnitLabel(e.target.value)} placeholder="e.g. Unit I - B" />
        </label>
        <label className="wide">
          Vehicle header on bill
          <input value={vehicleLabel} onChange={(e) => setVehicleLabel(e.target.value)} placeholder="e.g. EICHER 17 FT. VEHICLE" />
        </label>

        <fieldset className="wide">
          <legend>Unbilled trips in period ({selectedTrips.length} of {matchingTrips.length} selected)</legend>
          {!matchingTrips.length ? (
            <p className="muted">No unbilled trip challans match this customer and period.</p>
          ) : (
            <div className="trip-pick-list">
              {matchingTrips.map((t) => (
                <label className="trip-pick-item" key={t.id}>
                  <input
                    type="checkbox"
                    checked={!excluded.includes(t.id)}
                    onChange={() => toggleTrip(t.id)}
                  />
                  <span>{fmtDotDate(t.date)} · <strong>{t.challanNo}</strong></span>
                  <strong>{money(t.total)}</strong>
                </label>
              ))}
            </div>
          )}
          <div className="calc-summary">
            <div className="calc-total">
              <span>Grand total</span>
              <strong>{money(total)}</strong>
            </div>
            <p className="muted">({words})</p>
          </div>
        </fieldset>

        {error && <p className="error wide">{error}</p>}
        <div className="row wide end">
          <button type="button" onClick={onClose}>Cancel</button>
          <button className="primary" disabled={!selectedTrips.length}>Generate bill</button>
        </div>
      </form>
    </Modal>
  );
}
