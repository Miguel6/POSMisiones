import { Category, Product } from '../../core/catalog/catalog.models';
import {
  amountError,
  buildPreview,
  parsePercent,
  percentError,
  signedAmountCents,
  signedPercent,
  summarize,
} from './bulk-price-preview';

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
    expect(summarize(rows)).toEqual({ count: 2, nonPositive: 0, avgChangePct: 4.5, toReview: 1 });
  });

  it('sin filas', () => {
    expect(summarize([])).toEqual({ count: 0, nonPositive: 0, avgChangePct: 0, toReview: 0 });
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

describe('signedPercent', () => {
  it('la dirección define el signo', () => {
    expect(signedPercent('10', 'up')).toBe(10);
    expect(signedPercent('10', 'down')).toBe(-10);
    expect(signedPercent('7,5', 'down')).toBe(-7.5);
  });

  it('un signo tipeado se ignora: manda el selector', () => {
    expect(signedPercent('-10', 'up')).toBe(10);
    expect(signedPercent('-10', 'down')).toBe(-10);
  });

  it('inválido', () => {
    expect(signedPercent('abc', 'down')).toBeNull();
  });
});

describe('percentError', () => {
  it('vacío no es error (todavía no escribió)', () => {
    expect(percentError('', 'up')).toBeNull();
  });

  it('límites distintos para subir y bajar', () => {
    expect(percentError('500', 'up')).toBeNull();
    expect(percentError('501', 'up')).toMatch(/subir más de 500/);
    expect(percentError('90', 'down')).toBeNull();
    expect(percentError('91', 'down')).toMatch(/bajar más de 90/);
  });

  it('0 e inválidos', () => {
    expect(percentError('0', 'down')).toMatch(/no puede ser 0/);
    expect(percentError('x', 'up')).toMatch(/Ingresá un número/);
  });
});

describe('bajas de precio en la vista previa', () => {
  it('bajar el costo baja el precio con el mismo margen', () => {
    const [row] = buildPreview([alfajor], [golosinas], { mode: 'cost', pct: -10, rounding: 'category' });
    expect(row.after.costCents).toBe(63_000);
    expect(row.after.priceCents).toBe(100_000); // $ 989,10 → $ 1.000 (a $ 50)
    expect(row.flag).toBeNull();
  });

  it('bajar solo el precio puede dejarlo debajo del costo', () => {
    const [row] = buildPreview([marlboro], [cigarrillos], { mode: 'price', pct: -20, rounding: 'category' });
    expect(row.after.priceCents).toBe(368_000); // costo $ 4.140, precio $ 3.680
    expect(row.flag).toBe('below-cost');
  });
});

describe('cambio por monto fijo', () => {
  it('+$ 100 al costo del alfajor (margen 57 %): el precio sube ~$ 157', () => {
    const [row] = buildPreview([alfajor], [golosinas], { mode: 'cost', pct: 0, amountCents: 10_000, rounding: 'category' });
    expect(row.after.costCents).toBe(80_000);
    expect(row.after.priceCents).toBe(125_000); // $ 1.256 → $ 1.250 (a $ 50)
  });

  it('restar más de lo que vale deja el precio en $ 0 o menos: se marca para bloquear', () => {
    const rows = buildPreview([sugus, alfajor], [golosinas], { mode: 'price', pct: 0, amountCents: -10_000, rounding: 'category' });
    const sugusRow = rows.find((r) => r.product.id === 's')!;
    expect(sugusRow.flag).toBe('non-positive'); // $ 50 − $ 100
    expect(summarize(rows).nonPositive).toBe(1);
  });

  it('el monto 0 es "sin cambio"', () => {
    const [row] = buildPreview([alfajor], [golosinas], { mode: 'price', pct: 0, amountCents: 0, rounding: 'category' });
    expect(row.after.priceCents).toBe(alfajor.priceCents);
    expect(row.flag).toBeNull();
  });
});

describe('signedAmountCents / amountError', () => {
  it('formato argentino y dirección', () => {
    expect(signedAmountCents('100', 'up')).toBe(10_000);
    expect(signedAmountCents('1.500', 'down')).toBe(-150_000);
    expect(signedAmountCents('150,50', 'up')).toBe(15_050);
    expect(signedAmountCents('-100', 'up')).toBe(10_000);
  });

  it('errores', () => {
    expect(amountError('', 'up')).toBeNull();
    expect(amountError('abc', 'up')).toMatch(/Ingresá un monto/);
    expect(amountError('0', 'down')).toMatch(/no puede ser \$ 0/);
    expect(amountError('2.000.000', 'up')).toMatch(/demasiado grande/);
  });
});
