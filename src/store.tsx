import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Data } from './rates';
import { sampleData } from './seed';

const KEY = 'route-rates-v1';
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

function load(): Data {
  const raw = localStorage.getItem(KEY);
  if (raw) {
    try {
      return JSON.parse(raw) as Data;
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
      if (e.key === KEY && e.newValue) setData(JSON.parse(e.newValue) as Data);
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  return <Ctx.Provider value={{ data, update: setData, saveError }}>{children}</Ctx.Provider>;
}

export const useStore = () => useContext(Ctx)!;
