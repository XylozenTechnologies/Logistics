export type ContractType = 'monthly' | 'per-trip';
export type ChargeMode = 'km' | 'hourly' | 'both';

export const CHARGE_MODE_LABEL: Record<ChargeMode, string> = {
  km: 'Base + Extra KM',
  hourly: 'Base + Extra Hour',
  both: 'Base + Extra KM & Hour',
};

export interface CompanyProfile {
  name: string;
  pan: string;
  gstin: string;
  address: string;
  phones: string;
  email: string;
  rcmText: string;
  nextBillNo: number;
  challanSignatory: string;
  billSignatory: string;
}

export const defaultCompany = (): CompanyProfile => ({
  name: 'Swaathi Cargo Movers',
  pan: 'AFWPJ5174R',
  gstin: '33AFWPJ5174R2ZG',
  address: 'Plot No.155, F01, Mullai Street, VGP Shanthi Nagar, Pallikaranai, Chennai - 600 100.',
  phones: '98407 00775, 98407 73655',
  email: 'swaathicargomovers@gmail.com',
  rcmText: '* Under RCM GST will be paid by customer',
  nextBillNo: 1320,
  challanSignatory: 'Incharge',
  billSignatory: 'Authorized Signatory',
});

export interface Customer {
  id: string;
  name: string;
  address: string;
  gstin: string;
  unit: string;
  contractType: ContractType;
  active: boolean;
}

export interface PricingRule {
  id: string;
  name: string;
  /** Optional scope filters. Leaving blank applies to any customer/vehicle/contract. */
  customerId?: string;
  vehicleId?: string;
  contractType?: ContractType;
  mode: ChargeMode;
  baseRate: number;
  includedKm: number;
  extraPerKm: number;
  includedHours: number;
  extraPerHour: number;
  effectiveFrom: string;
  active: boolean;
  note: string;
}

export interface ChargeBreakdown {
  ruleId?: string;
  ruleLabel: string;
  mode: ChargeMode | 'manual';
  baseRate: number;
  includedKm: number;
  actualKm: number;
  extraKm: number;
  extraPerKm: number;
  extraKmCharge: number;
  includedHours: number;
  actualHours: number;
  extraHours: number;
  extraPerHour: number;
  extraHourCharge: number;
  total: number;
}

export interface Trip {
  id: string;
  challanNo: string;
  date: string;
  customerId: string;
  vehicleId: string;
  stops: string[];
  distanceKm: number;
  durationHours: number;
  breakdown: ChargeBreakdown;
  total: number;
  notes: string;
  invoiceId?: string;
}

export interface Invoice {
  id: string;
  billNo: string;
  date: string;
  customerId: string;
  vehicleLabel: string;
  unitLabel: string;
  periodFrom: string;
  periodTo: string;
  tripIds: string[];
  total: number;
  amountWords: string;
  rcmText: string;
}

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/**
 * Finds the most specific active pricing rule in force on `on` for a given
 * customer, vehicle, and contract type.
 * Precedence: customer + vehicle + contract > customer + vehicle > customer > vehicle > contract > global.
 */
export function findPricingRule(
  rules: PricingRule[],
  customerId: string,
  vehicleId: string,
  contractType: ContractType | undefined,
  on: string,
): PricingRule | undefined {
  const candidates = rules
    .filter((r) => r.active && r.effectiveFrom <= on)
    .filter((r) => !r.customerId || r.customerId === customerId)
    .filter((r) => !r.vehicleId || r.vehicleId === vehicleId)
    .filter((r) => !r.contractType || r.contractType === contractType);

  const score = (r: PricingRule) =>
    (r.customerId ? 4 : 0) + (r.vehicleId ? 2 : 0) + (r.contractType ? 1 : 0);

  return candidates.sort((a, b) => {
    const diff = score(b) - score(a);
    if (diff !== 0) return diff;
    return b.effectiveFrom.localeCompare(a.effectiveFrom);
  })[0];
}

/** Calculates trip charges from a pricing rule, actual KM, and actual hours. */
export function calculateTripCharge(
  rule: PricingRule,
  distanceKm: number,
  durationHours: number,
): ChargeBreakdown {
  const km = Number.isFinite(distanceKm) && distanceKm > 0 ? round2(distanceKm) : 0;
  const hrs = Number.isFinite(durationHours) && durationHours > 0 ? round2(durationHours) : 0;
  const usesKm = rule.mode === 'km' || rule.mode === 'both';
  const usesHr = rule.mode === 'hourly' || rule.mode === 'both';

  const extraKm = usesKm ? Math.max(0, round2(km - rule.includedKm)) : 0;
  const extraKmCharge = usesKm ? round2(extraKm * rule.extraPerKm) : 0;

  const extraHours = usesHr ? Math.max(0, round2(hrs - rule.includedHours)) : 0;
  const extraHourCharge = usesHr ? round2(extraHours * rule.extraPerHour) : 0;

  const total = round2(rule.baseRate + extraKmCharge + extraHourCharge);

  return {
    ruleId: rule.id,
    ruleLabel: rule.name || CHARGE_MODE_LABEL[rule.mode],
    mode: rule.mode,
    baseRate: round2(rule.baseRate),
    includedKm: usesKm ? rule.includedKm : 0,
    actualKm: km,
    extraKm,
    extraPerKm: usesKm ? rule.extraPerKm : 0,
    extraKmCharge,
    includedHours: usesHr ? rule.includedHours : 0,
    actualHours: hrs,
    extraHours,
    extraPerHour: usesHr ? rule.extraPerHour : 0,
    extraHourCharge,
    total,
  };
}

export function manualBreakdown(amount: number, distanceKm = 0, durationHours = 0): ChargeBreakdown {
  const total = Number.isFinite(amount) && amount >= 0 ? round2(amount) : 0;
  return {
    ruleLabel: 'Manual amount',
    mode: 'manual',
    baseRate: total,
    includedKm: 0,
    actualKm: distanceKm,
    extraKm: 0,
    extraPerKm: 0,
    extraKmCharge: 0,
    includedHours: 0,
    actualHours: durationHours,
    extraHours: 0,
    extraPerHour: 0,
    extraHourCharge: 0,
    total,
  };
}

/** Generates the next unique challan number in `YYMM-####` format for the given date. */
export function nextChallanNo(trips: Trip[], isoDate: string): string {
  const prefix = isoDate.length >= 7 ? isoDate.slice(2, 4) + isoDate.slice(5, 7) : '0000';
  const re = new RegExp(`^${prefix}-(\\d+)$`);
  let max = 0;
  for (const t of trips) {
    const m = t.challanNo.trim().match(re);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `${prefix}-${String(max + 1).padStart(4, '0')}`;
}

export function ruleSummary(r: PricingRule): string {
  const base = `₹${r.baseRate.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
  const parts: string[] = [];
  if (r.mode === 'km' || r.mode === 'both') {
    parts.push(`${r.includedKm} km incl., +₹${r.extraPerKm}/km`);
  }
  if (r.mode === 'hourly' || r.mode === 'both') {
    parts.push(`${r.includedHours} hr incl., +₹${r.extraPerHour}/hr`);
  }
  return `${base} (${parts.join(' · ')})`;
}

/** Formats ISO date `YYYY-MM-DD` as `DD.MM.YYYY` (used on challans and bill headers). */
export function fmtDotDate(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const [y, m, d] = iso.split('-');
  return `${d}.${m}.${y}`;
}

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Formats ISO date `YYYY-MM-DD` as `11-Dec-26` (used in the consolidated bill table). */
export function fmtShortDate(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const [y, m, d] = iso.split('-');
  return `${d}-${MONTHS_SHORT[Number(m) - 1] ?? m}-${y.slice(2)}`;
}

const ONES = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
  'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
  'Seventeen', 'Eighteen', 'Nineteen',
];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function under100(n: number): string {
  if (n < 20) return ONES[n];
  const t = Math.floor(n / 10);
  const o = n % 10;
  return o ? `${TENS[t]} ${ONES[o]}` : TENS[t];
}

function under1000(n: number): string {
  if (n < 100) return under100(n);
  const h = Math.floor(n / 100);
  const rem = n % 100;
  return rem ? `${ONES[h]} Hundred and ${under100(rem)}` : `${ONES[h]} Hundred`;
}

function indianWords(num: number): string {
  if (num === 0) return 'Zero';
  const parts: string[] = [];
  const crore = Math.floor(num / 10000000);
  num %= 10000000;
  const lakh = Math.floor(num / 100000);
  num %= 100000;
  const thousand = Math.floor(num / 1000);
  num %= 1000;

  if (crore) parts.push(`${indianWords(crore)} Crore`);
  if (lakh) parts.push(`${under100(lakh)} Lakh`);
  if (thousand) parts.push(`${under100(thousand)} Thousand`);
  if (num) {
    if (parts.length && (num < 100 || num % 100 === 0)) {
      parts.push(`and ${under1000(num)}`);
    } else {
      parts.push(under1000(num));
    }
  }
  return parts.join(' ');
}

/** Converts an amount to Indian currency words, e.g. `Rupees One Lakh Four Thousand and Five Hundred only`. */
export function amountInWords(value: number): string {
  const safe = Math.max(0, round2(Number.isFinite(value) ? value : 0));
  const rupees = Math.floor(safe);
  const paise = Math.round((safe - rupees) * 100);
  if (rupees === 0 && paise === 0) return 'Rupees Zero only';
  const rupeePart = `Rupees ${indianWords(rupees)}`;
  if (paise > 0) return `${rupeePart} and ${under100(paise)} Paise only`;
  return `${rupeePart} only`;
}
