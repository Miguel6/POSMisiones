import { SellBy, StockStatus, Variant } from '../../core/catalog/catalog.models';

export type {
  Category,
  Product,
  SellBy,
  StockStatus,
  Supplier,
  Variant,
} from '../../core/catalog/catalog.models';

export type ProductSort = 'bestsellers' | 'name' | 'price';
export type StockFilter = 'all' | StockStatus;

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
