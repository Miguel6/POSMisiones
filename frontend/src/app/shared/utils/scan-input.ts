export interface ScanInput {
  /** Cantidad pedida con el prefijo "N*" (1 si no hay prefijo). */
  qty: number;
  /** Lo que queda: un código de barras o texto para buscar. */
  text: string;
  /** true si `text` son solo dígitos (probablemente del lector). */
  isCode: boolean;
}

const MAX_QTY = 9999;

/**
 * Interpreta lo tipeado o escaneado en la caja:
 *   "7790895000997"    → 1 × código
 *   "2*7790895000997"  → 2 × código
 *   "3*alfajor"        → 3 × búsqueda "alfajor"
 *   "3x alfajor"       → igual (x o X también separan)
 */
export function parseScanInput(raw: string): ScanInput {
  const value = raw.trim();
  const match = /^(\d{1,4})\s*[*xX]\s*(.*)$/.exec(value);
  const qty = match ? Math.min(MAX_QTY, Math.max(1, Number(match[1]))) : 1;
  const text = (match ? match[2] : value).trim();
  return { qty, text, isCode: /^\d+$/.test(text) };
}
