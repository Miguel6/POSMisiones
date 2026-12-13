import { Category, Product } from '../../core/catalog/catalog.models';
import { BulkPriceMode, BulkPriceResult, bulkPriceChange } from '../../shared/utils/pricing';

/** Redondeo del aumento: el de cada categoría (regla del CLAUDE.md) o uno forzado en pesos (0 = sin redondeo). */
export type RoundingChoice = 'category' | 0 | 10 | 50 | 100;

export interface BulkChange {
  mode: BulkPriceMode;
  pct: number;
  rounding: RoundingChoice;
}

/**
 * Motivo para revisar una fila antes de aplicar:
 * - `same`: el redondeo deja el precio igual (el aumento no se nota).
 * - `opposite`: el precio va en sentido contrario al porcentaje (por el redondeo).
 * - `below-cost`: el precio nuevo queda por debajo del costo (margen negativo).
 */
export type ReviewFlag = 'same' | 'opposite' | 'below-cost';

export interface PreviewRow {
  product: Product;
  before: { costCents: number; priceCents: number };
  after: BulkPriceResult;
  /** Variación real del precio, en %, con el redondeo incluido. */
  changePct: number;
  flag: ReviewFlag | null;
}

export interface PreviewSummary {
  count: number;
  /** Promedio de la variación real de los incluidos, en %. */
  avgChangePct: number;
  toReview: number;
}

export function roundToFor(rounding: RoundingChoice, category: Category | undefined): number {
  return rounding === 'category' ? (category?.roundTo ?? 10) : rounding;
}

/** Cómo quedaría cada producto. Las filas para revisar van primero. */
export function buildPreview(products: Product[], categories: Category[], change: BulkChange): PreviewRow[] {
  const categoryById = new Map(categories.map((c) => [c.id, c]));
  const rows = products.map((product): PreviewRow => {
    const roundTo = roundToFor(change.rounding, categoryById.get(product.categoryId));
    const after = bulkPriceChange(product, { mode: change.mode, pct: change.pct, roundTo });
    const before = { costCents: product.costCents, priceCents: product.priceCents };
    const changePct = before.priceCents > 0 ? ((after.priceCents - before.priceCents) / before.priceCents) * 100 : 0;
    return { product, before, after, changePct, flag: flagOf(before, after, change.pct) };
  });
  return rows.sort(
    (a, b) => Number(!!b.flag) - Number(!!a.flag) || a.product.name.localeCompare(b.product.name, 'es'),
  );
}

export function summarize(rows: PreviewRow[]): PreviewSummary {
  const count = rows.length;
  const avg = count ? rows.reduce((s, r) => s + r.changePct, 0) / count : 0;
  return {
    count,
    avgChangePct: Math.round(avg * 10) / 10,
    toReview: rows.filter((r) => r.flag).length,
  };
}

function flagOf(before: { costCents: number; priceCents: number }, after: BulkPriceResult, pct: number): ReviewFlag | null {
  if (after.priceCents < after.costCents) return 'below-cost';
  if (pct !== 0 && after.priceCents === before.priceCents) return 'same';
  if ((pct > 0 && after.priceCents < before.priceCents) || (pct < 0 && after.priceCents > before.priceCents)) {
    return 'opposite';
  }
  return null;
}

/** "8", "8,5", "-5", "+10" → número; inválido o vacío → null. */
export function parsePercent(text: string): number | null {
  const t = text.trim().replace(',', '.').replace(/^\+/, '').replace(/\s*%$/, '');
  if (!/^-?\d+(\.\d{1,2})?$/.test(t)) return null;
  return Number(t);
}
