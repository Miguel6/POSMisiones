import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { DecimalPipe } from '@angular/common';

import { AuthService } from '../../core/auth/auth.service';
import { Product } from '../../core/catalog/catalog.models';
import { CatalogService } from '../../core/catalog/catalog.service';
import { DialogService } from '../../shared/components/dialog/dialog.service';
import { KpiCardComponent } from '../../shared/components/kpi-card/kpi-card.component';
import { MoneyPipe } from '../../shared/pipes/money.pipe';
import { apiErrorMessage } from '../../shared/utils/api-error';
import { BulkPriceMode } from '../../shared/utils/pricing';
import {
  BulkChange,
  ChangeKind,
  PriceDirection,
  RoundingChoice,
  amountError,
  buildPreview,
  percentError,
  signedAmountCents,
  signedPercent,
  summarize,
} from './bulk-price-preview';
import { BulkPriceWizardComponent, TargetKind } from './components/bulk-price-wizard/bulk-price-wizard.component';
import { PricePreviewTableComponent } from './components/price-preview-table/price-preview-table.component';
import { PricingApiService } from './services/pricing-api.service';

/** Precios: cambio masivo (subir o bajar) por proveedor, categoría, marca o selección a mano. */
@Component({
  selector: 'app-pricing-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BulkPriceWizardComponent, PricePreviewTableComponent, KpiCardComponent, DecimalPipe],
  templateUrl: './pricing.page.html',
  styleUrl: './pricing.page.scss',
})
export class PricingPage {
  private readonly catalog = inject(CatalogService);
  private readonly api = inject(PricingApiService);
  private readonly auth = inject(AuthService);
  private readonly dialogs = inject(DialogService);
  private readonly decimal = new DecimalPipe('es-AR');

  /** El cajero ve la vista previa pero no aplica: no cambia precios (CLAUDE.md). */
  protected readonly isOwner = this.auth.isOwner;

  // Configuración (la edita el panel izquierdo)
  protected readonly target = signal<TargetKind>('supplier');
  protected readonly supplierId = signal<string | null>(null);
  protected readonly categoryId = signal<string | null>(null);
  protected readonly brand = signal<string | null>(null);
  /** "A mano": productos agregados a la lista desde el buscador, en el orden en que se agregaron. */
  protected readonly manualIds = signal<readonly string[]>([]);
  protected readonly mode = signal<BulkPriceMode>('cost');
  protected readonly pctText = signal('');
  protected readonly direction = signal<PriceDirection>('up');
  protected readonly kind = signal<ChangeKind>('percent');
  protected readonly rounding = signal<RoundingChoice>('category');
  /** Filas que el dueño destildó en la lista (arrancan todas tildadas). */
  protected readonly excluded = signal<ReadonlySet<string>>(new Set());

  protected readonly applying = signal(false);
  protected readonly notice = signal<{ text: string; tone: 'ok' | 'error' } | null>(null);

  /** Lo ingresado, con signo: porcentaje, o centavos si es monto fijo. */
  private readonly value = computed(() =>
    this.kind() === 'percent'
      ? signedPercent(this.pctText(), this.direction())
      : signedAmountCents(this.pctText(), this.direction()),
  );
  protected readonly pctError = computed(() =>
    this.kind() === 'percent'
      ? percentError(this.pctText(), this.direction())
      : amountError(this.pctText(), this.direction()),
  );
  private readonly validValue = computed(() => (this.pctError() || this.value() === null ? null : this.value()));

  /** El cambio para la vista previa y para aplicar. Sin valor válido, "sin cambio". */
  private readonly change = computed<BulkChange>(() => {
    const value = this.validValue() ?? 0;
    return this.kind() === 'percent'
      ? { mode: this.mode(), pct: value, rounding: this.rounding() }
      : { mode: this.mode(), pct: 0, amountCents: value, rounding: this.rounding() };
  });

  private readonly isManual = computed(() => this.target() === 'manual');

  /** Productos de la lista: los del proveedor, categoría o marca, o los agregados a mano. */
  private readonly candidates = computed<Product[]>(() => {
    const products = this.catalog.products();
    switch (this.target()) {
      case 'supplier':
        return this.supplierId() ? products.filter((p) => p.supplierId === this.supplierId()) : [];
      case 'category':
        return this.categoryId() ? products.filter((p) => p.categoryId === this.categoryId()) : [];
      case 'brand':
        return this.brand() ? products.filter((p) => p.brand === this.brand()) : [];
      case 'manual': {
        const byId = this.catalog.productById();
        return this.manualIds().map((id) => byId.get(id)).filter((p): p is Product => !!p);
      }
    }
  });

  /** Vista previa. Sin un valor válido muestra los productos sin cambio. */
  protected readonly rows = computed(() => buildPreview(this.candidates(), this.catalog.categories(), this.change()));

  /** Ids tildados en la lista. */
  protected readonly includedIds = computed<ReadonlySet<string>>(
    () => new Set(this.candidates().filter((p) => !this.excluded().has(p.id)).map((p) => p.id)),
  );
  protected readonly includedRows = computed(() => this.rows().filter((r) => this.includedIds().has(r.product.id)));
  protected readonly summary = computed(() => summarize(this.includedRows()));

  protected readonly emptyText = computed(() =>
    this.isManual()
      ? 'Buscá productos en el panel de la izquierda para agregarlos a la lista.'
      : 'Elegí a qué productos aplicar el aumento.',
  );

  protected readonly canApply = computed(
    () =>
      this.isOwner() &&
      this.validValue() !== null &&
      this.includedRows().length > 0 &&
      this.summary().nonPositive === 0 && // nada puede quedar en $ 0 o menos
      !this.applying(),
  );

  constructor() {
    this.catalog.ensureLoaded();
    // Otra selección, otra lista: se vuelven a incluir todas las filas.
    effect(() => {
      this.target();
      this.supplierId();
      this.categoryId();
      this.brand();
      untracked(() => this.excluded.set(new Set()));
    });
  }

  protected toggle(id: string): void {
    this.excluded.update((set) => {
      const next = new Set(set);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  protected toggleAll(include: boolean): void {
    this.excluded.set(include ? new Set() : new Set(this.rows().map((r) => r.product.id)));
  }

  /** "A mano": agregar un producto elegido en el buscador (entra tildado). */
  protected addManual(id: string): void {
    if (this.manualIds().includes(id)) return;
    this.manualIds.update((ids) => [...ids, id]);
  }

  protected clearManual(): void {
    this.manualIds.set([]);
    this.excluded.set(new Set());
  }

  protected reset(): void {
    this.pctText.set('');
    this.excluded.set(new Set());
    this.clearManual();
    this.notice.set(null);
  }

  protected async apply(): Promise<void> {
    const value = this.validValue();
    if (!this.canApply() || value === null) return;
    if (!(await this.confirm(value))) return;

    this.applying.set(true);
    this.notice.set(null);
    try {
      const result = await this.api.bulkUpdate({
        ...this.change(),
        productIds: this.includedRows().map((r) => r.product.id),
      });
      for (const p of result.products) this.catalog.upsert(p);
      this.notice.set({
        text: `Listo: ${result.updated} ${result.updated === 1 ? 'producto actualizado' : 'productos actualizados'}. Los precios nuevos ya rigen en la caja.`,
        tone: 'ok',
      });
      this.pctText.set('');
      this.excluded.set(new Set());
      this.clearManual();
    } catch (err) {
      this.notice.set({ text: `No se pudo aplicar: ${apiErrorMessage(err)}`, tone: 'error' });
    } finally {
      this.applying.set(false);
    }
  }

  /** "+8 %", "−10 %", "+$ 100", "−$ 1.500". */
  protected valueLabel(value: number): string {
    const sign = value > 0 ? '+' : '−';
    return this.kind() === 'percent'
      ? `${sign}${this.decimal.transform(Math.abs(value), '1.0-2')} %`
      : `${sign}${new MoneyPipe().transform(Math.abs(value), true)}`;
  }

  private confirm(value: number): Promise<boolean | undefined> {
    const s = this.summary();
    const pct = value; // para el signo (sube / baja)
    const pctText = this.valueLabel(value);
    const rounding = this.rounding();
    const verb = pct > 0 ? 'Sube' : 'Baja';
    const amount = new MoneyPipe().transform(Math.abs(value), true);
    const addOrSubtract = pct > 0 ? 'Suma' : 'Resta';
    const belowCost = this.includedRows().filter((r) => r.flag === 'below-cost').length;
    const dialog = this.dialogs
      .create<boolean>()
      .addTitle(`¿Aplicar ${pctText} a ${s.count} ${s.count === 1 ? 'producto' : 'productos'}?`)
      .addDescription(
        this.kind() === 'amount'
          ? this.mode() === 'cost'
            ? `${addOrSubtract} ${amount} al costo de cada producto y el precio se recalcula con su margen.`
            : `${addOrSubtract} ${amount} al precio final de cada producto: el costo queda igual y el margen ${pct > 0 ? 'aumenta' : 'se achica'}.`
          : this.mode() === 'cost'
            ? `${verb} el costo y el precio se recalcula con el margen de cada producto.`
            : `${verb} solo el precio final: el costo queda igual y el margen ${pct > 0 ? 'aumenta' : 'se achica'}.`,
      )
      .setTone(belowCost ? 'danger' : 'warning')
      .setIcon(this.kind() === 'percent' ? 'pi-percentage' : 'pi-dollar')
      .addDetail('Aplica a', this.targetLabel())
      .addDetail(
        'Redondeo',
        rounding === 'category' ? 'Por categoría (la de cada producto)' : rounding === 0 ? 'Sin redondeo' : `A $ ${rounding}`,
      )
      .addDetail(pct > 0 ? 'Aumento real promedio' : 'Baja real promedio', `${s.avgChangePct > 0 ? '+' : ''}${this.decimal.transform(s.avgChangePct, '1.0-1')} %`, {
        strong: true,
      });
    // Lo más grave primero: precios que quedan por debajo del costo (se vende a pérdida).
    if (belowCost) {
      dialog.addHighlight(
        'Debajo del costo',
        `${belowCost} ${belowCost === 1 ? 'producto' : 'productos'}`,
        'danger',
      );
    } else if (s.toReview) {
      dialog.addHighlight('Para revisar', `${s.toReview} ${s.toReview === 1 ? 'producto' : 'productos'}`, 'warning');
    }
    return dialog
      .addAction({ label: 'Volver', value: false, variant: 'secondary', hint: 'Esc', autofocus: true })
      .addAction({ label: 'Aplicar', value: true, variant: 'primary' })
      .setDismissible(true, false)
      .open();
  }

  private targetLabel(): string {
    switch (this.target()) {
      case 'supplier':
        return `Proveedor: ${this.catalog.suppliers().find((s) => s.id === this.supplierId())?.name ?? ''}`;
      case 'category':
        return `Categoría: ${this.catalog.categories().find((c) => c.id === this.categoryId())?.name ?? ''}`;
      case 'brand':
        return `Marca: ${this.brand() ?? ''}`;
      case 'manual':
        return 'Selección a mano';
    }
  }
}
