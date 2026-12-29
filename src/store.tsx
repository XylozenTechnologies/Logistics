import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { defaultCompany } from './billing';
import type { Data } from './rates';
import { sampleData } from './seed';

const KEY = 'route-rates-v1';
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/** Backfills new billing fields when loading older v1 localStorage or backup files. */
export function normalizeData(raw: Partial<Data>): Data {
  const company = { ...defaultCompany(), ...(raw.company ?? {}) };
  return {
    version: 1,
    sample: Boolean(raw.sample),
    routes: Array.isArray(raw.routes) ? raw.routes : [],
    vehicles: Array.isArray(raw.vehicles) ? raw.vehicles : [],
    rates: Array.isArray(raw.rates) ? raw.rates : [],
    company,
    customers: Array.isArray(raw.customers) ? raw.customers : [],
    pricingRules: Array.isArray(raw.pricingRules) ? raw.pricingRules : [],
    trips: Array.isArray(raw.trips) ? raw.trips : [],
    invoices: Array.isArray(raw.invoices) ? raw.invoices : [],
  };
}

function load(): Data {
  const raw = localStorage.getItem(KEY);
  if (raw) {
    try {
      return normalizeData(JSON.parse(raw) as Partial<Data>);
    } catch {
      localStorage.setItem(`${KEY}-corrupt`, raw);
    }
  }
  return sampleData();
}

const Ctx = createContext<{ data: Data; update: (fn: (d: Data) => Data) => void; saveError: boolean } | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState(load);
  const [saveError, setSaveError] = useState(false);
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
      setSaveError(false);
    } catch {
      setSaveError(true);
    }
  }, [data]);
  useEffect(() => {
    const sync = (e: StorageEvent) => {
      if (e.key === KEY && e.newValue) setData(normalizeData(JSON.parse(e.newValue) as Partial<Data>));
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  return <Ctx.Provider value={{ data, update: setData, saveError }}>{children}</Ctx.Provider>;
}

export const useStore = () => useContext(Ctx)!;
