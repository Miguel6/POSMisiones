import { TestBed } from '@angular/core/testing';
import { BulkPriceRequestAdapter, BulkPriceResponseAdapter } from './pricing.adapters';

describe('BulkPriceRequestAdapter', () => {
  const adapter = new BulkPriceRequestAdapter();

  it('"según la categoría" va como roundTo null', () => {
    expect(adapter.toRequest({ mode: 'cost', pct: 8, rounding: 'category', productIds: ['a'] })).toEqual({
      mode: 'cost', kind: 'percent', pct: 8, roundTo: null, productIds: ['a'],
    });
  });

  it('un redondeo forzado va en pesos y sin ids repetidos', () => {
    expect(adapter.toRequest({ mode: 'price', pct: 5, rounding: 100, productIds: ['a', 'b', 'a'] })).toEqual({
      mode: 'price', kind: 'percent', pct: 5, roundTo: 100, productIds: ['a', 'b'],
    });
  });

  it('por monto fijo manda kind "amount" y el monto con signo, sin pct', () => {
    expect(adapter.toRequest({ mode: 'cost', pct: 0, amountCents: -5_000, rounding: 'category', productIds: ['a'] })).toEqual({
      mode: 'cost', kind: 'amount', amountCents: -5_000, roundTo: null, productIds: ['a'],
    });
  });

  it('sin redondeo va como 0', () => {
    expect(adapter.toRequest({ mode: 'cost', pct: 5, rounding: 0, productIds: ['a'] }).roundTo).toBe(0);
  });
});

describe('BulkPriceResponseAdapter', () => {
  it('adapta los productos y usa la cantidad si no viene "updated"', () => {
    const adapter = TestBed.inject(BulkPriceResponseAdapter);
    const result = adapter.adapt({
      items: [{ id: 'p', name: 'X', categoryId: 'c', costCents: 100, marginPct: 50, priceCents: 150 }],
    });
    expect(result.updated).toBe(1);
    expect(result.products[0]).toMatchObject({ id: 'p', brand: '', stockStatus: 'out' });
  });
});
