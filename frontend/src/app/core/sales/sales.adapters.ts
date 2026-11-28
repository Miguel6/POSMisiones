import { Injectable } from '@angular/core';
import { Adapter, RequestAdapter, oneOf } from '../api/adapter';
import { Session } from '../auth/auth.models';
import { Sale } from './cart.models';
import { PaymentSummary } from './payment-math';
import { QrChargeDto, SaleRequestDto, SaleResponseDto } from './sales.dto';

/** Todo lo necesario para armar la venta que se manda a la API. */
export interface SaleDraft {
  sale: Sale;
  totalCents: number;
  summary: PaymentSummary;
  session: Session;
}

export type SaleResult = 'created' | 'exists';

export interface QrCharge {
  id: string;
  saleId: string;
  amountCents: number;
  status: 'pending' | 'approved' | 'rejected';
  expiresAt: string;
  operationId: string | null;
  message: string | null;
}

/**
 * Venta confirmada → body de POST /api/sales. El efectivo se manda con lo **aplicado**
 * (no lo recibido), así la suma de pagos es exactamente el total; lo recibido y el vuelto van aparte.
 */
@Injectable({ providedIn: 'root' })
export class SaleRequestAdapter implements RequestAdapter<SaleDraft, SaleRequestDto> {
  toRequest({ sale, totalCents, summary, session }: SaleDraft): SaleRequestDto {
    const payments: SaleRequestDto['payments'] = sale.payments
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
}

/** "Ya existe" también es un éxito: la venta llegó dos veces y la API no la duplicó. */
@Injectable({ providedIn: 'root' })
export class SaleResponseAdapter implements Adapter<SaleResponseDto, SaleResult> {
  adapt(dto: SaleResponseDto): SaleResult {
    return oneOf(dto.status, ['created', 'exists'] as const, 'created');
  }
}

@Injectable({ providedIn: 'root' })
export class QrChargeAdapter implements Adapter<QrChargeDto, QrCharge> {
  adapt(dto: QrChargeDto): QrCharge {
    return {
      id: dto.id,
      saleId: dto.saleId,
      amountCents: dto.amountCents,
      // Un estado desconocido se trata como pendiente: se vuelve a consultar, nunca se da por cobrado.
      status: oneOf(dto.status, ['pending', 'approved', 'rejected'] as const, 'pending'),
      expiresAt: dto.expiresAt,
      operationId: dto.operationId ?? null,
      message: dto.message ?? null,
    };
  }
}
