import { useState, type ChangeEvent, type FormEvent } from 'react';
import { normalizeData, useStore } from '../store';
import { emptyData, sampleData } from '../seed';
import { today, type Data } from '../rates';

export default function DataPage() {
  const { data, update } = useStore();
  const [message, setMessage] = useState('');
  const [savedCompany, setSavedCompany] = useState('');

  const exportBackup = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
    Object.assign(document.createElement('a'), { href: url, download: `route-rates-backup-${today()}.json` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const restore = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as Partial<Data>;
      if (parsed.version !== 1 || ![parsed.routes, parsed.vehicles, parsed.rates].every(Array.isArray)) throw new Error('shape');
      const next = normalizeData(parsed);
      if (!confirm(`Replace everything on this device with ${next.rates.length} rates, ${next.trips.length} trips, and ${next.invoices.length} bills from this backup?`)) return;
      update(() => next);
      setMessage('Backup restored.');
    } catch {
      setMessage('That file is not a valid backup. Choose a .json file exported from this page.');
    } finally {
      input.value = '';
    }
  };

  const replace = (next: Data, question: string, done: string) => {
    if (!confirm(question)) return;
    update(() => next);
    setMessage(done);
  };

  const saveCompany = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const val = (k: string) => String(f.get(k) ?? '').trim();
    update((d) => ({
      ...d,
      company: {
        name: val('name') || d.company.name,
        pan: val('pan').toUpperCase(),
        gstin: val('gstin').toUpperCase(),
        address: val('address'),
        phones: val('phones'),
        email: val('email'),
        rcmText: val('rcmText'),
        nextBillNo: Math.max(1, Number(val('nextBillNo')) || d.company.nextBillNo),
        challanSignatory: val('challanSignatory') || 'Incharge',
        billSignatory: val('billSignatory') || 'Authorized Signatory',
      },
    }));
    setSavedCompany('Company letterhead settings saved.');
  };

  const c = data.company;

  return (
    <>
      <h1>Settings & Backup</h1>

      <section className="card-panel">
        <h2>Company letterhead & document settings</h2>
        <p className="muted">These details appear on printed trip challans and consolidated monthly bills.</p>
        {savedCompany && <p className="ok-note" role="status">{savedCompany}</p>}
        <form key={`${c.name}-${c.gstin}-${c.nextBillNo}`} className="form" onSubmit={saveCompany}>
          <label className="wide">Company name<input name="name" required defaultValue={c.name} /></label>
          <label>PAN<input name="pan" defaultValue={c.pan} /></label>
          <label>GSTIN<input name="gstin" defaultValue={c.gstin} /></label>
          <label className="wide">Address<textarea name="address" rows={2} defaultValue={c.address} /></label>
          <label>Phone numbers (comma separated)<input name="phones" defaultValue={c.phones} /></label>
          <label>Email<input name="email" type="email" defaultValue={c.email} /></label>
          <label className="wide">RCM / GST declaration text<input name="rcmText" defaultValue={c.rcmText} /></label>
          <label>Next bill number<input name="nextBillNo" type="number" min="1" step="1" defaultValue={c.nextBillNo} /></label>
          <label>Challan signatory label<input name="challanSignatory" defaultValue={c.challanSignatory} /></label>
          <label className="wide">Bill signatory label<input name="billSignatory" defaultValue={c.billSignatory} /></label>
          <div className="row wide end"><button className="primary">Save company details</button></div>
        </form>
      </section>

      <section className="card-panel">
        <h2>Backup and data</h2>
        <p className="muted">Rates, customers, pricing rules, trips, and invoices are stored in this browser only. Export a backup after changes, and use it to copy data to another device.</p>
        {message && <p className="ok-note" role="status">{message}</p>}
        <div className="row">
          <button type="button" className="primary" onClick={exportBackup}>Export backup</button>
          <label className="button">Restore backup<input type="file" accept=".json,application/json" className="hidden" onChange={restore} /></label>
          <button type="button" onClick={() => replace(emptyData(), 'Remove all destinations, vehicles, rates, customers, trips and bills? This cannot be undone.', 'All data removed.')}>Start empty</button>
          <button type="button" onClick={() => replace(sampleData(), 'Replace all data with the sample dataset? This cannot be undone.', 'Sample data loaded.')}>Load sample data</button>
        </div>
      </section>
    </>
  );
}
