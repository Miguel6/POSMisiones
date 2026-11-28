import { Payment, PaymentMethod, PaymentStatus } from './cart.models';
import { maxNonCashCents, planElectronicPayment, suggestCashCents, summarizePayments } from './payment-math';

let n = 0;
const pay = (method: PaymentMethod, pesos: number, status: PaymentStatus = 'approved'): Payment => ({
  id: `p${++n}`, method, amountCents: pesos * 100, status, createdAt: '',
});

describe('summarizePayments', () => {
  const total = 22_500 * 100;

  it('caso del mockup: QR $ 10.000 + efectivo $ 15.000 → vuelto $ 2.500', () => {
    const s = summarizePayments(total, [pay('qr', 10_000), pay('cash', 15_000)]);
    expect(s.cashAppliedCents).toBe(12_500 * 100);
    expect(s.changeCents).toBe(2_500 * 100);
    expect(s.paidCents).toBe(total);
    expect(s.remainingCents).toBe(0);
    expect(s.complete).toBe(true);
  });

  it('QR rechazado no cuenta: falta lo mismo y no hay vuelto', () => {
    const s = summarizePayments(total, [pay('qr', 10_000, 'rejected'), pay('cash', 12_500)]);
    expect(s.paidCents).toBe(12_500 * 100);
    expect(s.remainingCents).toBe(10_000 * 100);
    expect(s.changeCents).toBe(0);
    expect(s.complete).toBe(false);
  });

  it('QR pendiente no cuenta y no deja confirmar', () => {
    const s = summarizePayments(total, [pay('qr', 10_000, 'pending'), pay('cash', 12_500)]);
    expect(s.pendingCents).toBe(10_000 * 100);
    expect(s.complete).toBe(false);
  });

  it('efectivo justo: sin vuelto', () => {
    const s = summarizePayments(total, [pay('cash', 22_500)]);
    expect(s.changeCents).toBe(0);
    expect(s.complete).toBe(true);
  });

  it('efectivo de menos: falta la diferencia', () => {
    const s = summarizePayments(total, [pay('cash', 20_000)]);
    expect(s.remainingCents).toBe(2_500 * 100);
    expect(s.complete).toBe(false);
  });

  it('tarjeta por el total: el efectivo que sobre es todo vuelto', () => {
    const s = summarizePayments(total, [pay('debit', 22_500), pay('cash', 1_000)]);
    expect(s.cashAppliedCents).toBe(0);
    expect(s.changeCents).toBe(1_000 * 100);
    expect(s.complete).toBe(true);
  });

  it('sin pagos: falta todo', () => {
    const s = summarizePayments(total, []);
    expect(s.remainingCents).toBe(total);
    expect(s.complete).toBe(false);
  });

  it('venta en $ 0 no se puede confirmar', () => {
    expect(summarizePayments(0, []).complete).toBe(false);
  });
});

describe('maxNonCashCents', () => {
  it('lo que queda después de otros pagos no-efectivo (el efectivo no cuenta)', () => {
    const ps = [pay('qr', 10_000), pay('cash', 5_000)];
    expect(maxNonCashCents(22_500 * 100, ps)).toBe(12_500 * 100);
  });

  it('cuenta los pendientes pero no los rechazados', () => {
    const ps = [pay('qr', 10_000, 'pending'), pay('debit', 5_000, 'rejected')];
    expect(maxNonCashCents(22_500 * 100, ps)).toBe(12_500 * 100);
  });

  it('excluye el pago que se está editando', () => {
    const debit = pay('debit', 22_500);
    expect(maxNonCashCents(22_500 * 100, [debit], debit.id)).toBe(22_500 * 100);
  });
});

describe('planElectronicPayment', () => {
  const total = 6_600 * 100;

  it('sin efectivo: va por todo', () => {
    expect(planElectronicPayment(total, [])).toEqual({ amountCents: total, replacesCash: false });
  });

  it('efectivo parcial: va por lo que el efectivo no cubre', () => {
    expect(planElectronicPayment(total, [pay('cash', 5_000)])).toEqual({ amountCents: 1_600 * 100, replacesCash: false });
  });

  it('efectivo justo: reemplaza al efectivo (no lo convierte en vuelto)', () => {
    expect(planElectronicPayment(total, [pay('cash', 6_600)])).toEqual({ amountCents: total, replacesCash: true });
  });

  it('efectivo de más: también lo reemplaza', () => {
    expect(planElectronicPayment(total, [pay('cash', 10_000)])).toEqual({ amountCents: total, replacesCash: true });
  });

  it('con otro pago electrónico: el reemplazo va por lo que ese no cubre', () => {
    const ps = [pay('qr', 4_000), pay('cash', 2_600)];
    expect(planElectronicPayment(total, ps)).toEqual({ amountCents: 2_600 * 100, replacesCash: true });
  });

  it('electrónicos ya cubren todo: nada', () => {
    expect(planElectronicPayment(total, [pay('debit', 6_600)])).toEqual({ amountCents: 0, replacesCash: false });
  });

  it('el resultado nunca deja vuelto por un medio electrónico', () => {
    const before = [pay('cash', 6_600)];
    const plan = planElectronicPayment(total, before);
    const after = [...(plan.replacesCash ? [] : before), pay('debit', plan.amountCents / 100)];
    const s = summarizePayments(total, after);
    expect(s.changeCents).toBe(0);
    expect(s.complete).toBe(true);
  });
});

describe('suggestCashCents', () => {
  it('redondea hacia arriba con billetes habituales', () => {
    expect(suggestCashCents(12_500 * 100)).toEqual([13_000, 14_000, 15_000, 20_000].map((p) => p * 100));
  });

  it('no repite ni sugiere el monto justo', () => {
    expect(suggestCashCents(20_000 * 100)).toEqual([]);
    expect(suggestCashCents(850 * 100)).toEqual([1_000, 2_000, 5_000, 10_000].map((p) => p * 100));
  });

  it('nada si no falta cobrar', () => {
    expect(suggestCashCents(0)).toEqual([]);
  });
});
