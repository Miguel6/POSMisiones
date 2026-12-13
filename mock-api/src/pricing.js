/**
 * Precio = costo × (1 + margen), redondeado al múltiplo más cercano de `roundTo` pesos.
 * Montos en centavos (enteros). Misma regla que frontend/src/app/shared/utils/pricing.ts.
 * `roundTo` 0 = sin redondeo (al centavo).
 */
export function calcPriceCents(costCents, marginPct, roundTo) {
  return roundCents(Math.round((costCents * (100 + marginPct)) / 100), roundTo);
}

export function roundCents(cents, roundTo) {
  const step = Math.max(1, Math.round(roundTo * 100));
  return Math.round(cents / step) * step;
}

/**
 * Aumento masivo sobre un producto (misma regla que `bulkPriceChange` del frontend):
 * - mode 'cost':  costo × (1 + pct) y el precio se recalcula con el margen de siempre.
 * - mode 'price': precio × (1 + pct), el costo queda igual y el margen se recalcula.
 */
export function bulkPriceChange(product, { mode, pct, roundTo }) {
  if (pct === 0) return { costCents: product.costCents, marginPct: product.marginPct, priceCents: product.priceCents };
  const factor = 1 + pct / 100;
  if (mode === 'cost') {
    const costCents = Math.round(product.costCents * factor);
    return { costCents, marginPct: product.marginPct, priceCents: calcPriceCents(costCents, product.marginPct, roundTo) };
  }
  const priceCents = roundCents(Math.round(product.priceCents * factor), roundTo);
  const marginPct = product.costCents > 0 ? round2((priceCents / product.costCents - 1) * 100) : product.marginPct;
  return { costCents: product.costCents, marginPct, priceCents };
}

const round2 = (n) => Math.round(n * 100) / 100;
