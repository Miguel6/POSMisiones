/**
 * Precio = costo × (1 + margen), redondeado al múltiplo más cercano de `roundTo` pesos.
 * Todos los montos en centavos (enteros). La API aplica la misma regla y es la fuente de verdad.
 */
export function calcPriceCents(costCents: number, marginPct: number, roundTo: number): number {
  const raw = Math.round((costCents * (100 + marginPct)) / 100);
  const step = Math.max(1, Math.round(roundTo * 100));
  return Math.round(raw / step) * step;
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
