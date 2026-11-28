import { PaymentMethod } from '../../core/sales/cart.models';

export interface PaymentMethodInfo {
  method: PaymentMethod;
  label: string;
  /** Atajo de teclado en Cobro (ver CLAUDE.md). */
  key: string;
  /** Token de la paleta (ver CLAUDE.md: efectivo grass, débito blue-jeans…). */
  color: string;
  icon: string;
  /** Texto chico por defecto en el botón. */
  hint: string;
  /** Pendiente de implementar: se muestra deshabilitado con el motivo. */
  unavailable?: string;
}

export const PAYMENT_METHODS: PaymentMethodInfo[] = [
  { method: 'cash', label: 'Efectivo', key: 'F1', color: 'grass', icon: 'pi-money-bill', hint: 'con vuelto' },
  { method: 'debit', label: 'Débito', key: 'F2', color: 'blue-jeans', icon: 'pi-credit-card', hint: 'Posnet' },
  { method: 'credit', label: 'Crédito', key: 'F3', color: 'lavander', icon: 'pi-credit-card', hint: 'Posnet' },
  { method: 'qr', label: 'QR Mercado Pago', key: 'F4', color: 'aqua', icon: 'pi-qrcode', hint: 'el cliente escanea' },
  { method: 'transfer', label: 'Transferencia', key: 'F5', color: 'mint', icon: 'pi-arrow-right-arrow-left', hint: 'alias' },
  {
    method: 'account', label: 'Fiado', key: 'F6', color: 'bittersweet', icon: 'pi-book', hint: 'cuenta cte.',
    unavailable: 'Requiere elegir un cliente (próximamente).',
  },
];

export const methodInfo = (m: PaymentMethod): PaymentMethodInfo =>
  PAYMENT_METHODS.find((x) => x.method === m)!;
