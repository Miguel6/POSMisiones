export type StockStatus = 'ok' | 'low' | 'out' | 'service';
export type SellBy = 'unit' | 'unit-and-pack';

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
  /** Marca ("Arcor", "Bic"…); vacío si no aplica (servicios). Sirve para aumentos por marca. */
  brand: string;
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
  salesRank: number; // 1 = el más vendido
  active: boolean;
  lastPriceChange: { at: string; pct: number } | null;
}

/** Lo que se manda al crear o editar un producto. El precio lo calcula la API. */
export interface ProductInput {
  name: string;
  brand: string;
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
