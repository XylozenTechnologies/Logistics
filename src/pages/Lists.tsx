import { useState, type FormEvent } from 'react';
import { uid, useStore } from '../store';
import type { Route, Vehicle } from '../rates';
import { Modal } from '../ui';

const norm = (s: string) => s.toLowerCase().replace(/\s/g, '');
const field = (f: FormData, k: string) => String(f.get(k)).trim();

export function Routes_() {
  const { data, update } = useStore();
  const [open, setOpen] = useState<Route | 'new'>();
  const [error, setError] = useState('');
  const current = open === 'new' ? undefined : open;
  const lastSource = data.routes.at(-1)?.source ?? 'Oragadam';

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const source = field(f, 'source');
    const destination = field(f, 'destination');
    if (data.routes.some((r) => r.id !== current?.id && norm(r.source) === norm(source) && norm(r.destination) === norm(destination)))
      return setError(`${source} to ${destination} is already on the list.`);
    const next = { id: current?.id ?? uid(), source, destination, active: current?.active ?? true };
    update((d) => ({ ...d, routes: current ? d.routes.map((r) => (r.id === next.id ? next : r)) : [...d.routes, next] }));
    setOpen(undefined);
  };

  return (
    <>
      <Items
        title="Destinations" add="Add destination" empty="No destinations yet."
        rows={[...data.routes].sort((a, b) => a.destination.localeCompare(b.destination)).map((r) => ({ id: r.id, name: r.destination, detail: `From ${r.source}`, active: r.active, item: r }))}
        used={(id) => data.rates.some((r) => r.routeId === id)}
        onAdd={() => { setError(''); setOpen('new'); }}
        onEdit={(r) => { setError(''); setOpen(r); }}
        onToggle={(id) => update((d) => ({ ...d, routes: d.routes.map((r) => (r.id === id ? { ...r, active: !r.active } : r)) }))}
        onDelete={(id) => update((d) => ({ ...d, routes: d.routes.filter((r) => r.id !== id) }))}
      />
      {open && (
        <Modal title={current ? 'Edit destination' : 'Add destination'} onClose={() => setOpen(undefined)}>
          <form className="form" onSubmit={submit}>
            <label>Source<input name="source" required pattern=".*\S.*" defaultValue={current?.source ?? lastSource} /></label>
            <label>Destination<input name="destination" required pattern=".*\S.*" defaultValue={current?.destination} /></label>
            {error && <p className="error wide">{error}</p>}
            <div className="row wide end"><button className="primary">{current ? 'Save changes' : 'Add destination'}</button></div>
          </form>
        </Modal>
      )}
    </>
  );
}

export function Vehicles() {
  const { data, update } = useStore();
  const [open, setOpen] = useState<Vehicle | 'new'>();
  const [error, setError] = useState('');
  const current = open === 'new' ? undefined : open;

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const make = field(f, 'make');
    const model = field(f, 'model');
    const capacityT = Number(f.get('capacity'));
    if (data.vehicles.some((v) => v.id !== current?.id && norm(v.make + v.model) === norm(make + model) && v.capacityT === capacityT))
      return setError(`${make} ${model} at ${capacityT} t is already on the list.`);
    const next = { id: current?.id ?? uid(), make, model, capacityT, active: current?.active ?? true };
    update((d) => ({ ...d, vehicles: current ? d.vehicles.map((v) => (v.id === next.id ? next : v)) : [...d.vehicles, next] }));
    setOpen(undefined);
  };

  return (
    <>
      <Items
        title="Vehicles" add="Add vehicle" empty="No vehicles yet."
        rows={data.vehicles.map((v) => ({ id: v.id, name: `${v.make} ${v.model}`, detail: `${v.capacityT} t capacity`, active: v.active, item: v }))}
        used={(id) => data.rates.some((r) => r.vehicleId === id)}
        onAdd={() => { setError(''); setOpen('new'); }}
        onEdit={(v) => { setError(''); setOpen(v); }}
        onToggle={(id) => update((d) => ({ ...d, vehicles: d.vehicles.map((v) => (v.id === id ? { ...v, active: !v.active } : v)) }))}
        onDelete={(id) => update((d) => ({ ...d, vehicles: d.vehicles.filter((v) => v.id !== id) }))}
      />
      {open && (
        <Modal title={current ? 'Edit vehicle' : 'Add vehicle'} onClose={() => setOpen(undefined)}>
          <form className="form" onSubmit={submit}>
            <label>Manufacturer<input name="make" required pattern=".*\S.*" defaultValue={current?.make} /></label>
            <label>Model<input name="model" required pattern=".*\S.*" defaultValue={current?.model} /></label>
            <label className="wide">Carrying capacity (tonnes)<input name="capacity" type="number" required min="0.1" step="0.1" defaultValue={current?.capacityT} /></label>
            {error && <p className="error wide">{error}</p>}
            <div className="row wide end"><button className="primary">{current ? 'Save changes' : 'Add vehicle'}</button></div>
          </form>
        </Modal>
      )}
    </>
  );
}

interface Row<T> { id: string; name: string; detail: string; active: boolean; item: T }

function Items<T>({ title, add, empty, rows, used, onAdd, onEdit, onToggle, onDelete }: {
  title: string; add: string; empty: string; rows: Row<T>[]; used: (id: string) => boolean;
  onAdd: () => void; onEdit: (item: T) => void; onToggle: (id: string) => void; onDelete: (id: string) => void;
}) {
  return (
    <>
      <div className="bar">
        <h1>{title}</h1>
        <button type="button" className="primary" onClick={onAdd}>{add}</button>
      </div>
      <p className="muted">{rows.filter((r) => r.active).length} in use. Deactivated entries are hidden from lookup and keep their rates.</p>
      {!rows.length ? <p className="empty">{empty}</p> : (
        <ul className="history">
          {rows.map((r) => (
            <li key={r.id} className={r.active ? '' : 'off'}>
              <div><strong>{r.name}</strong><span className="muted">{r.detail}{!r.active && '. Deactivated'}</span></div>
              <div className="row">
                <button type="button" onClick={() => onEdit(r.item)}>Edit</button>
                <button type="button" onClick={() => onToggle(r.id)}>{r.active ? 'Deactivate' : 'Reactivate'}</button>
                {!used(r.id) && <button type="button" onClick={() => confirm(`Delete ${r.name}?`) && onDelete(r.id)}>Delete</button>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
