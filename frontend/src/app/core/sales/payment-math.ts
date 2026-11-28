import { Payment } from './cart.models';

export interface PaymentSummary {
  /** Suma de pagos aprobados que no son efectivo. */
  nonCashCents: number;
  /** Lo recibido en efectivo (puede ser más que lo que falta). */
  cashTenderedCents: number;
  /** La parte del efectivo que se aplica a la venta. */
  cashAppliedCents: number;
  /** Lo que se le devuelve al cliente. */
  changeCents: number;
  /** Total pagado que se aplica a la venta. */
  paidCents: number;
  /** Lo que falta cobrar. */
  remainingCents: number;
  /** Pagos esperando confirmación (QR). */
  pendingCents: number;
  /** true si se puede confirmar: todo cubierto y nada pendiente. */
  complete: boolean;
}

/**
 * Reglas del cobro:
 * - Los medios que no son efectivo **no dan vuelto**: se aplican completos.
 * - El efectivo cubre lo que queda; el excedente es vuelto.
 * - Los pagos pendientes (QR esperando) y rechazados no cuentan.
 */
export function summarizePayments(totalCents: number, payments: Payment[]): PaymentSummary {
  const approved = payments.filter((p) => p.status === 'approved');
  const nonCashCents = sum(approved.filter((p) => p.method !== 'cash'));
  const cashTenderedCents = sum(approved.filter((p) => p.method === 'cash'));
  const pendingCents = sum(payments.filter((p) => p.status === 'pending'));

  const dueForCash = Math.max(0, totalCents - nonCashCents);
  const cashAppliedCents = Math.min(cashTenderedCents, dueForCash);
  const changeCents = Math.max(0, cashTenderedCents - dueForCash);
  const paidCents = nonCashCents + cashAppliedCents;
  const remainingCents = Math.max(0, totalCents - paidCents);

  return {
    nonCashCents,
    cashTenderedCents,
    cashAppliedCents,
    changeCents,
    paidCents,
    remainingCents,
    pendingCents,
    complete: totalCents > 0 && remainingCents === 0 && pendingCents === 0 && nonCashCents <= totalCents,
  };
}

/**
 * Máximo para un pago que no es efectivo (no puede haber vuelto en tarjeta o QR):
 * el total menos los otros pagos no-efectivo aprobados o pendientes.
 */
export function maxNonCashCents(totalCents: number, payments: Payment[], excludeId?: string): number {
  const others = payments.filter(
    (p) => p.id !== excludeId && p.method !== 'cash' && p.status !== 'rejected',
  );
  return Math.max(0, totalCents - sum(others));
}

/**
 * Montos sugeridos para "Recibido" en efectivo: el justo y redondeos hacia arriba
 * con billetes habituales. Ej.: falta $ 12.500 → justo, $ 13.000, $ 14.000, $ 15.000, $ 20.000.
 */
export function suggestCashCents(remainingCents: number, max = 4): number[] {
  if (remainingCents <= 0) return [];
  const steps = [1_000, 2_000, 5_000, 10_000, 20_000].map((pesos) => pesos * 100);
  const rounded = steps.map((s) => Math.ceil(remainingCents / s) * s).filter((v) => v > remainingCents);
  return [...new Set(rounded)].sort((a, b) => a - b).slice(0, max);
}

const sum = (ps: Payment[]) => ps.reduce((s, p) => s + p.amountCents, 0);
