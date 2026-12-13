/**
 * Contrato de la API de catálogo: lo que mandan y reciben /api/products, /api/categories
 * y /api/suppliers, tal cual. Los campos opcionales son los que el backend podría omitir.
 * Si el backend cambia, se ajusta acá y en `catalog.adapters.ts`.
 */

export interface CategoryDto {
  id: string;
  name: string;
  color?: string | null;
  roundTo?: number | null;
}

export interface SupplierDto {
  id: string;
  name: string;
}

export interface VariantDto {
  id: string;
  name: string;
  stock?: number | null;
}

export interface ProductDto {
  id: string;
  name: string;
  brand?: string | null;
  barcode?: string | null;
  categoryId: string;
  supplierId?: string | null;
  costCents: number;
  marginPct: number;
  priceCents: number;
  isService?: boolean | null;
  sellBy?: string | null;
  minStock?: number | null;
  tracksExpiration?: boolean | null;
  variants?: VariantDto[] | null;
  stock?: number | null;
  stockStatus?: string | null;
  salesRank?: number | null;
  active?: boolean | null;
  lastPriceChange?: { at: string; pct: number } | null;
}

export interface ProductPageDto {
  items: ProductDto[] | null;
  total?: number;
  activeCount?: number;
}

/** Body de POST /api/products y PUT /api/products/:id. */
export interface ProductRequestDto {
  name: string;
  brand: string;
  barcode: string;
  categoryId: string;
  supplierId: string | null;
  costCents: number;
  marginPct: number;
  isService: boolean;
  sellBy: string;
  minStock: number;
  tracksExpiration: boolean;
  variants: { id?: string; name: string }[];
}
