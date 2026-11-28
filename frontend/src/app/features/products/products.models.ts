import { StockStatus } from '../../core/catalog/catalog.models';

export type {
  Category,
  Product,
  ProductInput,
  SellBy,
  StockStatus,
  Supplier,
  Variant,
} from '../../core/catalog/catalog.models';

export type ProductSort = 'bestsellers' | 'name' | 'price';
export type StockFilter = 'all' | StockStatus;
