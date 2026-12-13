import { ChangeDetectionStrategy, Component, computed, inject, input, model, output, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Select } from 'primeng/select';

import { Product } from '../../../../core/catalog/catalog.models';
import { CatalogService } from '../../../../core/catalog/catalog.service';
import {
  SegmentOption,
  SegmentedControlComponent,
} from '../../../../shared/components/segmented-control/segmented-control.component';
import { InfoTipComponent } from '../../../../shared/components/info-tip/info-tip.component';
import { MoneyPipe } from '../../../../shared/pipes/money.pipe';
import { BulkPriceMode } from '../../../../shared/utils/pricing';
import { ChangeKind, PriceDirection, RoundingChoice } from '../../bulk-price-preview';

export type TargetKind = 'supplier' | 'category' | 'brand' | 'manual';

const MAX_SUGGESTIONS = 8;

interface Option {
  value: string;
  label: string;
}

/** Panel izquierdo de Precios: a qué productos, qué cambia, cuánto y cómo se redondea. */
@Component({
  selector: 'app-bulk-price-wizard',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, Select, SegmentedControlComponent, MoneyPipe, InfoTipComponent, DecimalPipe],
  templateUrl: './bulk-price-wizard.component.html',
  styleUrl: './bulk-price-wizard.component.scss',
})
export class BulkPriceWizardComponent {
  private readonly catalog = inject(CatalogService);

  readonly target = model<TargetKind>('supplier');
  readonly supplierId = model<string | null>(null);
  readonly categoryId = model<string | null>(null);
  readonly brand = model<string | null>(null);
  /**
   * "A mano": el buscador sugiere productos y el elegido se agrega a la lista de la derecha.
   * `listedIds` son los que ya están en la lista: no se vuelven a sugerir.
   */
  readonly listedIds = input<readonly string[]>([]);
  readonly add = output<string>();
  readonly mode = model<BulkPriceMode>('cost');
  /** Subir o bajar: el porcentaje se escribe sin signo. */
  readonly direction = model<PriceDirection>('up');
  /** Por porcentaje o por monto fijo en pesos. */
  readonly kind = model<ChangeKind>('percent');
  readonly pctText = model('');
  readonly rounding = model<RoundingChoice>('category');
  readonly pctError = input<string | null>(null);
  readonly disabled = input(false);

  protected readonly targetOptions: SegmentOption<TargetKind>[] = [
    { value: 'supplier', label: 'Proveedor' },
    { value: 'category', label: 'Categoría' },
    { value: 'brand', label: 'Marca' },
    { value: 'manual', label: 'A mano' },
  ];
  protected readonly roundingOptions: { value: RoundingChoice; label: string }[] = [
    { value: 'category', label: 'Por categoría' },
    { value: 10, label: 'A $ 10' },
    { value: 50, label: 'A $ 50' },
    { value: 100, label: 'A $ 100' },
    { value: 0, label: 'Sin redondeo' },
  ];
  /** Botones rápidos: porcentajes o montos en pesos, según el tipo. */
  protected readonly quickValues = computed(() =>
    this.kind() === 'percent' ? [5, 8, 10, 15, 20] : [50, 100, 200, 500, 1000],
  );

  /** Para la ayuda: el redondeo de cada categoría ("Bebidas $ 50"), de menor a mayor. */
  protected readonly categoryRoundings = computed(() =>
    [...this.catalog.categories()]
      .sort((a, b) => a.roundTo - b.roundTo || a.name.localeCompare(b.name, 'es'))
      .map((c) => ({ name: c.name, roundTo: c.roundTo })),
  );

  private readonly products = this.catalog.products;

  /** "Distribuidora Norte (5 productos)": solo los que tienen productos. */
  protected readonly supplierOptions = computed(() =>
    this.withCounts(this.catalog.suppliers().map((s) => ({ value: s.id, label: s.name })), (p) => p.supplierId),
  );
  protected readonly categoryOptions = computed(() =>
    this.withCounts(this.catalog.categories().map((c) => ({ value: c.id, label: c.name })), (p) => p.categoryId),
  );
  protected readonly brandOptions = computed(() => {
    const brands = [...new Set(this.products().map((p) => p.brand).filter(Boolean))];
    return this.withCounts(
      brands.sort((a, b) => a.localeCompare(b, 'es')).map((b) => ({ value: b, label: b })),
      (p) => p.brand,
    );
  });

  // ---------- "A mano": buscador con sugerencias ----------

  protected readonly search = signal('');
  protected readonly highlight = signal(0);
  /** El desplegable se ve solo con el buscador enfocado: al salir (focusout) se cierra. */
  protected readonly open = signal(false);

  /** Productos que coinciden y todavía no están en la lista de la derecha. */
  protected readonly suggestions = computed(() => {
    const text = this.search().trim();
    if (text.length < 2) return [];
    const listed = new Set(this.listedIds());
    return this.catalog.search(text).filter((p) => !listed.has(p.id)).slice(0, MAX_SUGGESTIONS);
  });

  protected addProduct(product: Product): void {
    this.add.emit(product.id);
    this.search.set('');
    this.highlight.set(0);
  }

  protected onSearchKeydown(e: KeyboardEvent): void {
    const list = this.suggestions();
    if (!list.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const delta = e.key === 'ArrowDown' ? 1 : -1;
      this.highlight.update((i) => (i + delta + list.length) % list.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      this.addProduct(list[this.highlight()] ?? list[0]);
    }
  }

  /** "Sube" / "Baja", para los textos que dependen de la dirección. */
  protected readonly verb = computed(() => (this.direction() === 'up' ? 'Sube' : 'Baja'));
  protected readonly sign = computed(() => (this.direction() === 'up' ? '+' : '−'));

  /** Cambiar entre % y $ borra el valor: "10" no significa lo mismo en los dos. */
  protected setKind(kind: ChangeKind): void {
    if (kind === this.kind()) return;
    this.kind.set(kind);
    this.pctText.set('');
  }

  protected setQuickPct(pct: number): void {
    this.pctText.set(String(pct));
  }

  private withCounts(options: Option[], keyOf: (p: Product) => string | null): Option[] {
    const counts = new Map<string, number>();
    for (const p of this.products()) {
      const key = keyOf(p);
      if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return options
      .filter((o) => counts.has(o.value))
      .map((o) => {
        const n = counts.get(o.value)!;
        return { value: o.value, label: `${o.label} (${n} ${n === 1 ? 'producto' : 'productos'})` };
      });
  }
}
