import { useState, type FormEvent } from 'react';
import {
  CHARGE_MODE_LABEL,
  calculateTripCharge,
  ruleSummary,
  type ChargeMode,
  type ContractType,
  type Customer,
  type PricingRule,
} from '../billing';
import { money, today } from '../rates';
import { uid, useStore } from '../store';
import { Modal, fmtDate } from '../ui';

const field = (f: FormData, k: string) => String(f.get(k) ?? '').trim();

export default function CustomersPage() {
  const { data, update } = useStore();
  const [custModal, setCustModal] = useState<Customer | 'new'>();
  const [ruleModal, setRuleModal] = useState<PricingRule | 'new'>();
  const [custError, setCustError] = useState('');

  const activeCust = custModal === 'new' ? undefined : custModal;

  const customerName = (id?: string) => {
    if (!id) return 'All customers';
    return data.customers.find((c) => c.id === id)?.name ?? 'Unknown customer';
  };
  const vehicleName = (id?: string) => {
    if (!id) return 'All vehicles';
    const v = data.vehicles.find((x) => x.id === id);
    return v ? `${v.make} ${v.model}` : 'Unknown vehicle';
  };

  const submitCustomer = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const name = field(f, 'name');
    const address = field(f, 'address');
    const gstin = field(f, 'gstin').toUpperCase();
    const unit = field(f, 'unit');
    const contractType = (field(f, 'contractType') as ContractType) || 'monthly';
    if (!name) return setCustError('Customer name is required.');
    const next: Customer = {
      id: activeCust?.id ?? uid(),
      name,
      address,
      gstin,
      unit,
      contractType,
      active: activeCust?.active ?? true,
    };
    update((d) => ({
      ...d,
      customers: activeCust
        ? d.customers.map((c) => (c.id === next.id ? next : c))
        : [...d.customers, next],
    }));
    setCustModal(undefined);
  };

  const isCustomerUsed = (id: string) =>
    data.trips.some((t) => t.customerId === id) ||
    data.invoices.some((i) => i.customerId === id) ||
    data.pricingRules.some((r) => r.customerId === id);

  return (
    <>
      <div className="bar">
        <h1>Customers & Pricing</h1>
        <div className="row">
          <button type="button" onClick={() => setRuleModal('new')}>Add pricing rule</button>
          <button
            type="button"
            className="primary"
            onClick={() => {
              setCustError('');
              setCustModal('new');
            }}
          >
            Add customer
          </button>
        </div>
      </div>

      <section>
        <h2>Customers</h2>
        <p className="muted">
          Monthly-contract customers can have all their trip challans consolidated into a single bill.
        </p>
        {!data.customers.length ? (
          <p className="empty">No customers yet. Add your first customer to start generating challans.</p>
        ) : (
          <ul className="history">
            {data.customers.map((c) => (
              <li key={c.id} className={c.active ? '' : 'off'}>
                <div>
                  <strong>
                    {c.name}{' '}
                    <span className="pill">{c.contractType === 'monthly' ? 'Monthly contract' : 'Per trip'}</span>
                  </strong>
                  <span className="muted">
                    {c.unit ? `${c.unit} · ` : ''}
                    {c.gstin ? `GSTIN: ${c.gstin}` : 'No GSTIN'}
                    {!c.active && ' · Deactivated'}
                  </span>
                </div>
                <div className="row">
                  <button
                    type="button"
                    onClick={() => {
                      setCustError('');
                      setCustModal(c);
                    }}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      update((d) => ({
                        ...d,
                        customers: d.customers.map((x) => (x.id === c.id ? { ...x, active: !x.active } : x)),
                      }))
                    }
                  >
                    {c.active ? 'Deactivate' : 'Reactivate'}
                  </button>
                  {!isCustomerUsed(c.id) && (
                    <button
                      type="button"
                      onClick={() =>
                        confirm(`Delete ${c.name}?`) &&
                        update((d) => ({ ...d, customers: d.customers.filter((x) => x.id !== c.id) }))
                      }
                    >
                      Delete
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2>Pricing rules</h2>
        <p className="muted">
          Configure base rates, included KM/hours, and extra charges by customer, vehicle, or contract. More specific rules automatically take priority.
        </p>
        {!data.pricingRules.length ? (
          <p className="empty">No pricing rules yet. Add a rule (for example, ₹3,500 for the first 150 km).</p>
        ) : (
          <ul className="history">
            {[...data.pricingRules]
              .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))
              .map((r) => (
                <li key={r.id} className={r.active ? '' : 'off'}>
                  <div>
                    <strong>
                      {r.name || CHARGE_MODE_LABEL[r.mode]} — {ruleSummary(r)}
                    </strong>
                    <span className="muted">
                      {customerName(r.customerId)} · {vehicleName(r.vehicleId)}
                      {r.contractType ? ` · ${r.contractType === 'monthly' ? 'Monthly' : 'Per trip'}` : ''}
                      {` · From ${fmtDate(r.effectiveFrom)}`}
                      {!r.active && ' · Deactivated'}
                      {r.note ? ` · ${r.note}` : ''}
                    </span>
                  </div>
                  <div className="row">
                    <button type="button" onClick={() => setRuleModal(r)}>Edit</button>
                    <button
                      type="button"
                      onClick={() =>
                        update((d) => ({
                          ...d,
                          pricingRules: d.pricingRules.map((x) => (x.id === r.id ? { ...x, active: !x.active } : x)),
                        }))
                      }
                    >
                      {r.active ? 'Deactivate' : 'Reactivate'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        confirm(`Delete pricing rule "${r.name || CHARGE_MODE_LABEL[r.mode]}"?`) &&
                        update((d) => ({ ...d, pricingRules: d.pricingRules.filter((x) => x.id !== r.id) }))
                      }
                    >
                      Delete
                    </button>
                  </div>
                </li>
              ))}
          </ul>
        )}
      </section>

      {custModal && (
        <Modal
          title={activeCust ? 'Edit customer' : 'Add customer'}
          onClose={() => setCustModal(undefined)}
        >
          <form className="form" onSubmit={submitCustomer}>
            <label className="wide">
              Customer / Company name
              <input name="name" required pattern=".*\S.*" defaultValue={activeCust?.name} placeholder="e.g. Bray Controls India Pvt. Ltd." />
            </label>
            <label className="wide">
              Billing address
              <textarea name="address" rows={3} defaultValue={activeCust?.address} placeholder="Street, Industrial Park, City - PIN" />
            </label>
            <label>
              GSTIN
              <input name="gstin" defaultValue={activeCust?.gstin} placeholder="33AADCB8370N1ZD" />
            </label>
            <label>
              Unit / Division label (optional)
              <input name="unit" defaultValue={activeCust?.unit} placeholder="e.g. Unit I - B" />
            </label>
            <label className="wide">
              Contract type
              <select name="contractType" defaultValue={activeCust?.contractType ?? 'monthly'}>
                <option value="monthly">Monthly contract (consolidated billing)</option>
                <option value="per-trip">Per trip</option>
              </select>
            </label>
            {custError && <p className="error wide">{custError}</p>}
            <div className="row wide end">
              <button className="primary">{activeCust ? 'Save changes' : 'Add customer'}</button>
            </div>
          </form>
        </Modal>
      )}

      {ruleModal && (
        <PricingRuleModal
          editing={ruleModal === 'new' ? undefined : ruleModal}
          onClose={() => setRuleModal(undefined)}
        />
      )}
    </>
  );
}

function PricingRuleModal({ editing, onClose }: { editing?: PricingRule; onClose: () => void }) {
  const { data, update } = useStore();
  const [name, setName] = useState(editing?.name ?? '');
  const [customerId, setCustomerId] = useState(editing?.customerId ?? '');
  const [vehicleId, setVehicleId] = useState(editing?.vehicleId ?? '');
  const [contractType, setContractType] = useState<string>(editing?.contractType ?? '');
  const [mode, setMode] = useState<ChargeMode>(editing?.mode ?? 'km');
  const [baseRate, setBaseRate] = useState(String(editing?.baseRate ?? 3500));
  const [includedKm, setIncludedKm] = useState(String(editing?.includedKm ?? 150));
  const [extraPerKm, setExtraPerKm] = useState(String(editing?.extraPerKm ?? 25));
  const [includedHours, setIncludedHours] = useState(String(editing?.includedHours ?? 10));
  const [extraPerHour, setExtraPerHour] = useState(String(editing?.extraPerHour ?? 250));
  const [effectiveFrom, setEffectiveFrom] = useState(editing?.effectiveFrom ?? today());
  const [note, setNote] = useState(editing?.note ?? '');

  const [testKm, setTestKm] = useState('180');
  const [testHrs, setTestHrs] = useState('12');

  const usesKm = mode === 'km' || mode === 'both';
  const usesHr = mode === 'hourly' || mode === 'both';

  const previewRule: PricingRule = {
    id: editing?.id ?? 'preview',
    name: name.trim(),
    customerId: customerId || undefined,
    vehicleId: vehicleId || undefined,
    contractType: (contractType as ContractType) || undefined,
    mode,
    baseRate: Number(baseRate) || 0,
    includedKm: usesKm ? Number(includedKm) || 0 : 0,
    extraPerKm: usesKm ? Number(extraPerKm) || 0 : 0,
    includedHours: usesHr ? Number(includedHours) || 0 : 0,
    extraPerHour: usesHr ? Number(extraPerHour) || 0 : 0,
    effectiveFrom,
    active: editing?.active ?? true,
    note: note.trim(),
  };

  const preview = calculateTripCharge(previewRule, Number(testKm) || 0, Number(testHrs) || 0);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const saved: PricingRule = { ...previewRule, id: editing?.id ?? uid() };
    update((d) => ({
      ...d,
      pricingRules: editing
        ? d.pricingRules.map((r) => (r.id === saved.id ? saved : r))
        : [...d.pricingRules, saved],
    }));
    onClose();
  };

  return (
    <Modal title={editing ? 'Edit pricing rule' : 'Add pricing rule'} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <label className="wide">
          Rule name
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Standard 17 FT. Rate" />
        </label>
        <label>
          Customer (scope)
          <select value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
            <option value="">All customers</option>
            {data.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label>
          Vehicle (scope)
          <select value={vehicleId} onChange={(e) => setVehicleId(e.target.value)}>
            <option value="">All vehicles</option>
            {data.vehicles.map((v) => <option key={v.id} value={v.id}>{v.make} {v.model} ({v.capacityT} t)</option>)}
          </select>
        </label>
        <label>
          Contract type (scope)
          <select value={contractType} onChange={(e) => setContractType(e.target.value)}>
            <option value="">All contracts</option>
            <option value="monthly">Monthly contract</option>
            <option value="per-trip">Per trip</option>
          </select>
        </label>
        <label>
          Effective from
          <input type="date" required value={effectiveFrom} onChange={(e) => setEffectiveFrom(e.target.value)} />
        </label>
        <label className="wide">
          Charge mode
          <select value={mode} onChange={(e) => setMode(e.target.value as ChargeMode)}>
            {(Object.keys(CHARGE_MODE_LABEL) as ChargeMode[]).map((m) => (
              <option key={m} value={m}>{CHARGE_MODE_LABEL[m]}</option>
            ))}
          </select>
        </label>
        <label className="wide">
          Base rate (₹)
          <input type="number" required min="0" step="0.01" value={baseRate} onChange={(e) => setBaseRate(e.target.value)} />
        </label>

        {usesKm && (
          <>
            <label>
              Included KM
              <input type="number" required min="0" step="0.1" value={includedKm} onChange={(e) => setIncludedKm(e.target.value)} />
            </label>
            <label>
              Extra rate per KM (₹)
              <input type="number" required min="0" step="0.01" value={extraPerKm} onChange={(e) => setExtraPerKm(e.target.value)} />
            </label>
          </>
        )}

        {usesHr && (
          <>
            <label>
              Included hours
              <input type="number" required min="0" step="0.25" value={includedHours} onChange={(e) => setIncludedHours(e.target.value)} />
            </label>
            <label>
              Extra rate per hour (₹)
              <input type="number" required min="0" step="0.01" value={extraPerHour} onChange={(e) => setExtraPerHour(e.target.value)} />
            </label>
          </>
        )}

        <label className="wide">
          Note (optional)
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Contract reference or details" />
        </label>

        <fieldset className="wide preview-box">
          <legend>Quick calculation test</legend>
          <div className="row" style={{ width: '100%' }}>
            {usesKm && (
              <label style={{ flex: 1 }}>
                Sample KM
                <input type="number" min="0" step="0.1" value={testKm} onChange={(e) => setTestKm(e.target.value)} />
              </label>
            )}
            {usesHr && (
              <label style={{ flex: 1 }}>
                Sample hours
                <input type="number" min="0" step="0.25" value={testHrs} onChange={(e) => setTestHrs(e.target.value)} />
              </label>
            )}
          </div>
          <p className="muted">
            Base {money(preview.baseRate)}
            {preview.extraKm > 0 ? ` + ${preview.extraKm} extra km × ${money(preview.extraPerKm)} (${money(preview.extraKmCharge)})` : ''}
            {preview.extraHours > 0 ? ` + ${preview.extraHours} extra hr × ${money(preview.extraPerHour)} (${money(preview.extraHourCharge)})` : ''}
            {' = '}
            <strong>{money(preview.total)}</strong>
          </p>
        </fieldset>

        <div className="row wide end">
          <button type="button" onClick={onClose}>Cancel</button>
          <button className="primary">{editing ? 'Save changes' : 'Save pricing rule'}</button>
        </div>
      </form>
    </Modal>
  );
}
