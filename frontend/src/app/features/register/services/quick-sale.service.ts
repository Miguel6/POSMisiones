import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Product } from '../../../core/catalog/catalog.models';
import { CatalogService } from '../../../core/catalog/catalog.service';

interface QuickSaleSlot {
  productId: string;
  label: string;
}

export interface QuickSaleTile {
  /** Alt+key: 1..9 */
  key: number;
  label: string;
  product: Product;
  color: string;
}

/** Botones de venta rápida (Alt+1..9). La lista la define el dueño en la API. */
@Injectable({ providedIn: 'root' })
export class QuickSaleService {
  private readonly http = inject(HttpClient);
  private readonly catalog = inject(CatalogService);
  private readonly slots = signal<QuickSaleSlot[]>([]);
  private loaded = false;

  /** Solo los productos que existen en el catálogo, numerados del 1 al 9. */
  readonly tiles = computed<QuickSaleTile[]>(() => {
    const byId = this.catalog.productById();
    const colorOf = new Map(this.catalog.categories().map((c) => [c.id, c.color]));
    return this.slots()
      .map((slot) => ({ slot, product: byId.get(slot.productId) }))
      .filter((x): x is { slot: QuickSaleSlot; product: Product } => !!x.product)
      .slice(0, 9)
      .map(({ slot, product }, i) => ({
        key: i + 1,
        label: slot.label,
        product,
        color: colorOf.get(product.categoryId) ?? 'medium-gray',
      }));
  });

  async ensureLoaded(): Promise<void> {
    if (this.loaded) return;
    try {
      this.slots.set(await firstValueFrom(this.http.get<QuickSaleSlot[]>('/api/quick-sale')));
      this.loaded = true;
    } catch {
      // Sin botones de venta rápida: la caja funciona igual con el lector.
    }
  }
}
