/**
 * Precio = costo × (1 + margen), redondeado al múltiplo más cercano de `roundTo` pesos.
 * Todos los montos en centavos (enteros). La API aplica la misma regla y es la fuente de verdad.
 */
export function calcPriceCents(costCents: number, marginPct: number, roundTo: number): number {
  return roundCents(Math.round((costCents * (100 + marginPct)) / 100), roundTo);
}

/** Redondea al múltiplo más cercano de `roundTo` pesos. `roundTo` 0 = sin redondeo (al centavo). */
export function roundCents(cents: number, roundTo: number): number {
  const step = Math.max(1, Math.round(roundTo * 100));
  return Math.round(cents / step) * step;
}

export type BulkPriceMode = 'cost' | 'price';

export interface BulkPriceResult {
  costCents: number;
  marginPct: number;
  priceCents: number;
}

/**
 * Aumento masivo sobre un producto. Misma regla que la API (que es la fuente de verdad):
 * - `cost`:  costo × (1 + pct) y el precio se recalcula con el margen de siempre.
 *            Es el caso de "llegó la lista nueva del proveedor".
 * - `price`: precio × (1 + pct); el costo queda igual y el margen se recalcula.
 */
export function bulkPriceChange(
  product: { costCents: number; marginPct: number; priceCents: number },
  change: { mode: BulkPriceMode; pct: number; roundTo: number },
): BulkPriceResult {
  // 0 % no cambia nada. Sin esto, el recálculo desde el costo podría "mover" un precio que se había
  // redondeado al cargarlo (ej.: $ 1.530 × 1,5 = $ 2.295, guardado como $ 2.300).
  if (change.pct === 0) {
    return { costCents: product.costCents, marginPct: product.marginPct, priceCents: product.priceCents };
  }
  const factor = 1 + change.pct / 100;
  if (change.mode === 'cost') {
    const costCents = Math.round(product.costCents * factor);
    return {
      costCents,
      marginPct: product.marginPct,
      priceCents: calcPriceCents(costCents, product.marginPct, change.roundTo),
    };
  }
  const priceCents = roundCents(Math.round(product.priceCents * factor), change.roundTo);
  const marginPct =
    product.costCents > 0
      ? Math.round((priceCents / product.costCents - 1) * 100 * 100) / 100
      : product.marginPct;
  return { costCents: product.costCents, marginPct, priceCents };
}

/** Precio sin redondear, para mostrar "calculado" junto al final. */
export function rawPriceCents(costCents: number, marginPct: number): number {
  return Math.round((costCents * (100 + marginPct)) / 100);
}

/** Pesos (con decimales, como los da un input) → centavos enteros. */
export function toCents(pesos: number | null | undefined): number {
  return Math.round((pesos ?? 0) * 100);
}

export function toPesos(cents: number): number {
  return cents / 100;
}
