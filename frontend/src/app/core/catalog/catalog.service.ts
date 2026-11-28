import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { apiErrorMessage } from '../../shared/utils/api-error';
import { adaptList } from '../api/adapter';
import { CategoryAdapter, ProductAdapter, SupplierAdapter } from './catalog.adapters';
import { CategoryDto, ProductPageDto, SupplierDto } from './catalog.dto';
import { Category, Product, Supplier } from './catalog.models';
import { SearchableProduct, createProductIndex, searchProductIds } from './product-search';

/** Cada cuánto se vuelve a bajar el catálogo si alguien lo pide. */
const STALE_AFTER_MS = 5 * 60_000;

/**
 * Catálogo en memoria (productos, categorías, proveedores) con búsqueda difusa (MiniSearch).
 * Se baja una vez y se busca localmente: instantáneo y listo para funcionar sin internet.
 *
 * TODO(offline): persistir en Dexie y cargar desde ahí al arrancar; refrescar en segundo plano.
 */
@Injectable({ providedIn: 'root' })
export class CatalogService {
  private readonly http = inject(HttpClient);
  private readonly productAdapter = inject(ProductAdapter);
  private readonly categoryAdapter = inject(CategoryAdapter);
  private readonly supplierAdapter = inject(SupplierAdapter);
  private readonly index = createProductIndex();
  private loadedAt = 0;
  private pending: Promise<void> | null = null;

  private readonly _products = signal<Product[]>([]);
  private readonly _categories = signal<Category[]>([]);
  private readonly _suppliers = signal<Supplier[]>([]);
  private readonly _loading = signal(false);
  private readonly _error = signal<string | null>(null);

  readonly products = this._products.asReadonly();
  readonly categories = this._categories.asReadonly();
  readonly suppliers = this._suppliers.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();

  readonly productById = computed(() => new Map(this._products().map((p) => [p.id, p])));
  private readonly productByBarcode = computed(
    () => new Map(this._products().filter((p) => p.barcode).map((p) => [p.barcode, p])),
  );

  /** Baja el catálogo si nunca se bajó o si está viejo. */
  ensureLoaded(): Promise<void> {
    return Date.now() - this.loadedAt > STALE_AFTER_MS ? this.load() : Promise.resolve();
  }

  load(): Promise<void> {
    this.pending ??= this.fetchAll().finally(() => (this.pending = null));
    return this.pending;
  }

  /**
   * Productos que coinciden con el texto, del más al menos relevante.
   * Tolera errores de tipeo, ignora acentos y busca por prefijo mientras se tipea.
   */
  search(query: string): Product[] {
    const byId = this.productById();
    return searchProductIds(this.index, query)
      .map((id) => byId.get(id))
      .filter((p): p is Product => !!p);
  }

  /** Coincidencia exacta de código de barras (para el lector). */
  findByBarcode(code: string): Product | undefined {
    return this.productByBarcode().get(code.trim());
  }

  /** Agrega o actualiza un producto después de guardarlo, sin volver a bajar todo. */
  upsert(product: Product): void {
    const doc = this.toSearchable(product);
    if (this.index.has(product.id)) this.index.replace(doc);
    else this.index.add(doc);

    this._products.update((list) => {
      const i = list.findIndex((p) => p.id === product.id);
      return i === -1 ? [...list, product] : list.map((p, j) => (j === i ? product : p));
    });
  }

  private async fetchAll(): Promise<void> {
    this._loading.set(true);
    try {
      const [pageDto, categoryDtos, supplierDtos] = await Promise.all([
        firstValueFrom(this.http.get<ProductPageDto>('/api/products')),
        firstValueFrom(this.http.get<CategoryDto[]>('/api/categories')),
        firstValueFrom(this.http.get<SupplierDto[]>('/api/suppliers')),
      ]);
      const products = adaptList(this.productAdapter, pageDto.items);
      const categories = adaptList(this.categoryAdapter, categoryDtos);
      const suppliers = adaptList(this.supplierAdapter, supplierDtos);
      // Primero los nombres: el índice los usa para buscar por categoría y proveedor.
      this._categories.set(categories);
      this._suppliers.set(suppliers);

      this.index.removeAll();
      this.index.addAll(products.map((p) => this.toSearchable(p)));
      this._products.set(products);

      this.loadedAt = Date.now();
      this._error.set(null);
    } catch (err) {
      this._error.set(apiErrorMessage(err));
    } finally {
      this._loading.set(false);
    }
  }

  private toSearchable(p: Product): SearchableProduct {
    return {
      id: p.id,
      name: p.name,
      barcode: p.barcode,
      categoryName: this._categories().find((c) => c.id === p.categoryId)?.name ?? '',
      supplierName: this._suppliers().find((s) => s.id === p.supplierId)?.name ?? '',
    };
  }
}
