import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { InfoTipComponent } from '../../../../shared/components/info-tip/info-tip.component';
import { MoneyPipe } from '../../../../shared/pipes/money.pipe';
import { PreviewRow, ReviewFlag } from '../../bulk-price-preview';

const FLAG_TEXT: Record<ReviewFlag, string> = {
  same: 'El redondeo deja el precio igual',
  opposite: 'Por el redondeo, el precio va en sentido contrario',
  'below-cost': 'El precio queda por debajo del costo',
  'non-positive': 'Queda en $ 0 o menos: destildalo o cambiá el monto',
};

/** Cómo quedaría cada producto. Cada fila se puede excluir del aumento. */
@Component({
  selector: 'app-price-preview-table',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MoneyPipe, DecimalPipe, InfoTipComponent],
  templateUrl: './price-preview-table.component.html',
  styleUrl: './price-preview-table.component.scss',
})
export class PricePreviewTableComponent {
  readonly rows = input.required<PreviewRow[]>();
  /** Ids de los productos tildados (los que se van a cambiar). */
  readonly included = input.required<ReadonlySet<string>>();
  readonly disabled = input(false);
  readonly emptyText = input('Elegí a qué productos aplicar el aumento.');

  readonly toggle = output<string>();
  readonly toggleAll = output<boolean>();

  protected readonly flagText = FLAG_TEXT;
  protected readonly allIncluded = computed(
    () => this.rows().length > 0 && this.rows().every((r) => this.included().has(r.product.id)),
  );
  protected readonly someIncluded = computed(() => this.rows().some((r) => this.included().has(r.product.id)));
}
