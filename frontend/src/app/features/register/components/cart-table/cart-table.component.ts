import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  inject,
  input,
  output,
} from '@angular/core';
import { CartLine } from '../../../../core/sales/cart.models';
import { MoneyPipe } from '../../../../shared/pipes/money.pipe';

/** Ítems de la venta en curso. La línea resaltada es la que afectan F3, F8 y +/−. */
@Component({
  selector: 'app-cart-table',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MoneyPipe],
  templateUrl: './cart-table.component.html',
  styleUrl: './cart-table.component.scss',
})
export class CartTableComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly lines = input.required<CartLine[]>();
  readonly selectedId = input<string | null>(null);

  readonly lineSelect = output<string>();
  readonly qtyChange = output<{ id: string; qty: number }>();
  readonly lineRemove = output<string>();
  /** Terminó de editar la cantidad: la página devuelve el foco al lector. */
  readonly editDone = output<void>();

  constructor() {
    // Mantener visible la línea resaltada (al escanear o moverse con flechas).
    effect(() => {
      const id = this.selectedId();
      if (!id) return;
      queueMicrotask(() =>
        this.row(id)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }),
      );
    });
  }

  /** F3: enfoca la cantidad de la línea resaltada. */
  focusQty(id: string): void {
    const input = this.row(id)?.querySelector<HTMLInputElement>('input.qty');
    input?.focus();
    input?.select();
  }

  protected commitQty(id: string, input: HTMLInputElement): void {
    const qty = Number(input.value);
    if (Number.isFinite(qty) && qty >= 1) this.qtyChange.emit({ id, qty });
    else input.value = String(this.lines().find((l) => l.id === id)?.qty ?? 1);
  }

  protected finishQty(id: string, input: HTMLInputElement): void {
    this.commitQty(id, input);
    this.editDone.emit();
  }

  private row(id: string): HTMLElement | null {
    return this.host.nativeElement.querySelector(`[data-line="${CSS.escape(id)}"]`);
  }
}
