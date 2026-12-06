import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { Product } from '../../../core/catalog/catalog.models';
import { CatalogService } from '../../../core/catalog/catalog.service';
import {
  MAX_QUICK_SALE_SLOTS,
  QuickSaleConfigAdapter,
  QuickSaleConfigDto,
  QuickSaleRequestAdapter,
  QuickSaleSlot,
} from './quick-sale.adapters';

export interface QuickSaleTile {
  /** Alt+key: 1..9 */
  key: number;
  label: string;
  product: Product;
  color: string;
}

/**
 * Botones de venta rápida (Alt+1..9) **del usuario logueado**.
 * Si no configuró los suyos, la API devuelve los predeterminados del local.
 */
@Injectable({ providedIn: 'root' })
export class QuickSaleService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly catalog = inject(CatalogService);
  private readonly configAdapter = inject(QuickSaleConfigAdapter);
  private readonly requestAdapter = inject(QuickSaleRequestAdapter);

  private readonly _slots = signal<QuickSaleSlot[]>([]);
  private readonly _isDefault = signal(true);
  /** Usuario para el que se cargaron los botones: si cambia, se vuelven a pedir. */
  private loadedFor: string | null = null;

  readonly slots = this._slots.asReadonly();
  readonly isDefault = this._isDefault.asReadonly();

  /** Solo los productos que existen en el catálogo, numerados del 1 al 9. */
  readonly tiles = computed<QuickSaleTile[]>(() => {
    const byId = this.catalog.productById();
    const colorOf = new Map(this.catalog.categories().map((c) => [c.id, c.color]));
    return this._slots()
      .map((slot) => ({ slot, product: byId.get(slot.productId) }))
      .filter((x): x is { slot: QuickSaleSlot; product: Product } => !!x.product)
      .slice(0, MAX_QUICK_SALE_SLOTS)
      .map(({ slot, product }, i) => ({
        key: i + 1,
        label: slot.label || product.name,
        product,
        color: colorOf.get(product.categoryId) ?? 'medium-gray',
      }));
  });

  async ensureLoaded(): Promise<void> {
    const userId = this.auth.session()?.user.id ?? null;
    if (userId && this.loadedFor === userId) return;
    try {
      this.apply(await firstValueFrom(this.http.get<QuickSaleConfigDto>('/api/quick-sale')));
      this.loadedFor = userId;
    } catch {
      // Sin botones de venta rápida: la caja funciona igual con el lector.
    }
  }

  /** Guarda los botones del usuario logueado. Lanza el error de la API si falla. */
  async save(slots: QuickSaleSlot[]): Promise<void> {
    const body = this.requestAdapter.toRequest(slots);
    this.apply(await firstValueFrom(this.http.put<QuickSaleConfigDto>('/api/quick-sale', body)));
  }

  /** Vuelve a los botones predeterminados del local. */
  async reset(): Promise<void> {
    this.apply(await firstValueFrom(this.http.delete<QuickSaleConfigDto>('/api/quick-sale')));
  }

  private apply(dto: QuickSaleConfigDto): void {
    const config = this.configAdapter.adapt(dto);
    this._slots.set(config.slots);
    this._isDefault.set(config.isDefault);
  }
}
