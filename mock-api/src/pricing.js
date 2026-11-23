/**
 * Precio = costo × (1 + margen), redondeado al múltiplo más cercano de `roundTo` pesos.
 * Montos en centavos (enteros). Misma regla que frontend/src/app/shared/utils/pricing.ts.
 */
export function calcPriceCents(costCents, marginPct, roundTo) {
  const raw = Math.round((costCents * (100 + marginPct)) / 100);
  const step = Math.max(1, Math.round(roundTo * 100));
  return Math.round(raw / step) * step;
}
