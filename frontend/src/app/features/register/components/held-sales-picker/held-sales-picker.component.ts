import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
} from '@angular/core';
import { Sale } from '../../../../core/sales/cart.models';
import { hasApprovedPayments } from '../../../../core/sales/cart.service';
import { DialogRef } from '../../../../shared/components/dialog/dialog.models';
import { MoneyPipe } from '../../../../shared/pipes/money.pipe';

export type HeldSaleChoice = { action: 'resume' | 'discard'; saleId: string };

interface HeldRow {
  sale: Sale;
  key: number;
  time: string;
  preview: string;
  units: number;
  totalCents: number;
  locked: boolean;
}

const MAX_PREVIEW = 2;

/**
 * Lista de ventas en espera, dentro de un modal. Devuelve la elección con `DialogRef.close()`.
 * Teclado: 1–9 retoma esa venta · ↑ ↓ mueven el foco · Enter retoma la enfocada.
 */
@Component({
  selector: 'app-held-sales-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MoneyPipe],
  templateUrl: './held-sales-picker.component.html',
  styleUrl: './held-sales-picker.component.scss',
  host: { '(keydown)': 'onKeydown($event)' },
})
export class HeldSalesPickerComponent {
  private readonly dialogRef = inject<DialogRef<HeldSaleChoice>>(DialogRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  /** De la más reciente a la más vieja. */
  readonly sales = input.required<Sale[]>();
  readonly timeZone = input('America/Argentina/Buenos_Aires');

  protected readonly rows = computed<HeldRow[]>(() =>
    this.sales().map((sale, i) => {
      const names = sale.lines.map((l) => l.name);
      const extra = names.length - MAX_PREVIEW;
      return {
        sale,
        key: i + 1,
        time: new Date(sale.heldAt ?? sale.createdAt).toLocaleTimeString('es-AR', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
          timeZone: this.timeZone(),
        }),
        preview: names.slice(0, MAX_PREVIEW).join(', ') + (extra > 0 ? ` y ${extra} más` : ''),
        units: sale.lines.reduce((s, l) => s + l.qty, 0),
        totalCents: sale.lines.reduce((s, l) => s + l.unitPriceCents * l.qty, 0),
        locked: hasApprovedPayments(sale),
      };
    }),
  );

  constructor() {
    // El foco arranca en la más reciente: F9 + Enter la retoma.
    afterNextRender(() => this.resumeButtons()[0]?.focus());
  }

  protected resume(saleId: string): void {
    this.dialogRef.close({ action: 'resume', saleId });
  }

  protected discard(saleId: string): void {
    this.dialogRef.close({ action: 'discard', saleId });
  }

  protected onKeydown(e: KeyboardEvent): void {
    if (/^[1-9]$/.test(e.key)) {
      const row = this.rows()[Number(e.key) - 1];
      if (row) {
        e.preventDefault();
        this.resume(row.sale.id);
      }
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const buttons = this.resumeButtons();
      const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
      const next = (i + (e.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length;
      buttons[next]?.focus();
    }
  }

  private resumeButtons(): HTMLButtonElement[] {
    return [...this.host.nativeElement.querySelectorAll<HTMLButtonElement>('button.resume')];
  }
}
