import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Payment } from '../../../../core/sales/cart.models';
import { MoneyPipe } from '../../../../shared/pipes/money.pipe';
import { formatCentsForInput, parseMoneyToCents } from '../../../../shared/utils/money';
import { methodInfo } from '../../../../core/sales/payment-methods';

/** Un pago que no es efectivo: débito, crédito, transferencia o QR (con sus estados). */
@Component({
  selector: 'app-payment-line',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MoneyPipe],
  templateUrl: './payment-line.component.html',
  styleUrl: './payment-line.component.scss',
})
export class PaymentLineComponent {
  readonly payment = input.required<Payment>();
  /** Máximo editable (sin vuelto en medios electrónicos). */
  readonly maxCents = input.required<number>();
  /** Segundos para que venza el QR pendiente. */
  readonly secondsLeft = input<number | null>(null);
  readonly devTools = input(false);

  readonly amountChange = output<number>();
  readonly referenceChange = output<string>();
  readonly remove = output<void>();
  readonly retryQr = output<void>();
  readonly useOtherMethod = output<void>();
  readonly simulate = output<'approved' | 'rejected'>();

  protected readonly info = computed(() => methodInfo(this.payment().method));
  protected readonly editable = computed(
    () => this.payment().method !== 'qr' && this.payment().status === 'approved',
  );
  protected readonly countdown = computed(() => {
    const s = this.secondsLeft();
    if (s === null) return '';
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  });

  protected format(cents: number): string {
    return formatCentsForInput(cents);
  }

  protected commitAmount(el: HTMLInputElement): void {
    const cents = parseMoneyToCents(el.value);
    if (cents === null || cents <= 0) {
      el.value = formatCentsForInput(this.payment().amountCents);
      return;
    }
    const clamped = Math.min(cents, this.maxCents());
    el.value = formatCentsForInput(clamped);
    if (clamped !== this.payment().amountCents) this.amountChange.emit(clamped);
  }
}
