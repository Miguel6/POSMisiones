import { formatCentsForInput, parseMoneyToCents } from './money';

describe('parseMoneyToCents', () => {
  it('enteros con y sin puntos de miles', () => {
    expect(parseMoneyToCents('15000')).toBe(1_500_000);
    expect(parseMoneyToCents('15.000')).toBe(1_500_000);
    expect(parseMoneyToCents('1.234.567')).toBe(123_456_700);
  });

  it('decimales con coma', () => {
    expect(parseMoneyToCents('$ 15.000,50')).toBe(1_500_050);
    expect(parseMoneyToCents('15000,5')).toBe(1_500_050);
  });

  it('punto decimal si no parece de miles', () => {
    expect(parseMoneyToCents('99.5')).toBe(9_950);
  });

  it('inválidos', () => {
    expect(parseMoneyToCents('')).toBeNull();
    expect(parseMoneyToCents('abc')).toBeNull();
    expect(parseMoneyToCents('1,2,3')).toBeNull();
    expect(parseMoneyToCents('-500')).toBeNull();
  });
});

describe('formatCentsForInput', () => {
  it('sin decimales si es entero', () => {
    expect(formatCentsForInput(1_500_000)).toBe('15.000');
    expect(formatCentsForInput(1_500_050)).toBe('15.000,50');
  });
});
