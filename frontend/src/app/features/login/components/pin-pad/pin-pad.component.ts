import { ChangeDetectionStrategy, Component, computed, input, model, output } from '@angular/core';

/**
 * Teclado numérico para PIN. El teclado físico lo maneja la página vía HotkeyService
 * llamando a `press()` / `backspace()`.
 */
@Component({
  selector: 'app-pin-pad',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="dots"
      [class.error]="error()"
      role="img"
      [attr.aria-label]="'PIN: ' + pin().length + ' de ' + length() + ' dígitos'"
    >
      @for (filled of dots(); track $index) {
        <span class="dot" [class.filled]="filled"></span>
      }
    </div>
    <div class="keys">
      @for (d of digits; track d) {
        <button type="button" class="key" (click)="press(d)">{{ d }}</button>
      }
      <button type="button" class="key muted" aria-label="Borrar" (click)="backspace()">
        <i class="pi pi-delete-left" aria-hidden="true"></i>
      </button>
      <button type="button" class="key" (click)="press('0')">0</button>
      <button
        type="button"
        class="key ok"
        aria-label="Confirmar PIN"
        [disabled]="!complete()"
        (click)="confirm.emit()"
      >
        OK
      </button>
    </div>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 14px;
    }
    .dots {
      display: flex;
      gap: 14px;
      padding: 6px 0;
    }
    .dot {
      width: 18px;
      height: 18px;
      border-radius: 50%;
      box-shadow: inset 0 0 0 2px var(--medium-gray-dark);
    }
    .dot.filled {
      background: var(--text);
      box-shadow: none;
    }
    .dots.error {
      animation: shake 0.35s;
    }
    .dots.error .dot {
      box-shadow: inset 0 0 0 2px var(--grapefruit-dark);
    }
    .keys {
      display: grid;
      grid-template-columns: repeat(3, 72px);
      gap: 8px;
    }
    .key {
      height: 60px;
      border: 0;
      border-radius: 12px;
      background: #fff;
      box-shadow: inset 0 0 0 1px var(--light-gray-dark);
      font: inherit;
      font-size: 22px;
      font-weight: 700;
      color: var(--text);
      cursor: pointer;
    }
    .key:active {
      background: var(--light-gray-dark);
    }
    .key:focus-visible {
      outline: 3px solid var(--blue-jeans-dark);
      outline-offset: 1px;
    }
    .key.muted {
      background: var(--light-gray);
    }
    .key.ok {
      background: #e3f2d3;
    }
    .key:disabled {
      opacity: 0.5;
      cursor: default;
    }
    @keyframes shake {
      0%, 100% { transform: translateX(0); }
      25% { transform: translateX(-8px); }
      75% { transform: translateX(8px); }
    }
    @media (prefers-reduced-motion: reduce) {
      .dots.error { animation: none; }
    }
  `,
})
export class PinPadComponent {
  readonly length = input(4);
  readonly error = input(false);
  readonly pin = model('');
  readonly confirm = output<void>();

  protected readonly digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
  protected readonly complete = computed(() => this.pin().length === this.length());
  protected readonly dots = computed(() =>
    Array.from({ length: this.length() }, (_, i) => i < this.pin().length),
  );

  press(digit: string): void {
    if (this.pin().length < this.length()) this.pin.update((p) => p + digit);
  }

  backspace(): void {
    this.pin.update((p) => p.slice(0, -1));
  }
}
