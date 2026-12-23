import { describe, expect, it } from 'vitest';
import { currentRate, nextRate, quote, saveRate, type Rate } from './rates';

const r = (o: Partial<Rate>): Rate => ({ id: 'a', routeId: 'x', vehicleId: 'v', basis: 'trip', amount: 100, slabs: [], effectiveFrom: '2026-01-01', active: true, note: '', ...o });

describe('rates', () => {
  const list = [r({}), r({ id: 'b', amount: 120, effectiveFrom: '2026-06-01' }), r({ id: 'c', amount: 150, effectiveFrom: '2027-01-01' })];
  it('picks the rate in force on the date', () => {
    expect(currentRate(list, 'x', 'v', '2026-05-31')?.amount).toBe(100);
    expect(currentRate(list, 'x', 'v', '2026-06-01')?.amount).toBe(120);
    expect(currentRate(list, 'x', 'v', '2025-12-31')).toBeUndefined();
    expect(nextRate(list, 'x', 'v', '2026-06-01')?.amount).toBe(150);
  });
  it('ignores deactivated rates', () => {
    expect(currentRate([list[0], { ...list[1], active: false }], 'x', 'v', '2026-07-01')?.amount).toBe(100);
  });
  it('keeps one rate per start date', () => {
    expect(saveRate(list, r({ id: 'd', amount: 130, effectiveFrom: '2026-06-01' })).map((x) => x.id).sort()).toEqual(['a', 'c', 'd']);
  });
  it('multiplies unit rates', () => {
    expect(quote(r({ basis: 'kg', amount: 2 }), 3)).toMatchObject({ ok: true, total: 6 });
    expect(quote(r({ basis: 'tonne', amount: 0.1 }), 3)).toMatchObject({ total: 0.3 });
    expect(quote(r({ basis: 'kg' }))).toEqual({ ok: false, reason: 'need-quantity' });
    expect(quote(r({ basis: 'kg' }), -2).ok).toBe(false);
  });
  it('chooses a slab, inclusive of its upper limit', () => {
    const s = r({ basis: 'slab', slabs: [{ upToT: 10, amount: 9000 }, { upToT: 5, amount: 6000 }] });
    expect(quote(s, 5)).toMatchObject({ total: 6000 });
    expect(quote(s, 5.1)).toMatchObject({ total: 9000 });
    expect(quote(s, 11)).toEqual({ ok: false, reason: 'over-slabs' });
  });
});
