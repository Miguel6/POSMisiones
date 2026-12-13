import { bulkPriceChange, calcPriceCents, rawPriceCents, roundCents, toCents } from './pricing';

describe('calcPriceCents', () => {
  it('aplica el margen sobre el costo', () => {
    expect(calcPriceCents(460_000, 50, 50)).toBe(690_000); // $ 4.600 + 50 % = $ 6.900
  });

  it('redondea al múltiplo más cercano (hacia abajo)', () => {
    expect(calcPriceCents(56_000, 70, 50)).toBe(95_000); // $ 952 → $ 950
  });

  it('redondea al múltiplo más cercano (hacia arriba)', () => {
    expect(calcPriceCents(70_000, 57, 50)).toBe(110_000); // $ 1.099 → $ 1.100
  });

  it('en la mitad exacta redondea para arriba', () => {
    expect(calcPriceCents(210_000, 45, 50)).toBe(305_000); // $ 3.045 → $ 3.050
  });

  it('respeta redondeos de $ 10 y $ 100', () => {
    // $ 1.000 + 23,4 % = $ 1.234
    expect(calcPriceCents(100_000, 23.4, 10)).toBe(123_000);
    expect(calcPriceCents(100_000, 23.4, 100)).toBe(120_000);
  });

  it('margen 0 deja el costo redondeado', () => {
    expect(calcPriceCents(123_456, 0, 10)).toBe(123_000);
  });

  it('costo 0 da precio 0', () => {
    expect(calcPriceCents(0, 80, 50)).toBe(0);
  });

  it('acepta márgenes con decimales', () => {
    expect(rawPriceCents(100_000, 12.5)).toBe(112_500);
  });
});

describe('toCents', () => {
  it('evita errores de punto flotante', () => {
    expect(toCents(0.1 + 0.2)).toBe(30);
    expect(toCents(4600)).toBe(460_000);
    expect(toCents(null)).toBe(0);
  });
});

describe('roundCents', () => {
  it('sin redondeo deja el centavo', () => {
    expect(roundCents(123_456, 0)).toBe(123_456);
  });
});

describe('bulkPriceChange', () => {
  // Valores del mockup "Aumento masivo": +8 % al costo, redondeo a $ 50.
  it('sube el costo y recalcula el precio con el margen', () => {
    const alfajor = { costCents: 70_000, marginPct: 57, priceCents: 110_000 };
    expect(bulkPriceChange(alfajor, { mode: 'cost', pct: 8, roundTo: 50 })).toEqual({
      costCents: 75_600, marginPct: 57, priceCents: 120_000,
    });
  });

  it('el redondeo puede dejar el precio igual (para revisar)', () => {
    const sugus = { costCents: 3_000, marginPct: 60, priceCents: 5_000 };
    expect(bulkPriceChange(sugus, { mode: 'cost', pct: 8, roundTo: 50 }).priceCents).toBe(5_000);
  });

  it('solo el precio: el costo queda igual y el margen sube', () => {
    const coca = { costCents: 153_000, marginPct: 50, priceCents: 230_000 };
    expect(bulkPriceChange(coca, { mode: 'price', pct: 10, roundTo: 100 })).toEqual({
      costCents: 153_000, marginPct: 63.4, priceCents: 250_000,
    });
  });

  it('0 % no cambia nada, aunque el precio guardado no coincida con la cuenta desde el costo', () => {
    // $ 1.530 × 1,5 = $ 2.295, pero el precio está guardado redondeado a $ 2.300
    const coca = { costCents: 153_000, marginPct: 50, priceCents: 230_000 };
    for (const mode of ['cost', 'price'] as const) {
      expect(bulkPriceChange(coca, { mode, pct: 0, roundTo: 0 })).toEqual(coca);
    }
  });

  it('monto fijo al costo: el precio sube el monto × (1 + margen)', () => {
    // +$ 100 al costo con 50 % de margen → +$ 150 al precio ($ 1.530 → $ 1.630 → $ 2.445 → $ 2.450 a $ 50)
    const coca = { costCents: 153_000, marginPct: 50, priceCents: 230_000 };
    expect(bulkPriceChange(coca, { mode: 'cost', pct: 0, amountCents: 10_000, roundTo: 50 })).toEqual({
      costCents: 163_000, marginPct: 50, priceCents: 245_000,
    });
  });

  it('monto fijo al precio: el costo queda igual y el margen sube', () => {
    const coca = { costCents: 153_000, marginPct: 50, priceCents: 230_000 };
    expect(bulkPriceChange(coca, { mode: 'price', pct: 0, amountCents: 10_000, roundTo: 50 })).toEqual({
      costCents: 153_000, marginPct: 56.86, priceCents: 240_000,
    });
  });

  it('monto fijo negativo baja', () => {
    const p = { costCents: 100_000, marginPct: 50, priceCents: 150_000 };
    expect(bulkPriceChange(p, { mode: 'price', pct: 0, amountCents: -20_000, roundTo: 10 }).priceCents).toBe(130_000);
  });

  it('monto 0 no cambia nada', () => {
    const coca = { costCents: 153_000, marginPct: 50, priceCents: 230_000 };
    expect(bulkPriceChange(coca, { mode: 'cost', pct: 10, amountCents: 0, roundTo: 0 })).toEqual(coca);
  });

  it('acepta bajas de precio', () => {
    const p = { costCents: 100_000, marginPct: 50, priceCents: 150_000 };
    expect(bulkPriceChange(p, { mode: 'cost', pct: -10, roundTo: 10 }).priceCents).toBe(135_000);
  });

  it('una baja fuerte del precio puede dejar margen negativo', () => {
    const p = { costCents: 100_000, marginPct: 20, priceCents: 120_000 };
    expect(bulkPriceChange(p, { mode: 'price', pct: -30, roundTo: 10 }).marginPct).toBeLessThan(0);
  });
});
