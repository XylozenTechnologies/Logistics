import type { Data, Rate, Route, Vehicle } from './rates';

export const emptyData = (): Data => ({ version: 1, sample: false, routes: [], vehicles: [], rates: [] });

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
  return { version: 1, sample: true, routes, vehicles, rates };
}
