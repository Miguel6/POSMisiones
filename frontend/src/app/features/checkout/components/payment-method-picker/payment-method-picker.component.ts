import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { PaymentMethod } from '../../../../core/sales/cart.models';
import { PaymentMethodInfo } from '../../../../core/sales/payment-methods';

export type MethodState = 'idle' | 'in-use' | 'pending' | 'rejected';

/** Los seis medios de pago como botones grandes con su atajo (F1..F6). */
@Component({
  selector: 'app-payment-method-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (m of methods(); track m.method) {
      @let st = states()[m.method] ?? 'idle';
      <button
        type="button"
        class="method"
        [class]="'method ' + st"
        [style.--tint]="'var(--' + m.color + ')'"
        [disabled]="!!m.unavailable"
        [title]="m.unavailable ?? ''"
        [attr.aria-keyshortcuts]="m.key"
        (click)="pick.emit(m.method)"
      >
        <span class="name"><i class="pi" [class]="'pi ' + m.icon" aria-hidden="true"></i> {{ m.label }}</span>
        <span class="foot">
          <span class="sub">{{ subtitle(m, st) }}</span>
          <kbd>{{ m.key }}</kbd>
        </span>
      </button>
    }
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: repeat(6, minmax(0, 1fr));
      gap: 8px;
    }
    @media (max-width: 900px) {
      :host { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    }
    .method {
      min-height: 84px;
      padding: 10px;
      border: 0;
      border-radius: 12px;
      background: color-mix(in srgb, var(--tint) 25%, white);
      color: var(--text);
      font: inherit;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      justify-content: space-between;
      text-align: left;
      cursor: pointer;
    }
    .method:hover:not(:disabled) {
      background: color-mix(in srgb, var(--tint) 40%, white);
    }
    .method.in-use,
    .method.pending {
      box-shadow: 0 0 0 3px var(--text);
    }
    .method.rejected {
      box-shadow: 0 0 0 3px var(--grapefruit-dark);
    }
    .method:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
    .method:focus-visible {
      outline: 3px solid var(--blue-jeans-dark);
      outline-offset: 2px;
    }
    .name {
      font-size: 14px;
      font-weight: 700;
      line-height: 1.2;
    }
    .name .pi {
      font-size: 13px;
      margin-right: 2px;
    }
    .foot {
      display: flex;
      justify-content: space-between;
      align-items: center;
      width: 100%;
      gap: 4px;
    }
    .sub {
      font-size: 12px;
      color: var(--dark-gray-dark);
    }
    .rejected .sub {
      color: var(--text-red);
      font-weight: 700;
    }
    kbd {
      padding: 2px 6px;
      border-radius: 5px;
      background: rgb(255 255 255 / 75%);
      color: var(--dark-gray-dark);
      font-family: inherit;
      font-size: 11px;
      font-weight: 800;
    }
  `,
})
export class PaymentMethodPickerComponent {
  readonly methods = input.required<PaymentMethodInfo[]>();
  readonly states = input<Partial<Record<PaymentMethod, MethodState>>>({});
  readonly pick = output<PaymentMethod>();

  protected subtitle(m: PaymentMethodInfo, st: MethodState): string {
    if (m.unavailable) return 'próximamente';
    return { idle: m.hint, 'in-use': 'en uso', pending: 'esperando…', rejected: 'rechazado' }[st];
  }
}
