import { Session } from '../auth/auth.models';
import { Payment, Sale } from './cart.models';
import { summarizePayments } from './payment-math';
import { QrChargeAdapter, SaleRequestAdapter, SaleResponseAdapter } from './sales.adapters';

const session: Session = {
  user: { id: 'u', name: 'Lucía', role: 'Cajero' },
  token: 't', expiresAt: '', register: 1, shift: 'morning', startedAt: '',
};

const pay = (method: Payment['method'], pesos: number, status: Payment['status'] = 'approved'): Payment => ({
  id: method, method, amountCents: pesos * 100, status, createdAt: '',
});

describe('SaleRequestAdapter', () => {
  const adapter = new SaleRequestAdapter();
  const sale: Sale = {
    id: '00000000-0000-4000-8000-000000000000',
    createdAt: '2026-11-28T12:00:00Z',
    receiptType: 'ticket',
    lines: [
      { id: 'x', productId: 'p-1', variantId: null, name: 'Coca', detail: '', color: 'aqua', unitPriceCents: 230_000, qty: 2, isService: false },
    ],
    payments: [pay('qr', 1_000), pay('qr', 500, 'rejected'), pay('cash', 5_000)],
  };
  const total = 460_000;

  it('el efectivo va con lo aplicado y la suma de pagos da el total', () => {
    const dto = adapter.toRequest({ sale, totalCents: total, summary: summarizePayments(total, sale.payments), session });
    expect(dto.payments).toEqual([
      { method: 'qr', amountCents: 100_000 },
      { method: 'cash', amountCents: 360_000, tenderedCents: 500_000, changeCents: 140_000 },
    ]);
    expect(dto.payments.reduce((s, p) => s + p.amountCents, 0)).toBe(total);
  });

  it('no manda pagos rechazados y toma caja y turno de la sesión', () => {
    const dto = adapter.toRequest({ sale, totalCents: total, summary: summarizePayments(total, sale.payments), session });
    expect(dto.payments.some((p) => p.amountCents === 50_000)).toBe(false);
    expect(dto).toMatchObject({ register: 1, shift: 'morning', id: sale.id });
  });
});

describe('SaleResponseAdapter', () => {
  it('"exists" también es éxito (idempotencia)', () => {
    expect(new SaleResponseAdapter().adapt({ status: 'exists' })).toBe('exists');
  });
});

describe('QrChargeAdapter', () => {
  const adapter = new QrChargeAdapter();
  const dto = { id: 'q', saleId: 's', amountCents: 100, status: 'approved', expiresAt: '' };

  it('estado desconocido = pendiente: nunca se da por cobrado algo que no se sabe', () => {
    expect(adapter.adapt({ ...dto, status: 'in_process' }).status).toBe('pending');
  });

  it('campos que faltan quedan en null', () => {
    expect(adapter.adapt(dto)).toMatchObject({ status: 'approved', operationId: null, message: null });
  });
});
