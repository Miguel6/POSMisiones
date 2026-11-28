import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Session } from '../auth/auth.models';
import { PaymentMethod, ReceiptType, Sale } from './cart.models';
import { PaymentSummary } from './payment-math';

/** Lo que recibe POST /api/sales. Montos en centavos. */
export interface SalePayload {
  id: string;
  createdAt: string;
  register: number;
  shift: string;
  receiptType: ReceiptType;
  totalCents: number;
  lines: { productId: string; variantId: string | null; qty: number; unitPriceCents: number }[];
  payments: {
    method: PaymentMethod;
    /** Lo aplicado a la venta. La suma de todos los pagos es igual al total. */
    amountCents: number;
    tenderedCents?: number;
    changeCents?: number;
    reference?: string;
    externalId?: string;
  }[];
}

export interface QrCharge {
  id: string;
  saleId: string;
  amountCents: number;
  status: 'pending' | 'approved' | 'rejected';
  expiresAt: string;
  operationId: string | null;
  message: string | null;
}

@Injectable({ providedIn: 'root' })
export class SalesApiService {
  private readonly http = inject(HttpClient);

  /** Idempotente: si la venta ya existe, la API responde 200 "exists" y no la duplica. */
  submit(payload: SalePayload): Promise<{ status: 'created' | 'exists' }> {
    return firstValueFrom(this.http.post<{ status: 'created' | 'exists' }>('/api/sales', payload));
  }

  createQr(saleId: string, amountCents: number): Promise<QrCharge> {
    return firstValueFrom(this.http.post<QrCharge>('/api/payments/qr', { saleId, amountCents }));
  }

  getQr(id: string): Promise<QrCharge> {
    return firstValueFrom(this.http.get<QrCharge>(`/api/payments/qr/${id}`));
  }

  /** Solo desarrollo: fuerza el resultado del QR en el mock. */
  simulateQr(id: string, status: 'approved' | 'rejected'): Promise<QrCharge> {
    return firstValueFrom(this.http.post<QrCharge>(`/api/payments/qr/${id}/simulate`, { status }));
  }
}

/**
 * Arma la venta para la API. El efectivo se manda con lo **aplicado** (no lo recibido),
 * así la suma de pagos es exactamente el total; lo recibido y el vuelto van aparte.
 */
export function buildSalePayload(sale: Sale, totalCents: number, summary: PaymentSummary, session: Session): SalePayload {
  const payments: SalePayload['payments'] = sale.payments
    .filter((p) => p.status === 'approved' && p.method !== 'cash')
    .map((p) => ({
      method: p.method,
      amountCents: p.amountCents,
      ...(p.reference ? { reference: p.reference } : {}),
      ...(p.externalId ? { externalId: p.externalId } : {}),
    }));

  if (summary.cashAppliedCents > 0) {
    payments.push({
      method: 'cash',
      amountCents: summary.cashAppliedCents,
      tenderedCents: summary.cashTenderedCents,
      changeCents: summary.changeCents,
    });
  }

  return {
    id: sale.id,
    createdAt: sale.createdAt,
    register: session.register,
    shift: session.shift,
    receiptType: sale.receiptType,
    totalCents,
    lines: sale.lines.map((l) => ({
      productId: l.productId,
      variantId: l.variantId,
      qty: l.qty,
      unitPriceCents: l.unitPriceCents,
    })),
    payments,
  };
}
