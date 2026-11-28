/**
 * Convierte lo que tipea el cajero a centavos. Acepta formato argentino:
 *   "15000" · "15.000" · "$ 15.000,50" · "15000,5" · "1.234.567"
 * Devuelve null si no es un número válido.
 */
export function parseMoneyToCents(text: string): number | null {
  let t = text.replace(/[$\s]/g, '');
  if (!t) return null;
  if (t.includes(',')) {
    // Coma decimal: los puntos son de miles.
    t = t.replace(/\./g, '').replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(t)) {
    // "15.000" o "1.234.567": puntos de miles.
    t = t.replace(/\./g, '');
  }
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  return Math.round(Number(t) * 100);
}

/** Centavos → texto para un input editable: "15.000" o "15.000,50". */
export function formatCentsForInput(cents: number): string {
  return new Intl.NumberFormat('es-AR', {
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}
