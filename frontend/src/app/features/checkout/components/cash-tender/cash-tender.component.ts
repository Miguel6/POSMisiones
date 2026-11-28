import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  input,
  output,
  viewChild,
} from '@angular/core';
import { MoneyPipe } from '../../../../shared/pipes/money.pipe';
import { formatCentsForInput, parseMoneyToCents } from '../../../../shared/utils/money';

/** Fila de efectivo: "Recibido" + billetes sugeridos. */
@Component({
  selector: 'app-cash-tender',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MoneyPipe],
  template: `
    <div class="row">
      <span class="icon" aria-hidden="true"><i class="pi pi-money-bill"></i></span>
      <div class="text">
        <div class="title">Efectivo</div>
        <div class="sub">
          @if (tenderedCents() > 0) {
            Aplica a la venta {{ appliedCents() | money }}
          } @else if (dueCents() > 0) {
            Falta {{ dueCents() | money }}
          } @else {
            No hace falta efectivo
          }
        </div>
      </div>
      <label class="tender">
        <span>Recibido</span>
        <span class="currency" aria-hidden="true">$</span>
        <input
          #input
          type="text"
          inputmode="decimal"
          autocomplete="off"
          placeholder="0"
          aria-label="Efectivo recibido"
          [class.invalid]="invalid"
          (input)="onInput(input.value)"
          (blur)="onBlur()"
          (keydown.escape)="input.blur()"
        />
      </label>
    </div>
    @if (dueCents() > 0) {
      <div class="bills" aria-label="Montos rápidos">
        <button type="button" (click)="choose(dueCents())">Justo {{ dueCents() | money: true }}</button>
        @for (s of suggestions(); track s) {
          <button type="button" [class.on]="s === tenderedCents()" (click)="choose(s)">{{ s | money: true }}</button>
        }
      </div>
    }
  `,
  styles: `
    .row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 14px;
      padding: 14px 20px;
    }
    .icon {
      width: 40px;
      height: 40px;
      border-radius: 10px;
      background: #e3f2d3;
      color: var(--text-green);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 18px;
    }
    .text {
      flex: 1;
      min-width: 160px;
    }
    .title {
      font-size: 16px;
      font-weight: 700;
    }
    .sub {
      font-size: 13px;
      color: var(--dark-gray);
      font-variant-numeric: tabular-nums;
    }
    .tender {
      display: flex;
      align-items: center;
      gap: 6px;
      height: 48px;
      padding: 0 12px;
      border-radius: 10px;
      border: 3px solid var(--blue-jeans-dark);
      background: #fff;
      font-size: 13px;
      font-weight: 600;
      color: var(--dark-gray);
    }
    .currency {
      font-size: 20px;
      font-weight: 800;
      color: var(--text);
    }
    input {
      width: 150px;
      border: 0;
      outline: none;
      background: transparent;
      font: inherit;
      font-size: 22px;
      font-weight: 800;
      text-align: right;
      color: var(--text);
      font-variant-numeric: tabular-nums;
    }
    input.invalid {
      color: var(--text-red);
    }
    .bills {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      padding: 0 20px 16px 74px;
    }
    .bills button {
      padding: 8px 14px;
      border: 0;
      border-radius: 8px;
      background: #fff;
      box-shadow: inset 0 0 0 1px var(--medium-gray);
      color: var(--text);
      font: inherit;
      font-size: 14px;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      cursor: pointer;
    }
    .bills button.on {
      background: #fff1cc;
    }
    .bills button:focus-visible {
      outline: 3px solid var(--blue-jeans-dark);
      outline-offset: 1px;
    }
  `,
})
export class CashTenderComponent {
  readonly tenderedCents = input.required<number>();
  readonly appliedCents = input.required<number>();
  /** Lo que falta cubrir con efectivo (sin contar el efectivo ya ingresado). */
  readonly dueCents = input.required<number>();
  readonly suggestions = input<number[]>([]);
  readonly tenderedChange = output<number>();

  private readonly input = viewChild.required<ElementRef<HTMLInputElement>>('input');
  protected invalid = false;

  constructor() {
    // Si el monto cambia desde afuera (botón de billete, retomar venta), reflejarlo.
    effect(() => {
      const cents = this.tenderedCents();
      const el = this.input().nativeElement;
      if (document.activeElement !== el || parseMoneyToCents(el.value) !== cents) {
        el.value = cents > 0 ? formatCentsForInput(cents) : '';
      }
    });
  }

  focus(): void {
    const el = this.input().nativeElement;
    el.focus();
    el.select();
  }

  protected onInput(text: string): void {
    const cents = text.trim() ? parseMoneyToCents(text) : 0;
    this.invalid = cents === null;
    if (cents !== null) this.tenderedChange.emit(cents);
  }

  protected onBlur(): void {
    const cents = this.tenderedCents();
    this.input().nativeElement.value = cents > 0 ? formatCentsForInput(cents) : '';
    this.invalid = false;
  }

  protected choose(cents: number): void {
    this.tenderedChange.emit(cents);
    this.focus();
  }
}
