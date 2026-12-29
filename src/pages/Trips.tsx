import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  calculateTripCharge,
  findPricingRule,
  fmtDotDate,
  manualBreakdown,
  nextChallanNo,
  ruleSummary,
  type Trip,
} from '../billing';
import { money, today } from '../rates';
import { uid, useStore } from '../store';
import { Modal } from '../ui';

export default function TripsPage() {
  const { data, update } = useStore();
  const [modal, setModal] = useState<Trip | 'new'>();
  const [query, setQuery] = useState('');
  const [filterCustomer, setFilterCustomer] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'unbilled' | 'billed'>('all');

  const customerMap = useMemo(() => new Map(data.customers.map((c) => [c.id, c])), [data.customers]);
  const vehicleMap = useMemo(() => new Map(data.vehicles.map((v) => [v.id, v])), [data.vehicles]);
  const invoiceMap = useMemo(() => new Map(data.invoices.map((i) => [i.id, i])), [data.invoices]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...data.trips]
      .filter((t) => !filterCustomer || t.customerId === filterCustomer)
      .filter((t) => {
        if (filterStatus === 'unbilled') return !t.invoiceId;
        if (filterStatus === 'billed') return Boolean(t.invoiceId);
        return true;
      })
      .filter((t) => {
        if (!q) return true;
        const cust = customerMap.get(t.customerId)?.name ?? '';
        return (
          t.challanNo.toLowerCase().includes(q) ||
          cust.toLowerCase().includes(q) ||
          t.stops.some((s) => s.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.challanNo.localeCompare(a.challanNo));
  }, [data.trips, query, filterCustomer, filterStatus, customerMap]);

  if (!data.customers.length || !data.vehicles.length) {
    return (
      <>
        <h1>Trips & Challans</h1>
        <p className="empty">
          Add at least one <Link to="/customers">customer</Link> and one <Link to="/vehicles">vehicle</Link> before recording trips.
        </p>
      </>
    );
  }

  return (
    <>
      <div className="bar">
        <h1>Trips & Challans</h1>
        <button type="button" className="primary" onClick={() => setModal('new')}>New trip / challan</button>
      </div>
      <p className="muted">
        Trip charges are calculated automatically from active pricing rules. Each trip gets a unique challan number ready to print.
      </p>

      <div className="filters">
        <input
          className="search"
          type="search"
          placeholder="Search challan no., customer, or stop"
          aria-label="Search trips"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select value={filterCustomer} onChange={(e) => setFilterCustomer(e.target.value)} aria-label="Filter by customer">
          <option value="">All customers</option>
          {data.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value as 'all' | 'unbilled' | 'billed')} aria-label="Filter by billing status">
          <option value="all">All statuses</option>
          <option value="unbilled">Unbilled</option>
          <option value="billed">Billed</option>
        </select>
      </div>

      {!filtered.length ? (
        <p className="empty">No matching trips found.</p>
      ) : (
        <div className="scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Challan No.</th>
                <th>Date</th>
                <th>Customer</th>
                <th>Vehicle</th>
                <th>Route</th>
                <th>Usage</th>
                <th className="num">Amount</th>
                <th>Status</th>
                <th className="actions-cell">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((t) => {
                const cust = customerMap.get(t.customerId);
                const veh = vehicleMap.get(t.vehicleId);
                const inv = t.invoiceId ? invoiceMap.get(t.invoiceId) : undefined;
                return (
                  <tr key={t.id}>
                    <td className="nowrap"><strong>{t.challanNo}</strong></td>
                    <td className="nowrap">{fmtDotDate(t.date)}</td>
                    <td>{cust?.name ?? 'Unknown'}</td>
                    <td>{veh ? `${veh.make} ${veh.model}` : 'Unknown'}</td>
                    <td>{t.stops.join(' → ')}</td>
                    <td className="nowrap">
                      {t.distanceKm > 0 ? `${t.distanceKm} km` : ''}
                      {t.distanceKm > 0 && t.durationHours > 0 ? ' / ' : ''}
                      {t.durationHours > 0 ? `${t.durationHours} hr` : ''}
                      {!t.distanceKm && !t.durationHours ? '—' : ''}
                    </td>
                    <td className="num"><strong>{money(t.total)}</strong></td>
                    <td className="nowrap">
                      {inv ? (
                        <Link className="pill ok" to={`/invoice/${inv.id}`}>Bill #{inv.billNo}</Link>
                      ) : (
                        <span className="pill">Unbilled</span>
                      )}
                    </td>
                    <td className="actions-cell">
                      <div className="row nowrap">
                        <Link className="button small-btn" to={`/challan/${t.id}`}>Print</Link>
                        <button type="button" className="small-btn" onClick={() => setModal(t)}>Edit</button>
                        {!t.invoiceId && (
                          <button
                            type="button"
                            className="small-btn danger-btn"
                            onClick={() =>
                              confirm(`Delete challan ${t.challanNo}?`) &&
                              update((d) => ({ ...d, trips: d.trips.filter((x) => x.id !== t.id) }))
                            }
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {modal && (
        <TripModal
          editing={modal === 'new' ? undefined : modal}
          onClose={() => setModal(undefined)}
        />
      )}
    </>
  );
}

function TripModal({ editing, onClose }: { editing?: Trip; onClose: () => void }) {
  const { data, update } = useStore();
  const activeCustomers = data.customers.filter((c) => c.active || c.id === editing?.customerId);
  const activeVehicles = data.vehicles.filter((v) => v.active || v.id === editing?.vehicleId);

  const initialCustomerId = editing?.customerId ?? activeCustomers[0]?.id ?? '';
  const initialCustomerName = data.customers.find((c) => c.id === initialCustomerId)?.name ?? '';

  const [date, setDate] = useState(editing?.date ?? today());
  const [challanNo, setChallanNo] = useState(editing?.challanNo ?? nextChallanNo(data.trips, editing?.date ?? today()));
  const [customerId, setCustomerId] = useState(initialCustomerId);
  const [vehicleId, setVehicleId] = useState(editing?.vehicleId ?? activeVehicles[0]?.id ?? '');
  const [stops, setStops] = useState<string[]>(
    editing?.stops.length ? editing.stops : [initialCustomerName, '', initialCustomerName],
  );
  const [distanceKm, setDistanceKm] = useState(editing ? String(editing.distanceKm) : '150');
  const [durationHours, setDurationHours] = useState(editing ? String(editing.durationHours) : '8');
  const [useManual, setUseManual] = useState(editing?.breakdown.mode === 'manual');
  const [manualAmount, setManualAmount] = useState(editing ? String(editing.total) : '');
  const [notes, setNotes] = useState(editing?.notes ?? '');
  const [error, setError] = useState('');

  const customer = data.customers.find((c) => c.id === customerId);
  const matchedRule = findPricingRule(data.pricingRules, customerId, vehicleId, customer?.contractType, date);
  const kmNum = Number(distanceKm) || 0;
  const hrNum = Number(durationHours) || 0;

  const breakdown = useManual || !matchedRule
    ? manualBreakdown(Number(manualAmount) || 0, kmNum, hrNum)
    : calculateTripCharge(matchedRule, kmNum, hrNum);

  const handleDateChange = (nextDate: string) => {
    setDate(nextDate);
    if (!editing && nextDate) {
      setChallanNo(nextChallanNo(data.trips, nextDate));
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const cleanedNo = challanNo.trim();
    if (!cleanedNo) return setError('Challan number is required.');
    const duplicate = data.trips.some((t) => t.id !== editing?.id && t.challanNo.trim() === cleanedNo);
    if (duplicate) return setError(`Challan number ${cleanedNo} already exists. Use a unique number.`);

    const cleanedStops = stops.map((s) => s.trim()).filter(Boolean);
    if (!cleanedStops.length) return setError('Enter at least one stop / location.');

    const trip: Trip = {
      id: editing?.id ?? uid(),
      challanNo: cleanedNo,
      date,
      customerId,
      vehicleId,
      stops: cleanedStops,
      distanceKm: kmNum,
      durationHours: hrNum,
      breakdown,
      total: breakdown.total,
      notes: notes.trim(),
      invoiceId: editing?.invoiceId,
    };

    update((d) => {
      const trips = editing ? d.trips.map((t) => (t.id === trip.id ? trip : t)) : [...d.trips, trip];
      // If trip is already part of an invoice, keep the invoice total and words synced.
      const invoices = trip.invoiceId
        ? d.invoices.map((inv) => {
            if (inv.id !== trip.invoiceId) return inv;
            const total = trips
              .filter((t) => inv.tripIds.includes(t.id))
              .reduce((sum, t) => sum + t.total, 0);
            return { ...inv, total };
          })
        : d.invoices;
      return { ...d, trips, invoices };
    });
    onClose();
  };

  return (
    <Modal title={editing ? `Edit trip challan ${editing.challanNo}` : 'New trip challan'} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <label>
          Challan No. (unique)
          <input required value={challanNo} onChange={(e) => setChallanNo(e.target.value)} />
        </label>
        <label>
          Trip date
          <input type="date" required value={date} onChange={(e) => handleDateChange(e.target.value)} />
        </label>
        <label>
          Customer
          <select required value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
            {activeCustomers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label>
          Vehicle
          <select required value={vehicleId} onChange={(e) => setVehicleId(e.target.value)}>
            {activeVehicles.map((v) => <option key={v.id} value={v.id}>{v.make} {v.model} ({v.capacityT} t)</option>)}
          </select>
        </label>

        <fieldset className="wide">
          <legend>Trip route (printed as multi-stop chain)</legend>
          {stops.map((s, i) => (
            <div className="stop-row" key={i}>
              <input
                value={s}
                placeholder={i === 0 ? 'Origin (e.g. Bray Controls)' : `Stop ${i + 1}`}
                onChange={(e) => setStops(stops.map((x, j) => (j === i ? e.target.value : x)))}
              />
              <button
                type="button"
                disabled={stops.length <= 1}
                onClick={() => setStops(stops.filter((_, j) => j !== i))}
              >
                Remove
              </button>
            </div>
          ))}
          <button type="button" onClick={() => setStops([...stops, ''])}>Add stop</button>
        </fieldset>

        <label>
          Actual distance (KM)
          <input type="number" min="0" step="0.1" value={distanceKm} onChange={(e) => setDistanceKm(e.target.value)} />
        </label>
        <label>
          Actual duration (Hours)
          <input type="number" min="0" step="0.25" value={durationHours} onChange={(e) => setDurationHours(e.target.value)} />
        </label>

        <fieldset className="wide preview-box">
          <legend>Automatic charge calculation</legend>
          {matchedRule ? (
            <>
              <p className="muted">
                Matched rule: <strong>{matchedRule.name || matchedRule.mode}</strong> — {ruleSummary(matchedRule)}
              </p>
              <label className="check-row">
                <input type="checkbox" checked={useManual} onChange={(e) => setUseManual(e.target.checked)} />
                Override with manual amount
              </label>
            </>
          ) : (
            <p className="warn" style={{ width: '100%' }}>
              No matching pricing rule for this customer/vehicle on {fmtDotDate(date)}. Enter a manual amount or add a rule under <Link to="/customers">Customers & Pricing</Link>.
            </p>
          )}

          {useManual || !matchedRule ? (
            <label style={{ width: '100%' }}>
              Payment amount (₹)
              <input type="number" required min="0" step="0.01" value={manualAmount} onChange={(e) => setManualAmount(e.target.value)} />
            </label>
          ) : (
            <div className="calc-summary">
              <div><span>Base rate</span><strong>{money(breakdown.baseRate)}</strong></div>
              {(breakdown.mode === 'km' || breakdown.mode === 'both') && (
                <div>
                  <span>Extra KM ({breakdown.extraKm} km × {money(breakdown.extraPerKm)})</span>
                  <strong>{money(breakdown.extraKmCharge)}</strong>
                </div>
              )}
              {(breakdown.mode === 'hourly' || breakdown.mode === 'both') && (
                <div>
                  <span>Extra hours ({breakdown.extraHours} hr × {money(breakdown.extraPerHour)})</span>
                  <strong>{money(breakdown.extraHourCharge)}</strong>
                </div>
              )}
              <div className="calc-total">
                <span>Total challan amount</span>
                <strong>{money(breakdown.total)}</strong>
              </div>
            </div>
          )}
        </fieldset>

        <label className="wide">
          Notes (optional)
          <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Driver, remarks, etc." />
        </label>

        {error && <p className="error wide">{error}</p>}
        <div className="row wide end">
          <button type="button" onClick={onClose}>Cancel</button>
          <button className="primary">{editing ? 'Save changes' : 'Save trip challan'}</button>
        </div>
      </form>
    </Modal>
  );
}
