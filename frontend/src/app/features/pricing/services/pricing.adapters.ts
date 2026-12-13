import { Injectable, inject } from '@angular/core';
import { Adapter, RequestAdapter, adaptList } from '../../../core/api/adapter';
import { ProductAdapter } from '../../../core/catalog/catalog.adapters';
import { ProductDto } from '../../../core/catalog/catalog.dto';
import { Product } from '../../../core/catalog/catalog.models';
import { BulkChange } from '../bulk-price-preview';

/** Contrato de POST /api/prices/bulk-update, tal cual. */
export interface BulkPriceRequestDto {
  mode: 'cost' | 'price';
  kind: 'percent' | 'amount';
  /** Con `kind: 'percent'`. */
  pct?: number;
  /** Con `kind: 'amount'`: monto fijo con signo, en centavos. */
  amountCents?: number;
  /** null = el redondeo de la categoría de cada producto. */
  roundTo: number | null;
  productIds: string[];
}

export interface BulkPriceResponseDto {
  updated?: number | null;
  batchId?: string | null;
  items: ProductDto[] | null;
}

export interface BulkPriceRequest extends BulkChange {
  productIds: string[];
}

export interface BulkPriceResult {
  updated: number;
  products: Product[];
}

@Injectable({ providedIn: 'root' })
export class BulkPriceRequestAdapter implements RequestAdapter<BulkPriceRequest, BulkPriceRequestDto> {
  toRequest(req: BulkPriceRequest): BulkPriceRequestDto {
    const byAmount = req.amountCents !== undefined;
    return {
      mode: req.mode,
      kind: byAmount ? 'amount' : 'percent',
      ...(byAmount ? { amountCents: req.amountCents } : { pct: req.pct }),
      roundTo: req.rounding === 'category' ? null : req.rounding,
      productIds: [...new Set(req.productIds)],
    };
  }
}

@Injectable({ providedIn: 'root' })
export class BulkPriceResponseAdapter implements Adapter<BulkPriceResponseDto, BulkPriceResult> {
  private readonly products = inject(ProductAdapter);

  adapt(dto: BulkPriceResponseDto): BulkPriceResult {
    const products = adaptList(this.products, dto.items);
    return { updated: dto.updated ?? products.length, products };
  }
}
