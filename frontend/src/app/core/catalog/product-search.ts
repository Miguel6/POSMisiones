import MiniSearch from 'minisearch';

/** Lo que se indexa de cada producto. */
export interface SearchableProduct {
  id: string;
  name: string;
  barcode: string;
  categoryName: string;
  supplierName: string;
}

/** Largo mínimo de un comienzo de palabra indexado, y de un término para admitir errores. */
const MIN_PREFIX = 3;

/** Minúsculas y sin acentos: "Lápiz" y "lapiz" son el mismo término. */
export function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

const isNumeric = (term: string) => /^\d+$/.test(term);

/**
 * Al indexar, cada palabra se guarda junto con sus comienzos:
 *   "alfajor" → alfajor, alf, alfa, alfaj, alfajo
 * Así la tolerancia a errores también funciona mientras se tipea:
 *   "afa" está a 1 error de "alfa" → encuentra Alfajor antes de terminar la palabra.
 * Los números no se expanden: para códigos ya alcanza la búsqueda por prefijo exacto.
 */
function indexTerm(term: string): string[] | null {
  const t = normalizeText(term);
  if (!t) return null;
  if (isNumeric(t) || t.length <= MIN_PREFIX) return [t];
  const prefixes = [];
  for (let len = MIN_PREFIX; len < t.length; len++) prefixes.push(t.slice(0, len));
  return [t, ...prefixes];
}

/**
 * Errores tolerados, como fracción del largo (redondeada):
 * 1 error de 3 a 5 letras, 2 errores desde 6 letras.
 *   "afa" → alfa(jor) · "afajor" → alfajor · "cuaderon" → cuaderno
 * Los números y los términos de 1–2 letras no admiten errores:
 * "500" no debe encontrar "550", ni un código de barras uno parecido.
 */
function fuzziness(term: string): number | false {
  return isNumeric(term) || term.length < MIN_PREFIX ? false : 0.25;
}

export function createProductIndex(): MiniSearch<SearchableProduct> {
  return new MiniSearch<SearchableProduct>({
    idField: 'id',
    fields: ['name', 'barcode', 'categoryName', 'supplierName'],
    processTerm: indexTerm,
    searchOptions: {
      // Al buscar no se expanden los comienzos: solo se normaliza lo tipeado.
      processTerm: (term) => normalizeText(term) || null,
      boost: { name: 3, barcode: 2 },
      prefix: true, // "alf" → alfajor; necesario también para códigos parciales
      fuzzy: fuzziness,
      maxFuzzy: 2,
      combineWith: 'AND', // "coca 500" exige las dos palabras
    },
  });
}

/** Ids de los productos que coinciden, del más al menos relevante. */
export function searchProductIds(index: MiniSearch<SearchableProduct>, query: string): string[] {
  const q = query.trim();
  if (!q) return [];
  return index.search(q).map((r) => r.id as string);
}
