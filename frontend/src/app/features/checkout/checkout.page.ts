import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  afterNextRender,
  ElementRef,
  computed,
  effect,
  inject,
  isDevMode,
  signal,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { CatalogService } from '../../core/catalog/catalog.service';
import { PaymentMethod } from '../../core/sales/cart.models';
import { CartService } from '../../core/sales/cart.service';
import { maxNonCashCents, planElectronicPayment, suggestCashCents } from '../../core/sales/payment-math';
import { SalesApiService } from '../../core/sales/sales-api.service';
import { HotkeyService } from '../../core/services/hotkey.service';
import { MoneyPipe } from '../../shared/pipes/money.pipe';

const formatMoney = (cents: number) => new MoneyPipe().transform(cents);
import { DialogService } from '../../shared/components/dialog/dialog.service';
import { apiErrorMessage } from '../../shared/utils/api-error';
import { CashTenderComponent } from './components/cash-tender/cash-tender.component';
import { PaymentLineComponent } from './components/payment-line/payment-line.component';
import {
  MethodState,
  PaymentMethodPickerComponent,
} from './components/payment-method-picker/payment-method-picker.component';
import { ReceiptTypeSelectorComponent } from './components/receipt-type-selector/receipt-type-selector.component';
import { PAYMENT_METHODS, methodInfo } from '../../core/sales/payment-methods';

/** Cada cuánto se consulta el estado de un QR pendiente. */
const QR_POLL_MS = 1500;

@Component({
  selector: 'app-checkout-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MoneyPipe,
    PaymentMethodPickerComponent,
    PaymentLineComponent,
    CashTenderComponent,
    ReceiptTypeSelectorComponent,
  ],
  templateUrl: './checkout.page.html',
  styleUrl: './checkout.page.scss',
})
export class CheckoutPage {
  protected readonly cart = inject(CartService);
  private readonly api = inject(SalesApiService);
  private readonly auth = inject(AuthService);
  private readonly catalog = inject(CatalogService);
  private readonly router = inject(Router);
  private readonly hotkeys = inject(HotkeyService);
  private readonly dialogs = inject(DialogService);

  protected readonly methods = PAYMENT_METHODS;
  protected readonly devTools = isDevMode();
  protected readonly summary = this.cart.paymentSummary;
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  private readonly now = signal(Date.now());

  /** Pagos que no son efectivo, en el orden en que se agregaron. */
  protected readonly otherPayments = computed(() =>
    this.cart.payments().filter((p) => p.method !== 'cash'),
  );

  protected readonly cashTenderedCents = computed(
    () => this.cart.payments().find((p) => p.method === 'cash')?.amountCents ?? 0,
  );

  /** Lo que tiene que cubrir el efectivo: total menos pagos electrónicos aprobados o pendientes. */
  protected readonly cashDueCents = computed(() => {
    const s = this.summary();
    return Math.max(0, this.cart.totalCents() - s.nonCashCents - s.pendingCents);
  });

  protected readonly cashSuggestions = computed(() => suggestCashCents(this.cashDueCents()));

  protected readonly methodStates = computed(() => {
    const states: Partial<Record<PaymentMethod, MethodState>> = {};
    for (const p of this.cart.payments()) {
      const st: MethodState =
        p.status === 'approved' ? 'in-use' : p.status === 'pending' ? 'pending' : 'rejected';
      // "en uso" o "esperando" tienen prioridad sobre un rechazo anterior del mismo medio.
      if (states[p.method] !== 'in-use' && states[p.method] !== 'pending') states[p.method] = st;
    }
    return states;
  });

  protected readonly hasPendingQr = computed(() =>
    this.cart.payments().some((p) => p.method === 'qr' && p.status === 'pending'),
  );

  protected readonly flash = signal<string | null>(null);
  private readonly cashTender = viewChild(CashTenderComponent);
  private readonly confirmBtn = viewChild<ElementRef<HTMLButtonElement>>('confirmBtn');
  private readonly qrExpiry = new Map<string, number>();
  private flashTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    const destroyRef = inject(DestroyRef);

    if (this.cart.isEmpty()) {
      this.router.navigateByUrl('/register');
      return;
    }

    afterNextRender(() => this.cashTender()?.focus());

    const on = (combo: string, fn: () => void) => this.hotkeys.register(combo, fn, destroyRef);
    on('F1', () => this.pick('cash'));
    on('F2', () => this.pick('debit'));
    on('F3', () => this.pick('credit'));
    on('F4', () => this.pick('qr'));
    on('F5', () => this.pick('transfer'));
    on('F6', () => this.pick('account'));
    on('Escape', () => this.back());
    on('Enter', () => this.onEnter());

    // Consultar los QR pendientes hasta que se aprueben o se rechacen.
    const poll = setInterval(() => {
      this.now.set(Date.now());
      if (this.hasPendingQr()) this.pollQr();
    }, QR_POLL_MS);
    destroyRef.onDestroy(() => clearInterval(poll));

    // Si la venta queda vacía (por ejemplo, se canceló en otra pestaña), volver.
    effect(() => {
      if (this.cart.isEmpty() && !this.submitting()) this.router.navigateByUrl('/register');
    });
  }

  // ---------- Medios de pago ----------

  protected pick(method: PaymentMethod): void {
    const info = methodInfo(method);
    if (info.unavailable) {
      this.showFlash(info.unavailable);
      return;
    }
    if (method === 'cash') {
      this.cashTender()?.focus();
      return;
    }
    if (method === 'qr') {
      const rejected = this.cart.payments().find((p) => p.method === 'qr' && p.status === 'rejected');
      this.startQr(rejected?.id);
      return;
    }
    this.addElectronic(method);
  }

  /** Débito, crédito o transferencia por lo que falta (sin vuelto). */
  private addElectronic(method: PaymentMethod): void {
    const amount = this.prepareElectronic(method);
    if (amount <= 0) return;
    this.cart.addPayment({ method, amountCents: amount, status: 'approved' });
    this.focusConfirmOrCash();
  }

  /**
   * Monto para un pago electrónico nuevo (ver `planElectronicPayment`).
   * Si el efectivo ya cubría todo, el cliente cambió de idea: se quita el efectivo y se avisa.
   */
  private prepareElectronic(method: PaymentMethod): number {
    const plan = planElectronicPayment(this.cart.totalCents(), this.cart.payments());
    if (plan.amountCents <= 0) {
      this.showFlash('Ya está todo cubierto.');
      return 0;
    }
    if (plan.replacesCash) {
      const cash = this.cashTenderedCents();
      this.cart.setCashTendered(0);
      this.showFlash(
        `Se quitó el efectivo (${formatMoney(cash)}): ahora va con ${methodInfo(method).label}.`,
      );
    }
    return plan.amountCents;
  }

  protected maxFor(paymentId: string): number {
    return maxNonCashCents(this.cart.totalCents(), this.cart.payments(), paymentId);
  }

  // ---------- QR Mercado Pago ----------

  protected async startQr(replaceId?: string): Promise<void> {
    if (replaceId) this.cart.removePayment(replaceId);
    const amount = this.prepareElectronic('qr');
    if (amount <= 0) return;
    try {
      const qr = await this.api.createQr(this.cart.sale().id, amount);
      const payment = this.cart.addPayment({
        method: 'qr',
        amountCents: qr.amountCents,
        status: 'pending',
        externalId: qr.id,
      });
      this.qrExpiry.set(payment.id, new Date(qr.expiresAt).getTime());
    } catch (err) {
      this.showFlash(`No se pudo generar el QR: ${apiErrorMessage(err)}`);
    }
  }

  private async pollQr(): Promise<void> {
    for (const p of this.cart.payments().filter((x) => x.method === 'qr' && x.status === 'pending')) {
      try {
        const qr = await this.api.getQr(p.externalId!);
        this.qrExpiry.set(p.id, new Date(qr.expiresAt).getTime());
        if (qr.status === 'approved') {
          this.cart.updatePayment(p.id, { status: 'approved', reference: qr.operationId ?? undefined });
          this.focusConfirmOrCash();
        } else if (qr.status === 'rejected') {
          this.cart.updatePayment(p.id, { status: 'rejected', message: qr.message ?? undefined });
        }
      } catch {
        // Sin conexión: se vuelve a intentar en el próximo ciclo.
      }
    }
  }

  protected secondsLeft(paymentId: string): number | null {
    const expiry = this.qrExpiry.get(paymentId);
    return expiry ? Math.max(0, Math.round((expiry - this.now()) / 1000)) : null;
  }

  protected async simulateQr(paymentId: string, status: 'approved' | 'rejected'): Promise<void> {
    const p = this.cart.payments().find((x) => x.id === paymentId);
    if (p?.externalId) {
      await this.api.simulateQr(p.externalId, status);
      await this.pollQr();
    }
  }

  // ---------- Confirmar ----------

  private onEnter(): void {
    // Enter sobre un botón hace lo de ese botón (el HotkeyService cancela el comportamiento nativo).
    const el = document.activeElement;
    if (el instanceof HTMLButtonElement) {
      el.click();
      return;
    }
    if (el instanceof HTMLInputElement && el.type === 'radio') {
      el.click();
      return;
    }
    this.confirm();
  }

  protected async confirm(): Promise<void> {
    const session = this.auth.session();
    if (!this.summary().complete || this.submitting() || !session) return;
    if (!(await this.askConfirmation())) {
      this.focusConfirmOrCash();
      return;
    }

    this.submitting.set(true);
    this.error.set(null);
    try {
      await this.api.submit({
        sale: this.cart.sale(),
        totalCents: this.cart.totalCents(),
        summary: this.summary(),
        session,
      });
      this.cart.complete();
      this.catalog.load(); // refresca el stock en segundo plano
      await this.router.navigateByUrl('/register');
    } catch (err) {
      // TODO(offline): guardar en Dexie como "pendiente" y sincronizar después.
      this.error.set(`No se pudo registrar la venta: ${apiErrorMessage(err)}`);
    } finally {
      this.submitting.set(false);
    }
  }

  /** Resumen del cobro antes de registrar: medios de pago, total y vuelto en grande. */
  private askConfirmation(): Promise<boolean | undefined> {
    const s = this.summary();
    const receipt = { ticket: 'Ticket', 'invoice-b': 'Factura B', 'invoice-a': 'Factura A', none: 'Sin comprobante' }[
      this.cart.receiptType()
    ];
    const dialog = this.dialogs
      .create<boolean>()
      .addTitle('¿Confirmar la venta?')
      .addDescription(
        `${this.cart.unitCount()} ${this.cart.unitCount() === 1 ? 'unidad' : 'unidades'} · ${receipt}`,
      )
      .setTone('success')
      .setIcon('pi-receipt');

    for (const p of this.cart.payments().filter((x) => x.method !== 'cash' && x.status === 'approved')) {
      dialog.addDetail(methodInfo(p.method).label, formatMoney(p.amountCents));
    }
    if (s.cashTenderedCents > 0) {
      dialog.addDetail('Efectivo recibido', formatMoney(s.cashTenderedCents));
    }
    dialog.addDetail('Total', formatMoney(this.cart.totalCents()), { strong: true });
    if (s.changeCents > 0) dialog.addHighlight('Vuelto', formatMoney(s.changeCents), 'warning');

    return dialog
      .addCancel('Volver')
      .setDismissible(true, false)
      .addAction({ label: 'Confirmar venta', value: true, variant: 'primary', hint: 'Enter', autofocus: true })
      .open();
  }

  protected back(): void {
    this.router.navigateByUrl('/register');
  }

  /** Si ya está todo cobrado, el foco va a Confirmar; si no, al efectivo. */
  private focusConfirmOrCash(): void {
    // Esperar a que se dibuje el botón Confirmar (aparece cuando se completa el cobro).
    setTimeout(() => {
      if (this.summary().complete) this.confirmBtn()?.nativeElement.focus();
      else this.cashTender()?.focus();
    });
  }

  private showFlash(text: string): void {
    clearTimeout(this.flashTimer);
    this.flash.set(text);
    this.flashTimer = setTimeout(() => this.flash.set(null), 4000);
  }
}
