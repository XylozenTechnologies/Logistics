import { amountInWords, calculateTripCharge, defaultCompany, type Customer, type Invoice, type PricingRule, type Trip } from './billing';
import type { Data, Rate, Route, Vehicle } from './rates';

export const emptyData = (): Data => ({
  version: 1,
  sample: false,
  routes: [],
  vehicles: [],
  rates: [],
  company: defaultCompany(),
  customers: [],
  pricingRules: [],
  trips: [],
  invoices: [],
});

// Destination and rough road distance in km, used only to make believable sample prices.
const PLACES: [string, number][] = [
  ['Ambattur', 45], ['Chennai Port', 62], ['Ennore Port', 70], ['Guindy', 40], ['Irungattukottai', 12],
  ['Madhavaram', 55], ['Manali', 62], ['Maraimalai Nagar', 28], ['Padi', 47], ['Poonamallee', 30],
  ['Porur', 35], ['Sholinganallur', 45], ['Sriperumbudur', 15], ['Tambaram', 27], ['Velachery', 42],
];

export function sampleData(): Data {
  const routes: Route[] = PLACES.map(([destination], i) => ({ id: `r${i}`, source: 'Oragadam', destination, active: true }));
  const vehicles: Vehicle[] = [
    { id: 'v0', make: 'Eicher', model: 'Pro 2095', capacityT: 6, active: true },
    { id: 'v1', make: 'Eicher', model: 'Pro 3019', capacityT: 12, active: true },
    { id: 'v2', make: 'Tata', model: 'LPT 1618', capacityT: 10, active: true },
    { id: 'v3', make: 'Ashok Leyland', model: '2820', capacityT: 18.5, active: true },
  ];
  const to50 = (n: number) => Math.round(n / 50) * 50;
  const rates: Rate[] = [];
  PLACES.forEach(([, km], i) => {
    vehicles.forEach((v, j) => {
      // Leave a few gaps so the sample shows how a missing rate looks.
      if ((i * 4 + j) % 17 === 9) return;
      const trip = to50(1500 + km * (45 + v.capacityT * 3));
      const basis = (['trip', 'trip', 'tonne', 'slab'] as const)[j];
      rates.push({
        id: `s${i}-${j}`, routeId: `r${i}`, vehicleId: v.id, basis,
        amount: basis === 'tonne' ? to50(trip / 8) : basis === 'trip' ? trip : 0,
        slabs: basis === 'slab' ? [{ upToT: 10, amount: to50(trip * 0.75) }, { upToT: v.capacityT, amount: trip }] : [],
        effectiveFrom: '2026-04-01', active: true, note: '',
      });
    });
  });
  const company = defaultCompany();
  const customers: Customer[] = [
    {
      id: 'c0',
      name: 'Bray Controls India Pvt. Ltd.',
      address: 'H18, H19, SIPCOT Industrial Park,\nVallam Vadakal, Kanchipuram - 631 604.',
      gstin: '33AADCB8370N1ZD',
      unit: 'Unit I - B',
      contractType: 'monthly',
      active: true,
    },
  ];
  const pricingRules: PricingRule[] = [
    {
      id: 'pr0',
      name: 'Standard 17 FT. Monthly Contract',
      customerId: 'c0',
      vehicleId: 'v0',
      contractType: 'monthly',
      mode: 'both',
      baseRate: 3500,
      includedKm: 150,
      extraPerKm: 25,
      includedHours: 10,
      extraPerHour: 250,
      effectiveFrom: '2026-04-01',
      active: true,
      note: 'Sample contract rule (₹3,500 for first 150 km / 10 hrs)',
    },
  ];
  const b1 = calculateTripCharge(pricingRules[0], 180, 12);
  const b2 = calculateTripCharge(pricingRules[0], 140, 8);
  const b3 = calculateTripCharge(pricingRules[0], 165, 10);
  const trips: Trip[] = [
    {
      id: 't0',
      challanNo: '2612-2064',
      date: '2026-12-11',
      customerId: 'c0',
      vehicleId: 'v0',
      stops: ['Bray Controls India Pvt. Ltd.', 'Karmen International', 'Bray Controls India Pvt. Ltd.'],
      distanceKm: 180,
      durationHours: 12,
      breakdown: b1,
      total: b1.total,
      notes: '',
      invoiceId: 'inv0',
    },
    {
      id: 't1',
      challanNo: '2612-2065',
      date: '2026-12-12',
      customerId: 'c0',
      vehicleId: 'v0',
      stops: ['Bray Controls India Pvt. Ltd.', 'Sriperumbudur Industrial Hub', 'Bray Controls India Pvt. Ltd.'],
      distanceKm: 140,
      durationHours: 8,
      breakdown: b2,
      total: b2.total,
      notes: '',
      invoiceId: 'inv0',
    },
    {
      id: 't2',
      challanNo: '2612-2066',
      date: '2026-12-18',
      customerId: 'c0',
      vehicleId: 'v0',
      stops: ['Bray Controls India Pvt. Ltd.', 'Karmen International', 'Bray Controls India Pvt. Ltd.'],
      distanceKm: 165,
      durationHours: 10,
      breakdown: b3,
      total: b3.total,
      notes: '',
    },
  ];
  const invTotal = b1.total + b2.total;
  const invoices: Invoice[] = [
    {
      id: 'inv0',
      billNo: '1319',
      date: '2026-12-15',
      customerId: 'c0',
      vehicleLabel: 'EICHER 17 FT. VEHICLE',
      unitLabel: 'Unit I - B',
      periodFrom: '2026-12-01',
      periodTo: '2026-12-15',
      tripIds: ['t0', 't1'],
      total: invTotal,
      amountWords: amountInWords(invTotal),
      rcmText: company.rcmText,
    },
  ];
  return { version: 1, sample: true, routes, vehicles, rates, company, customers, pricingRules, trips, invoices };
}
