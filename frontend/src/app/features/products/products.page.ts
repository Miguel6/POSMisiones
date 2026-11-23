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
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Select } from 'primeng/select';
import { catchError, debounceTime, distinctUntilChanged, of, switchMap, tap } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { HotkeyService } from '../../core/services/hotkey.service';
import { apiErrorMessage } from '../../shared/utils/api-error';
import { ProductFormComponent } from './components/product-form/product-form.component';
import { ProductTableComponent } from './components/product-table/product-table.component';
import {
  Category,
  Product,
  ProductInput,
  ProductPage,
  ProductQuery,
  ProductSort,
  StockFilter,
  Supplier,
} from './products.models';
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
  private readonly auth = inject(AuthService);
  private readonly hotkeys = inject(HotkeyService);

  protected readonly isOwner = this.auth.isOwner;

  // Filtros
  protected readonly search = signal('');
  protected readonly categoryId = signal<string | null>(null);
  protected readonly supplierId = signal<string | null>(null);
  protected readonly stock = signal<StockFilter>('all');
  protected readonly sort = signal<ProductSort>('bestsellers');
  private readonly refresh = signal(0);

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

  // Datos
  protected readonly categories = signal<Category[]>([]);
  protected readonly suppliers = signal<Supplier[]>([]);
  protected readonly page = signal<ProductPage>({ items: [], total: 0, activeCount: 0 });
  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);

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

  private readonly query = computed<ProductQuery & { refresh: number }>(() => ({
    search: this.search(),
    categoryId: this.categoryId(),
    supplierId: this.supplierId(),
    stock: this.stock(),
    sort: this.sort(),
    refresh: this.refresh(),
  }));

  constructor() {
    const destroyRef = inject(DestroyRef);

    this.loadLookups();

    toObservable(this.query)
      .pipe(
        debounceTime(200),
        distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
        tap(() => this.loading.set(true)),
        switchMap((q) =>
          this.api.list(q).pipe(
            tap(() => this.loadError.set(null)),
            catchError((err) => {
              this.loadError.set(apiErrorMessage(err));
              return of(null);
            }),
          ),
        ),
        takeUntilDestroyed(destroyRef),
      )
      .subscribe((page) => {
        if (page) this.page.set(page);
        this.loading.set(false);
      });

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
      this.refresh.update((n) => n + 1);
    } catch (err) {
      this.saveError.set(apiErrorMessage(err));
    } finally {
      this.saving.set(false);
    }
  }

  protected retry(): void {
    this.refresh.update((n) => n + 1);
    if (!this.categories().length) this.loadLookups();
  }

  private openEditor(editing: Editing): void {
    this.saveError.set(null);
    this.editing.set(editing);
  }

  private confirmDiscard(): boolean {
    return !this.form()?.isDirty() || confirm('Hay cambios sin guardar. ¿Descartarlos?');
  }

  private async loadLookups(): Promise<void> {
    try {
      const [categories, suppliers] = await Promise.all([
        this.api.categories(),
        this.api.suppliers(),
      ]);
      this.categories.set(categories);
      this.suppliers.set(suppliers);
    } catch (err) {
      this.loadError.set(apiErrorMessage(err));
    }
  }

  private noticeTimer?: ReturnType<typeof setTimeout>;
  private showNotice(text: string): void {
    clearTimeout(this.noticeTimer);
    this.notice.set(text);
    this.noticeTimer = setTimeout(() => this.notice.set(null), 3000);
  }
}
