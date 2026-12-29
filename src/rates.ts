import type { CompanyProfile, Customer, Invoice, PricingRule, Trip } from './billing';

export type Basis = 'trip' | 'kg' | 'tonne' | 'slab';
export const BASIS_LABEL: Record<Basis, string> = { trip: 'Per trip', kg: 'Per kg', tonne: 'Per tonne', slab: 'Load slab' };

export interface Route { id: string; source: string; destination: string; active: boolean }
export interface Vehicle { id: string; make: string; model: string; capacityT: number; active: boolean }
/** A load slab: trips carrying up to `upToT` tonnes cost `amount`. */
export interface Slab { upToT: number; amount: number }
export interface Rate {
  id: string;
  routeId: string;
  vehicleId: string;
  basis: Basis;
  /** price per trip, kg or tonne; unused for slabs */
  amount: number;
  slabs: Slab[];
  effectiveFrom: string;
  active: boolean;
  note: string;
}
export interface Data {
  version: 1;
  sample: boolean;
  routes: Route[];
  vehicles: Vehicle[];
  rates: Rate[];
  company: CompanyProfile;
  customers: Customer[];
  pricingRules: PricingRule[];
  trips: Trip[];
  invoices: Invoice[];
}

const pad = (n: number) => String(n).padStart(2, '0');
export const today = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const pairRates = (rates: Rate[], routeId: string, vehicleId: string) =>
  rates.filter((r) => r.routeId === routeId && r.vehicleId === vehicleId);

/** The active rate with the latest start date that is not after `on`. */
export function currentRate(rates: Rate[], routeId: string, vehicleId: string, on: string): Rate | undefined {
  return pairRates(rates, routeId, vehicleId)
    .filter((r) => r.active && r.effectiveFrom <= on)
    .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0];
}

/** The next price change already entered for after `on`, if any. */
export function nextRate(rates: Rate[], routeId: string, vehicleId: string, on: string): Rate | undefined {
  return pairRates(rates, routeId, vehicleId)
    .filter((r) => r.active && r.effectiveFrom > on)
    .sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom))[0];
}

/** Adds or edits a rate. Only one rate per route and vehicle can start on a given date. */
export function saveRate(rates: Rate[], rate: Rate): Rate[] {
  return [
    ...rates.filter((r) => r.id !== rate.id &&
      !(r.routeId === rate.routeId && r.vehicleId === rate.vehicleId && r.effectiveFrom === rate.effectiveFrom)),
    rate,
  ];
}

export type Quote =
  | { ok: true; total: number; working: string }
  | { ok: false; reason: 'need-quantity' | 'over-slabs' };

export const money = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const round = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** `quantity` is in kg for per-kg rates and in tonnes for per-tonne and slab rates. */
export function quote(rate: Rate, quantity?: number): Quote {
  if (rate.basis === 'trip') return { ok: true, total: rate.amount, working: 'Fixed price for the trip' };
  if (quantity === undefined || !Number.isFinite(quantity) || quantity <= 0) return { ok: false, reason: 'need-quantity' };
  if (rate.basis === 'slab') {
    const slab = [...rate.slabs].sort((a, b) => a.upToT - b.upToT).find((s) => quantity <= s.upToT);
    return slab ? { ok: true, total: slab.amount, working: `${quantity} t falls in the up to ${slab.upToT} t slab` } : { ok: false, reason: 'over-slabs' };
  }
  return { ok: true, total: round(rate.amount * quantity), working: `${money(rate.amount)} × ${quantity} ${rate.basis === 'kg' ? 'kg' : 't'}` };
}

export const priceText = (r: Rate) =>
  r.basis === 'slab'
    ? r.slabs.map((s) => `${money(s.amount)} up to ${s.upToT} t`).join(', ')
    : `${money(r.amount)} per ${r.basis}`;
