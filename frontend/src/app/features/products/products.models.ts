export type StockStatus = 'ok' | 'low' | 'out' | 'service';
export type SellBy = 'unit' | 'unit-and-pack';
export type ProductSort = 'bestsellers' | 'name' | 'price';
export type StockFilter = 'all' | StockStatus;

/** Token de color de la paleta (ver styles.scss): aqua, lavander, pink-rose… */
export type PaletteColor = string;

export interface Category {
  id: string;
  name: string;
  color: PaletteColor;
  /** Redondeo del precio final, en pesos ($10 / $50 / $100). */
  roundTo: number;
}

export interface Supplier {
  id: string;
  name: string;
}

export interface Variant {
  id?: string; // sin id = nueva
  name: string;
  stock?: number;
}

export interface Product {
  id: string;
  name: string;
  barcode: string;
  categoryId: string;
  supplierId: string | null;
  costCents: number;
  marginPct: number;
  priceCents: number;
  isService: boolean;
  sellBy: SellBy;
  minStock: number;
  tracksExpiration: boolean;
  variants: Variant[];
  stock: number | null; // null = servicio
  stockStatus: StockStatus;
  active: boolean;
  lastPriceChange: { at: string; pct: number } | null;
}

/** Lo que se manda al crear o editar. El precio lo calcula la API. */
export interface ProductInput {
  name: string;
  barcode: string;
  categoryId: string;
  supplierId: string | null;
  costCents: number;
  marginPct: number;
  isService: boolean;
  sellBy: SellBy;
  minStock: number;
  tracksExpiration: boolean;
  variants: Variant[];
}

export interface ProductQuery {
  search: string;
  categoryId: string | null;
  supplierId: string | null;
  stock: StockFilter;
  sort: ProductSort;
}

export interface ProductPage {
  items: Product[];
  total: number;
  activeCount: number;
}
