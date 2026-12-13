import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Select } from 'primeng/select';

import { AuthService } from '../../core/auth/auth.service';
import { CatalogService } from '../../core/catalog/catalog.service';
import { HotkeyService } from '../../core/services/hotkey.service';
import { apiErrorMessage } from '../../shared/utils/api-error';
import { ProductFormComponent } from './components/product-form/product-form.component';
import { ProductTableComponent } from './components/product-table/product-table.component';
import { Product, ProductInput, ProductSort, StockFilter } from './products.models';
import { ProductsApiService } from './services/products-api.service';

/** Qué muestra el panel derecho: nada, un producto existente o uno nuevo (product: null). */
type Editing = { product: Product | null } | null;

@Component({
  selector: 'app-products-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, Select, ProductTableComponent, ProductFormComponent],
  templateUrl: './products.page.html',
  styleUrl: './products.page.scss',
})
export class ProductsPage {
  private readonly api = inject(ProductsApiService);
  private readonly catalog = inject(CatalogService);
  private readonly auth = inject(AuthService);
  private readonly hotkeys = inject(HotkeyService);

  protected readonly isOwner = this.auth.isOwner;

  // Filtros
  protected readonly search = signal('');
  protected readonly categoryId = signal<string | null>(null);
  protected readonly supplierId = signal<string | null>(null);
  protected readonly stock = signal<StockFilter>('all');
  protected readonly sort = signal<ProductSort>('bestsellers');

  protected readonly stockOptions: { value: StockFilter; label: string }[] = [
    { value: 'all', label: 'Todos' },
    { value: 'ok', label: 'Con stock' },
    { value: 'low', label: 'Stock bajo' },
    { value: 'out', label: 'Sin stock' },
    { value: 'service', label: 'Servicios' },
  ];
  protected readonly sortOptions: { value: ProductSort; label: string }[] = [
    { value: 'bestsellers', label: 'Más vendidos' },
    { value: 'name', label: 'Nombre' },
    { value: 'price', label: 'Mayor precio' },
  ];

  // Datos (catálogo en memoria)
  protected readonly categories = this.catalog.categories;
  protected readonly suppliers = this.catalog.suppliers;
  protected readonly loading = this.catalog.loading;
  protected readonly loadError = this.catalog.error;
  protected readonly activeCount = computed(() => this.catalog.products().length);
  protected readonly brands = computed(() =>
    [...new Set(this.catalog.products().map((p) => p.brand).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es')),
  );

  /**
   * Resultado de búsqueda + filtros + orden, calculado en memoria en cada tecla.
   * Con texto en el buscador, "Más vendidos" se reemplaza por relevancia
   * (lo más parecido a lo tipeado primero); "Nombre" y "Mayor precio" se respetan.
   */
  protected readonly results = computed(() => {
    const text = this.search().trim();
    const categoryId = this.categoryId();
    const supplierId = this.supplierId();
    const stock = this.stock();
    const sort = this.sort();

    let list = text ? this.catalog.search(text) : [...this.catalog.products()];
    if (categoryId) list = list.filter((p) => p.categoryId === categoryId);
    if (supplierId) list = list.filter((p) => p.supplierId === supplierId);
    if (stock !== 'all') list = list.filter((p) => p.stockStatus === stock);

    if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name, 'es'));
    else if (sort === 'price') list.sort((a, b) => b.priceCents - a.priceCents);
    else if (!text) list.sort((a, b) => a.salesRank - b.salesRank);
    return list;
  });

  // Edición
  protected readonly editing = signal<Editing>(null);
  protected readonly saving = signal(false);
  protected readonly saveError = signal<string | null>(null);
  protected readonly notice = signal<string | null>(null);

  protected readonly selectedId = computed(() => this.editing()?.product?.id ?? null);
  protected readonly isFiltered = computed(
    () =>
      !!this.search().trim() ||
      !!this.categoryId() ||
      !!this.supplierId() ||
      this.stock() !== 'all',
  );

  private readonly form = viewChild(ProductFormComponent);
  private readonly searchInput = viewChild.required<ElementRef<HTMLInputElement>>('searchInput');

  constructor() {
    const destroyRef = inject(DestroyRef);

    this.catalog.ensureLoaded();

    this.hotkeys.register('F7', () => this.newProduct(), destroyRef);
    this.hotkeys.register('Ctrl+S', () => this.form()?.submit(), destroyRef);
    this.hotkeys.register('F2', () => this.searchInput().nativeElement.focus(), destroyRef);
  }

  protected newProduct(): void {
    if (!this.isOwner() || !this.confirmDiscard()) return;
    this.openEditor({ product: null });
  }

  protected selectProduct(product: Product): void {
    if (product.id === this.selectedId() || !this.confirmDiscard()) return;
    this.openEditor({ product });
  }

  protected closeEditor(): void {
    if (!this.confirmDiscard()) return;
    this.openEditor(null);
  }

  protected clearFilters(): void {
    this.search.set('');
    this.categoryId.set(null);
    this.supplierId.set(null);
    this.stock.set('all');
  }

  protected async save(input: ProductInput): Promise<void> {
    const current = this.editing();
    if (!current) return;
    this.saving.set(true);
    this.saveError.set(null);
    try {
      const saved = await this.api.save(current.product?.id ?? null, input);
      this.form()?.markSaved();
      this.editing.set({ product: saved });
      this.showNotice(current.product ? 'Cambios guardados.' : `"${saved.name}" creado.`);
      this.catalog.upsert(saved);
    } catch (err) {
      this.saveError.set(apiErrorMessage(err));
    } finally {
      this.saving.set(false);
    }
  }

  protected retry(): void {
    this.catalog.load();
  }

  private openEditor(editing: Editing): void {
    this.saveError.set(null);
    this.editing.set(editing);
  }

  private confirmDiscard(): boolean {
    return !this.form()?.isDirty() || confirm('Hay cambios sin guardar. ¿Descartarlos?');
  }

  private noticeTimer?: ReturnType<typeof setTimeout>;
  private showNotice(text: string): void {
    clearTimeout(this.noticeTimer);
    this.notice.set(text);
    this.noticeTimer = setTimeout(() => this.notice.set(null), 3000);
  }
}
