import { Category, Product } from '../../core/catalog/catalog.models';
import { parseMoneyToCents } from '../../shared/utils/money';
import { BulkPriceMode, BulkPriceResult, bulkPriceChange } from '../../shared/utils/pricing';

/** Redondeo del aumento: el de cada categoría (regla del CLAUDE.md) o uno forzado en pesos (0 = sin redondeo). */
export type RoundingChoice = 'category' | 0 | 10 | 50 | 100;

export interface BulkChange {
  mode: BulkPriceMode;
  /** Porcentaje con signo. Se ignora si viene `amountCents`. */
  pct: number;
  /** Monto fijo con signo, en centavos (si el cambio es por monto). */
  amountCents?: number;
  rounding: RoundingChoice;
}

/**
 * Motivo para revisar una fila antes de aplicar:
 * - `same`: el redondeo deja el precio igual (el aumento no se nota).
 * - `opposite`: el precio va en sentido contrario al porcentaje (por el redondeo).
 * - `below-cost`: el precio nuevo queda por debajo del costo (margen negativo).
 * - `non-positive`: el costo o el precio quedan en $ 0 o menos (restando un monto fijo). **Bloquea aplicar.**
 */
export type ReviewFlag = 'same' | 'opposite' | 'below-cost' | 'non-positive';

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
  /** Filas que quedarían en $ 0 o menos: mientras haya alguna tildada, no se puede aplicar. */
  nonPositive: number;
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
    const after = bulkPriceChange(product, {
      mode: change.mode,
      pct: change.pct,
      amountCents: change.amountCents,
      roundTo,
    });
    const before = { costCents: product.costCents, priceCents: product.priceCents };
    const changePct = before.priceCents > 0 ? ((after.priceCents - before.priceCents) / before.priceCents) * 100 : 0;
    return { product, before, after, changePct, flag: flagOf(before, after, change.amountCents ?? change.pct) };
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
    nonPositive: rows.filter((r) => r.flag === 'non-positive').length,
    avgChangePct: Math.round(avg * 10) / 10,
    toReview: rows.filter((r) => r.flag).length,
  };
}

/** `delta`: el porcentaje o el monto, con signo (solo importa si sube, baja o es 0). */
function flagOf(before: { costCents: number; priceCents: number }, after: BulkPriceResult, delta: number): ReviewFlag | null {
  if (after.priceCents <= 0 || after.costCents < 0) return 'non-positive';
  if (after.priceCents < after.costCents) return 'below-cost';
  if (delta !== 0 && after.priceCents === before.priceCents) return 'same';
  if ((delta > 0 && after.priceCents < before.priceCents) || (delta < 0 && after.priceCents > before.priceCents)) {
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

export type PriceDirection = 'up' | 'down';

export const MAX_UP_PCT = 500;
export const MAX_DOWN_PCT = 90;

/**
 * Porcentaje con signo según la dirección elegida. El número se escribe sin signo;
 * si igual viene con "-", se toma el valor absoluto (la dirección la define el selector).
 *   ("10", 'up') → 10 · ("10", 'down') → -10 · ("-10", 'up') → 10
 */
export function signedPercent(text: string, direction: PriceDirection): number | null {
  const pct = parsePercent(text);
  if (pct === null) return null;
  const abs = Math.abs(pct);
  return direction === 'down' ? -abs : abs;
}

/** Mensaje de error del porcentaje, o null si está bien (o vacío). */
export function percentError(text: string, direction: PriceDirection): string | null {
  if (!text.trim()) return null;
  const pct = signedPercent(text, direction);
  if (pct === null) return 'Ingresá un número, por ejemplo 8 o 8,5.';
  if (pct === 0) return 'El porcentaje no puede ser 0.';
  if (direction === 'up' && pct > MAX_UP_PCT) return `No se puede subir más de ${MAX_UP_PCT} %.`;
  if (direction === 'down' && -pct > MAX_DOWN_PCT) return `No se puede bajar más de ${MAX_DOWN_PCT} %.`;
  return null;
}

export type ChangeKind = 'percent' | 'amount';

/** Tope de un cambio por monto fijo: $ 1.000.000. */
export const MAX_AMOUNT_CENTS = 100_000_000;

/**
 * Monto fijo con signo, en centavos, según la dirección. Acepta formato argentino ("150", "1.500", "150,50").
 * Un "-" tipeado se ignora: la dirección la define el selector.
 */
export function signedAmountCents(text: string, direction: PriceDirection): number | null {
  const cents = parseMoneyToCents(text.trim().replace(/^-/, ''));
  if (cents === null) return null;
  return direction === 'down' ? -cents : cents;
}

export function amountError(text: string, direction: PriceDirection): string | null {
  if (!text.trim()) return null;
  const cents = signedAmountCents(text, direction);
  if (cents === null) return 'Ingresá un monto, por ejemplo 100 o 1.500.';
  if (cents === 0) return 'El monto no puede ser $ 0.';
  if (Math.abs(cents) > MAX_AMOUNT_CENTS) return 'El monto es demasiado grande.';
  return null;
}
