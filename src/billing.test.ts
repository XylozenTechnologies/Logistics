import { describe, expect, it } from 'vitest';
import {
  amountInWords,
  calculateTripCharge,
  findPricingRule,
  fmtDotDate,
  fmtShortDate,
  nextChallanNo,
  type PricingRule,
  type Trip,
} from './billing';

const baseRule: PricingRule = {
  id: 'r1',
  name: 'Standard 150 km',
  mode: 'km',
  baseRate: 3500,
  includedKm: 150,
  extraPerKm: 25,
  includedHours: 10,
  extraPerHour: 250,
  effectiveFrom: '2026-04-01',
  active: true,
  note: '',
};

describe('calculateTripCharge', () => {
  it('charges only the base rate when within included km', () => {
    const res = calculateTripCharge(baseRule, 140, 8);
    expect(res.extraKm).toBe(0);
    expect(res.extraKmCharge).toBe(0);
    expect(res.total).toBe(3500);
  });

  it('adds extra per-km charge when distance exceeds included km', () => {
    const res = calculateTripCharge(baseRule, 180, 12);
    expect(res.extraKm).toBe(30);
    expect(res.extraKmCharge).toBe(750);
    expect(res.extraHours).toBe(0);
    expect(res.total).toBe(4250);
  });

  it('adds extra hourly charge only in hourly mode', () => {
    const hourly: PricingRule = { ...baseRule, mode: 'hourly' };
    const res = calculateTripCharge(hourly, 220, 13);
    expect(res.extraKm).toBe(0);
    expect(res.extraHours).toBe(3);
    expect(res.extraHourCharge).toBe(750);
    expect(res.total).toBe(4250);
  });

  it('adds both extra km and extra hours in combined mode', () => {
    const both: PricingRule = { ...baseRule, mode: 'both' };
    const res = calculateTripCharge(both, 180, 12);
    expect(res.extraKm).toBe(30);
    expect(res.extraKmCharge).toBe(750);
    expect(res.extraHours).toBe(2);
    expect(res.extraHourCharge).toBe(500);
    expect(res.total).toBe(4750);
  });
});

describe('findPricingRule', () => {
  it('prefers customer + vehicle over broader rules', () => {
    const rules: PricingRule[] = [
      { ...baseRule, id: 'global', baseRate: 3000 },
      { ...baseRule, id: 'cust', customerId: 'c1', baseRate: 3200 },
      { ...baseRule, id: 'veh', vehicleId: 'v1', baseRate: 3300 },
      { ...baseRule, id: 'exact', customerId: 'c1', vehicleId: 'v1', baseRate: 3500 },
    ];
    expect(findPricingRule(rules, 'c1', 'v1', 'monthly', '2026-12-18')?.id).toBe('exact');
    expect(findPricingRule(rules, 'c1', 'v2', 'monthly', '2026-12-18')?.id).toBe('cust');
    expect(findPricingRule(rules, 'c2', 'v1', 'monthly', '2026-12-18')?.id).toBe('veh');
    expect(findPricingRule(rules, 'c2', 'v2', 'monthly', '2026-12-18')?.id).toBe('global');
  });

  it('ignores inactive or future-dated rules', () => {
    const rules: PricingRule[] = [
      { ...baseRule, id: 'old', effectiveFrom: '2026-04-01' },
      { ...baseRule, id: 'future', effectiveFrom: '2027-01-01', customerId: 'c1' },
      { ...baseRule, id: 'inactive', active: false, customerId: 'c1', vehicleId: 'v1' },
    ];
    expect(findPricingRule(rules, 'c1', 'v1', 'monthly', '2026-12-18')?.id).toBe('old');
  });
});

describe('amountInWords', () => {
  it('formats Indian currency amounts matching the reference bill style', () => {
    expect(amountInWords(104500)).toBe('Rupees One Lakh Four Thousand and Five Hundred only');
    expect(amountInWords(4750)).toBe('Rupees Four Thousand Seven Hundred and Fifty only');
    expect(amountInWords(0)).toBe('Rupees Zero only');
    expect(amountInWords(125.5)).toBe('Rupees One Hundred and Twenty Five and Fifty Paise only');
  });
});

describe('nextChallanNo', () => {
  it('increments sequence per YYMM month prefix', () => {
    const trips = [
      { challanNo: '2612-2064' },
      { challanNo: '2612-2087' },
      { challanNo: '2611-0009' },
    ] as Trip[];
    expect(nextChallanNo(trips, '2026-12-18')).toBe('2612-2088');
    expect(nextChallanNo(trips, '2026-11-30')).toBe('2611-0010');
    expect(nextChallanNo(trips, '2027-01-05')).toBe('2701-0001');
  });
});

describe('date formatting', () => {
  it('formats dates for challans and bills', () => {
    expect(fmtDotDate('2026-12-18')).toBe('18.12.2026');
    expect(fmtShortDate('2026-12-11')).toBe('11-Dec-26');
  });
});
