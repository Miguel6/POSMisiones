export interface CartLine {
  /** `productId:variantId`: el mismo producto y variante se suma a la misma línea. */
  id: string;
  productId: string;
  variantId: string | null;
  name: string;
  /** Segunda línea: categoría y código, o variante. */
  detail: string;
  /** Token de la paleta para el punto de color (aqua, lavander…). */
  color: string;
  /** Precio unitario al momento de agregarlo (centavos). */
  unitPriceCents: number;
  qty: number;
  isService: boolean;
}

export type PaymentMethod = 'cash' | 'debit' | 'credit' | 'qr' | 'transfer' | 'account';
export type PaymentStatus = 'approved' | 'pending' | 'rejected';
export type ReceiptType = 'ticket' | 'invoice-b' | 'invoice-a' | 'none';

export interface Payment {
  id: string;
  method: PaymentMethod;
  /**
   * Monto del pago en centavos. En efectivo es lo **recibido**: lo que se aplica a la venta
   * y el vuelto se calculan con `summarizePayments()`.
   */
  amountCents: number;
  status: PaymentStatus;
  /** Cupón del Posnet, n.° de operación, etc. */
  reference?: string;
  /** Id del cobro en el proveedor (QR de Mercado Pago). */
  externalId?: string;
  /** Motivo del rechazo, para mostrar. */
  message?: string;
  createdAt: string;
}

export interface Sale {
  /** GUID generado en el cliente: idempotencia al sincronizar (ver CLAUDE.md). */
  id: string;
  createdAt: string; // ISO UTC
  lines: CartLine[];
  payments: Payment[];
  receiptType: ReceiptType;
  /** Cuándo se puso en espera (F9), si está en espera. */
  heldAt?: string;
}

/** Resumen de la última venta confirmada, para mostrar el vuelto al volver a la caja. */
export interface CompletedSale {
  id: string;
  totalCents: number;
  changeCents: number;
  at: string;
}

export type NewCartLine = Omit<CartLine, 'id' | 'qty'>;
