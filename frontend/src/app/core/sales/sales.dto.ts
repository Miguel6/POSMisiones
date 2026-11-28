/** Contrato de /api/sales y /api/payments/qr, tal cual. Montos en centavos. */

export interface SaleRequestDto {
  id: string;
  createdAt: string;
  register: number;
  shift: string;
  receiptType: string;
  totalCents: number;
  lines: { productId: string; variantId: string | null; qty: number; unitPriceCents: number }[];
  payments: {
    method: string;
    /** Lo aplicado a la venta. La suma de todos los pagos es igual al total. */
    amountCents: number;
    tenderedCents?: number;
    changeCents?: number;
    reference?: string;
    externalId?: string;
  }[];
}

export interface SaleResponseDto {
  status: string;
}

export interface QrChargeDto {
  id: string;
  saleId: string;
  amountCents: number;
  status: string;
  expiresAt: string;
  operationId?: string | null;
  message?: string | null;
}
