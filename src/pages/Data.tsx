import { useState, type ChangeEvent } from 'react';
import { useStore } from '../store';
import { emptyData, sampleData } from '../seed';
import { today, type Data } from '../rates';

export default function DataPage() {
  const { data, update } = useStore();
  const [message, setMessage] = useState('');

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
      const next = JSON.parse(await file.text()) as Data;
      if (next.version !== 1 || ![next.routes, next.vehicles, next.rates].every(Array.isArray)) throw new Error('shape');
      if (!confirm(`Replace everything on this device with ${next.rates.length} rates from this backup?`)) return;
      update(() => next);
      setMessage('Backup restored.');
    } catch {
      setMessage('That file is not a rate backup. Choose a .json file exported from this page.');
    } finally {
      input.value = '';
    }
  };

  const replace = (next: Data, question: string, done: string) => {
    if (!confirm(question)) return;
    update(() => next);
    setMessage(done);
  };

  return (
    <>
      <h1>Backup and data</h1>
      <p className="muted">Rates are stored in this browser only. Export a backup after changes, and use it to copy rates to another device.</p>
      {message && <p className="ok-note" role="status">{message}</p>}
      <div className="row">
        <button type="button" className="primary" onClick={exportBackup}>Export backup</button>
        <label className="button">Restore backup<input type="file" accept=".json,application/json" className="hidden" onChange={restore} /></label>
        <button type="button" onClick={() => replace(emptyData(), 'Remove all destinations, vehicles and rates? This cannot be undone.', 'All data removed. Add your vehicles and destinations.')}>Start empty</button>
        <button type="button" onClick={() => replace(sampleData(), 'Replace all data with the sample rates? This cannot be undone.', 'Sample data loaded.')}>Load sample data</button>
      </div>
    </>
  );
}
