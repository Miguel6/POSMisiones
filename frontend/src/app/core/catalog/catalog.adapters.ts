import { Injectable } from '@angular/core';
import { Adapter, RequestAdapter, adaptList, oneOf } from '../api/adapter';
import {
  CategoryDto,
  ProductDto,
  ProductRequestDto,
  SupplierDto,
  VariantDto,
} from './catalog.dto';
import { Category, Product, ProductInput, SellBy, StockStatus, Supplier, Variant } from './catalog.models';

const STOCK_STATUSES: readonly StockStatus[] = ['ok', 'low', 'out', 'service'];
const SELL_BY: readonly SellBy[] = ['unit', 'unit-and-pack'];

@Injectable({ providedIn: 'root' })
export class CategoryAdapter implements Adapter<CategoryDto, Category> {
  adapt(dto: CategoryDto): Category {
    return {
      id: dto.id,
      name: dto.name,
      color: dto.color || 'medium-gray',
      roundTo: dto.roundTo && dto.roundTo > 0 ? dto.roundTo : 10,
    };
  }
}

@Injectable({ providedIn: 'root' })
export class SupplierAdapter implements Adapter<SupplierDto, Supplier> {
  adapt(dto: SupplierDto): Supplier {
    return { id: dto.id, name: dto.name };
  }
}

@Injectable({ providedIn: 'root' })
export class VariantAdapter implements Adapter<VariantDto, Variant> {
  adapt(dto: VariantDto): Variant {
    return { id: dto.id, name: dto.name, stock: dto.stock ?? 0 };
  }
}

@Injectable({ providedIn: 'root' })
export class ProductAdapter implements Adapter<ProductDto, Product> {
  private readonly variants = new VariantAdapter();

  adapt(dto: ProductDto): Product {
    const isService = dto.isService ?? false;
    const variants = isService ? [] : adaptList(this.variants, dto.variants);
    const stock = isService
      ? null
      : variants.length
        ? variants.reduce((s, v) => s + (v.stock ?? 0), 0)
        : (dto.stock ?? 0);
    const minStock = dto.minStock ?? 0;

    return {
      id: dto.id,
      name: dto.name,
      brand: dto.brand?.trim() ?? '',
      barcode: dto.barcode ?? '',
      categoryId: dto.categoryId,
      supplierId: dto.supplierId ?? null,
      costCents: dto.costCents,
      marginPct: dto.marginPct,
      priceCents: dto.priceCents,
      isService,
      sellBy: oneOf(dto.sellBy, SELL_BY, 'unit'),
      minStock,
      tracksExpiration: dto.tracksExpiration ?? false,
      variants,
      stock,
      // Si la API no lo manda (o manda algo desconocido), se calcula acá.
      stockStatus: oneOf(dto.stockStatus, STOCK_STATUSES, stockStatusOf(isService, stock, minStock)),
      salesRank: dto.salesRank ?? Number.MAX_SAFE_INTEGER,
      active: dto.active ?? true,
      lastPriceChange: dto.lastPriceChange ?? null,
    };
  }
}

@Injectable({ providedIn: 'root' })
export class ProductRequestAdapter implements RequestAdapter<ProductInput, ProductRequestDto> {
  toRequest(input: ProductInput): ProductRequestDto {
    return {
      name: input.name.trim(),
      brand: input.brand.trim(),
      barcode: input.barcode.trim(),
      categoryId: input.categoryId,
      supplierId: input.supplierId,
      costCents: input.costCents,
      marginPct: input.marginPct,
      isService: input.isService,
      sellBy: input.sellBy,
      minStock: input.isService ? 0 : input.minStock,
      tracksExpiration: input.tracksExpiration,
      variants: input.isService
        ? []
        : input.variants.map((v) => (v.id ? { id: v.id, name: v.name } : { name: v.name })),
    };
  }
}

function stockStatusOf(isService: boolean, stock: number | null, minStock: number): StockStatus {
  if (isService || stock === null) return 'service';
  if (stock <= 0) return 'out';
  if (stock <= minStock) return 'low';
  return 'ok';
}
