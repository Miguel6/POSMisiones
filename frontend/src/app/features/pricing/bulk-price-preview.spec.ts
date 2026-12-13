import { Category, Product } from '../../core/catalog/catalog.models';
import { buildPreview, parsePercent, summarize } from './bulk-price-preview';

const golosinas: Category = { id: 'gol', name: 'Golosinas', color: 'pink-rose', roundTo: 50 };
const cigarrillos: Category = { id: 'cig', name: 'Cigarrillos', color: 'dark-gray', roundTo: 10 };

const product = (id: string, name: string, costCents: number, marginPct: number, priceCents: number, categoryId = 'gol'): Product => ({
  id, name, brand: '', barcode: '', categoryId, supplierId: null, costCents, marginPct, priceCents,
  isService: false, sellBy: 'unit', minStock: 0, tracksExpiration: false, variants: [], stock: 10,
  stockStatus: 'ok', salesRank: 1, active: true, lastPriceChange: null,
});

const alfajor = product('a', 'Alfajor', 70_000, 57, 110_000);
const sugus = product('s', 'Sugus', 3_000, 60, 5_000);
const marlboro = product('m', 'Marlboro', 414_000, 11, 460_000, 'cig');

describe('buildPreview', () => {
  it('usa el redondeo de cada categoría por defecto', () => {
    const rows = buildPreview([alfajor, marlboro], [golosinas, cigarrillos], { mode: 'cost', pct: 8, rounding: 'category' });
    const byId = Object.fromEntries(rows.map((r) => [r.product.id, r.after.priceCents]));
    expect(byId['a']).toBe(120_000); // $ 1.187 → $ 1.200 (a $ 50)
    expect(byId['m']).toBe(496_000); // $ 4.963 → $ 4.960 (a $ 10)
  });

  it('un redondeo forzado pisa el de la categoría', () => {
    const [row] = buildPreview([marlboro], [cigarrillos], { mode: 'cost', pct: 8, rounding: 100 });
    expect(row.after.priceCents).toBe(500_000);
  });

  it('marca para revisar cuando el redondeo deja el precio igual, y la pone primero', () => {
    const rows = buildPreview([alfajor, sugus], [golosinas], { mode: 'cost', pct: 8, rounding: 'category' });
    expect(rows[0].product.id).toBe('s');
    expect(rows[0].flag).toBe('same');
    expect(rows[1].flag).toBeNull();
  });

  it('marca precio debajo del costo', () => {
    const [row] = buildPreview([product('x', 'X', 100_000, 20, 120_000)], [golosinas], { mode: 'price', pct: -30, rounding: 10 });
    expect(row.flag).toBe('below-cost');
  });
});

describe('summarize', () => {
  it('cuenta, promedia la variación real y suma los que hay que revisar', () => {
    const rows = buildPreview([alfajor, sugus], [golosinas], { mode: 'cost', pct: 8, rounding: 'category' });
    // Alfajor +9,09 %, Sugus 0 % → promedio 4,5 %
    expect(summarize(rows)).toEqual({ count: 2, avgChangePct: 4.5, toReview: 1 });
  });

  it('sin filas', () => {
    expect(summarize([])).toEqual({ count: 0, avgChangePct: 0, toReview: 0 });
  });
});

describe('parsePercent', () => {
  it('acepta formatos habituales', () => {
    expect(parsePercent('8')).toBe(8);
    expect(parsePercent('8,5')).toBe(8.5);
    expect(parsePercent('+10')).toBe(10);
    expect(parsePercent('-5')).toBe(-5);
    expect(parsePercent('12 %')).toBe(12);
  });

  it('rechaza lo inválido', () => {
    expect(parsePercent('')).toBeNull();
    expect(parsePercent('abc')).toBeNull();
    expect(parsePercent('8,555')).toBeNull();
  });
});
