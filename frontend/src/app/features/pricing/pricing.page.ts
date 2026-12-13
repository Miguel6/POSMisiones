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
import { apiErrorMessage } from '../../shared/utils/api-error';
import { BulkPriceMode } from '../../shared/utils/pricing';
import { RoundingChoice, buildPreview, parsePercent, summarize } from './bulk-price-preview';
import { BulkPriceWizardComponent, TargetKind } from './components/bulk-price-wizard/bulk-price-wizard.component';
import { PricePreviewTableComponent } from './components/price-preview-table/price-preview-table.component';
import { PricingApiService } from './services/pricing-api.service';

const MIN_PCT = -90;
const MAX_PCT = 500;

/** Precios: aumento (o baja) masivo por proveedor, categoría, marca o selección a mano. */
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
  protected readonly rounding = signal<RoundingChoice>('category');
  /** Filas que el dueño destildó en la lista (arrancan todas tildadas). */
  protected readonly excluded = signal<ReadonlySet<string>>(new Set());

  protected readonly applying = signal(false);
  protected readonly notice = signal<{ text: string; tone: 'ok' | 'error' } | null>(null);

  protected readonly pct = computed(() => parsePercent(this.pctText()));
  protected readonly pctError = computed(() => {
    const text = this.pctText().trim();
    const pct = this.pct();
    if (!text) return null;
    if (pct === null) return 'Ingresá un número, por ejemplo 8 o 8,5.';
    if (pct === 0) return 'El porcentaje no puede ser 0.';
    if (pct < MIN_PCT || pct > MAX_PCT) return `Tiene que estar entre ${MIN_PCT} % y ${MAX_PCT} %.`;
    return null;
  });
  private readonly validPct = computed(() => (this.pctError() || this.pct() === null ? null : this.pct()));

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

  /** Vista previa. Sin porcentaje válido muestra los productos con 0 %. */
  protected readonly rows = computed(() =>
    buildPreview(this.candidates(), this.catalog.categories(), {
      mode: this.mode(),
      pct: this.validPct() ?? 0,
      rounding: this.rounding(),
    }),
  );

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
    () => this.isOwner() && this.validPct() !== null && this.includedRows().length > 0 && !this.applying(),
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
    const pct = this.validPct();
    if (!this.canApply() || pct === null) return;
    if (!(await this.confirm(pct))) return;

    this.applying.set(true);
    this.notice.set(null);
    try {
      const result = await this.api.bulkUpdate({
        mode: this.mode(),
        pct,
        rounding: this.rounding(),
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

  private confirm(pct: number): Promise<boolean | undefined> {
    const s = this.summary();
    const pctText = `${pct > 0 ? '+' : ''}${this.decimal.transform(pct, '1.0-2')} %`;
    const rounding = this.rounding();
    const dialog = this.dialogs
      .create<boolean>()
      .addTitle(`¿Aplicar ${pctText} a ${s.count} ${s.count === 1 ? 'producto' : 'productos'}?`)
      .addDescription(
        this.mode() === 'cost'
          ? 'Sube el costo y el precio se recalcula con el margen de cada producto.'
          : 'Sube solo el precio final: el costo queda igual y el margen cambia.',
      )
      .setTone('warning')
      .setIcon('pi-percentage')
      .addDetail('Aplica a', this.targetLabel())
      .addDetail(
        'Redondeo',
        rounding === 'category' ? 'Por categoría (la de cada producto)' : rounding === 0 ? 'Sin redondeo' : `A $ ${rounding}`,
      )
      .addDetail('Aumento real promedio', `${s.avgChangePct > 0 ? '+' : ''}${this.decimal.transform(s.avgChangePct, '1.0-1')} %`, {
        strong: true,
      });
    if (s.toReview) {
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
