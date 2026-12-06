import { Injectable, computed, effect, signal } from '@angular/core';
import { CartLine, CompletedSale, NewCartLine, Payment, ReceiptType, Sale } from './cart.models';
import { summarizePayments } from './payment-math';

const STORAGE_KEY = 'kiosco.cart';
const MAX_QTY = 9999;

interface CartState {
  current: Sale;
  held: Sale[];
}

/**
 * Venta en curso de la caja y ventas en espera (F9).
 * Se guarda en localStorage: un F5 o un cierre del navegador no pierde la venta.
 * La usan Caja (arma la venta) y Cobro (la cobra).
 */
@Injectable({ providedIn: 'root' })
export class CartService {
  private readonly state = signal<CartState>(restore() ?? { current: newSale(), held: [] });
  private readonly _selectedLineId = signal<string | null>(null);
  private readonly _lastCompleted = signal<CompletedSale | null>(null);

  readonly sale = computed(() => this.state().current);
  readonly lines = computed(() => this.state().current.lines);
  readonly held = computed(() => this.state().held);
  readonly isEmpty = computed(() => this.lines().length === 0);

  readonly totalCents = computed(() =>
    this.lines().reduce((sum, l) => sum + l.unitPriceCents * l.qty, 0),
  );
  readonly unitCount = computed(() => this.lines().reduce((sum, l) => sum + l.qty, 0));

  readonly payments = computed(() => this.state().current.payments);
  readonly receiptType = computed(() => this.state().current.receiptType);
  readonly paymentSummary = computed(() => summarizePayments(this.totalCents(), this.payments()));

  /** Última venta confirmada (para mostrar el vuelto en la caja). Se borra al empezar otra. */
  readonly lastCompleted = this._lastCompleted.asReadonly();

  /** Línea resaltada: la última agregada, o la que se elige con flechas o clic. */
  readonly selectedLineId = computed(() => {
    const id = this._selectedLineId();
    const lines = this.lines();
    return lines.some((l) => l.id === id) ? id : (lines.at(-1)?.id ?? null);
  });

  constructor() {
    effect(() => persist(this.state()));
  }

  qtyInCart(productId: string, variantId: string | null): number {
    return this.lines().find((l) => l.id === lineId(productId, variantId))?.qty ?? 0;
  }

  /** Agrega o suma a la línea existente, y la deja resaltada. */
  add(item: NewCartLine, qty = 1): CartLine {
    const id = lineId(item.productId, item.variantId);
    const existing = this.lines().find((l) => l.id === id);
    const line: CartLine = existing
      ? { ...existing, qty: clampQty(existing.qty + qty) }
      : { ...item, id, qty: clampQty(qty) };

    this.updateLines((lines) =>
      existing ? lines.map((l) => (l.id === id ? line : l)) : [...lines, line],
    );
    this._selectedLineId.set(id);
    this._lastCompleted.set(null);
    return line;
  }

  setQty(id: string, qty: number): void {
    if (!Number.isFinite(qty)) return;
    this.updateLines((lines) => lines.map((l) => (l.id === id ? { ...l, qty: clampQty(qty) } : l)));
  }

  changeQty(id: string, delta: number): void {
    const line = this.lines().find((l) => l.id === id);
    if (line) this.setQty(id, line.qty + delta);
  }

  /** Quita la línea y resalta la siguiente (o la anterior si era la última). */
  remove(id: string): void {
    const lines = this.lines();
    const i = lines.findIndex((l) => l.id === id);
    if (i === -1) return;
    const next = lines[i + 1] ?? lines[i - 1] ?? null;
    this.updateLines((ls) => ls.filter((l) => l.id !== id));
    this._selectedLineId.set(next?.id ?? null);
  }

  select(id: string): void {
    this._selectedLineId.set(id);
  }

  /** Mueve el resaltado arriba (-1) o abajo (+1). */
  moveSelection(delta: number): void {
    const lines = this.lines();
    if (!lines.length) return;
    const i = lines.findIndex((l) => l.id === this.selectedLineId());
    const next = Math.min(lines.length - 1, Math.max(0, i + delta));
    this._selectedLineId.set(lines[next].id);
  }

  /** Descarta la venta en curso y empieza una nueva. */
  clear(): void {
    this.state.update((s) => ({ ...s, current: newSale() }));
    this._selectedLineId.set(null);
  }

  /** F9: guarda la venta en curso para atender a otro cliente. */
  hold(): boolean {
    if (this.isEmpty()) return false;
    const held: Sale = { ...this.state().current, heldAt: new Date().toISOString() };
    this.state.update((s) => ({ current: newSale(), held: [...s.held, held] }));
    this._selectedLineId.set(null);
    return true;
  }

  /** Retoma una venta en espera (la más reciente si no se indica). Solo con la venta actual vacía. */
  resume(saleId?: string): boolean {
    const { held } = this.state();
    const sale = saleId ? held.find((s) => s.id === saleId) : held.at(-1);
    if (!sale || !this.isEmpty()) return false;
    const { heldAt: _, ...resumed } = sale;
    this.state.set({ current: resumed, held: held.filter((s) => s.id !== sale.id) });
    this._selectedLineId.set(null);
    return true;
  }

  // ---------- Pagos ----------

  addPayment(payment: Omit<Payment, 'id' | 'createdAt'>): Payment {
    const full: Payment = { ...payment, id: crypto.randomUUID(), createdAt: new Date().toISOString() };
    this.updateSale((s) => ({ ...s, payments: [...s.payments, full] }));
    return full;
  }

  updatePayment(id: string, changes: Partial<Payment>): void {
    this.updateSale((s) => ({
      ...s,
      payments: s.payments.map((p) => (p.id === id ? { ...p, ...changes } : p)),
    }));
  }

  removePayment(id: string): void {
    this.updateSale((s) => ({ ...s, payments: s.payments.filter((p) => p.id !== id) }));
  }

  /** Efectivo recibido: hay un solo pago en efectivo por venta; 0 lo quita. */
  setCashTendered(cents: number): void {
    const cash = this.payments().find((p) => p.method === 'cash');
    if (cents <= 0) {
      if (cash) this.removePayment(cash.id);
    } else if (cash) {
      this.updatePayment(cash.id, { amountCents: cents });
    } else {
      this.addPayment({ method: 'cash', amountCents: cents, status: 'approved' });
    }
  }

  setReceiptType(receiptType: ReceiptType): void {
    this.updateSale((s) => ({ ...s, receiptType }));
  }

  /** La venta se registró: guarda el resumen y arranca una venta nueva. */
  complete(): CompletedSale {
    const done: CompletedSale = {
      id: this.sale().id,
      totalCents: this.totalCents(),
      changeCents: this.paymentSummary().changeCents,
      at: new Date().toISOString(),
    };
    this.clear();
    this._lastCompleted.set(done);
    return done;
  }

  private updateSale(fn: (sale: Sale) => Sale): void {
    this.state.update((s) => ({ ...s, current: fn(s.current) }));
  }

  /**
   * Descarta una venta en espera. No se puede si tiene pagos aprobados:
   * esa plata ya está registrada y hay que retomar la venta para cobrarla.
   */
  discardHeld(saleId: string): boolean {
    const sale = this.state().held.find((s) => s.id === saleId);
    if (!sale || hasApprovedPayments(sale)) return false;
    this.state.update((s) => ({ ...s, held: s.held.filter((x) => x.id !== saleId) }));
    return true;
  }

  private updateLines(fn: (lines: CartLine[]) => CartLine[]): void {
    this.state.update((s) => ({ ...s, current: { ...s.current, lines: fn(s.current.lines) } }));
  }
}

/** true si la venta tiene algún pago aprobado (efectivo recibido, tarjeta, QR cobrado…). */
export function hasApprovedPayments(sale: Sale): boolean {
  return sale.payments.some((p) => p.status === 'approved');
}

function lineId(productId: string, variantId: string | null): string {
  return `${productId}:${variantId ?? ''}`;
}

function clampQty(qty: number): number {
  return Math.min(MAX_QTY, Math.max(1, Math.round(qty)));
}

function newSale(): Sale {
  return {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    lines: [],
    payments: [],
    receiptType: 'ticket',
  };
}

function restore(): CartState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const state = JSON.parse(raw) as CartState;
    // Ventas guardadas por versiones anteriores, sin pagos ni comprobante.
    const fix = (s: Sale): Sale => ({ ...newSale(), ...s, payments: s.payments ?? [], receiptType: s.receiptType ?? 'ticket' });
    return { current: fix(state.current), held: (state.held ?? []).map(fix) };
  } catch {
    return null;
  }
}

function persist(state: CartState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Sin almacenamiento: la venta vive solo en memoria.
  }
}
