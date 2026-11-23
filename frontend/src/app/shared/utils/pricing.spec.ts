import { calcPriceCents, rawPriceCents, toCents } from './pricing';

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
