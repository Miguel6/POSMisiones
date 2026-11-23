import { SearchableProduct, createProductIndex, searchProductIds } from './product-search';

const products: SearchableProduct[] = [
  { id: 'alfajor', name: 'Alfajor Jorgito chocolate', barcode: '7790040000117', categoryName: 'Golosinas', supplierName: 'Distribuidora Norte' },
  { id: 'coca500', name: 'Coca-Cola 500 ml', barcode: '7790895000997', categoryName: 'Bebidas', supplierName: 'Coca-Cola FEMSA' },
  { id: 'sprite', name: 'Sprite 1,5 L', barcode: '7790895001413', categoryName: 'Bebidas', supplierName: 'Coca-Cola FEMSA' },
  { id: 'cuaderno', name: 'Cuaderno Rivadavia ABC 50 h.', barcode: '7790139000124', categoryName: 'Librería', supplierName: 'Mayorista Sur' },
  { id: 'lapicera', name: 'Lapicera Bic Cristal azul', barcode: '070330717534', categoryName: 'Librería', supplierName: 'Mayorista Sur' },
  { id: 'lapiz', name: 'Lápiz negro HB', barcode: '7891360000012', categoryName: 'Librería', supplierName: 'Mayorista Sur' },
  { id: 'agua550', name: 'Agua 550 ml', barcode: '7798062540550', categoryName: 'Bebidas', supplierName: 'Distribuidora Norte' },
];

describe('búsqueda de productos', () => {
  const index = createProductIndex();
  index.addAll(products);
  const search = (q: string) => searchProductIds(index, q);

  it('encuentra con errores de tipeo', () => {
    expect(search('afajor')).toContain('alfajor'); // falta una letra
    expect(search('alfajro')).toContain('alfajor'); // letras cambiadas
    expect(search('cuaderon')).toContain('cuaderno');
    expect(search('lapisera')).toContain('lapicera');
  });

  it('busca mientras se tipea (prefijo)', () => {
    expect(search('alf')[0]).toBe('alfajor');
    expect(search('cuad')[0]).toBe('cuaderno');
  });

  it('tolera errores mientras se tipea, letra por letra', () => {
    for (const partial of ['afa', 'afaj', 'afajo', 'afajor']) {
      expect(search(partial)).toContain('alfajor');
    }
    expect(search('cuadr')).toContain('cuaderno');
    expect(search('lapis')).toContain('lapicera');
  });

  it('lo tipeado exacto aparece antes que lo aproximado', () => {
    // "lapi" es comienzo exacto de lápiz y lapicera; no deben quedar detrás de otra cosa
    expect(search('lapi').slice(0, 2)).toEqual(expect.arrayContaining(['lapiz', 'lapicera']));
  });

  it('ignora acentos y mayúsculas', () => {
    expect(search('LAPIZ')).toContain('lapiz');
    expect(search('lápiz')).toContain('lapiz');
    expect(search('libreria')).toEqual(expect.arrayContaining(['cuaderno', 'lapicera', 'lapiz']));
  });

  it('exige todas las palabras', () => {
    expect(search('coca 500')).toEqual(['coca500']);
  });

  it('pone primero las coincidencias en el nombre', () => {
    // "coca" está en el nombre de la Coca-Cola y solo en el proveedor de la Sprite
    expect(search('coca')[0]).toBe('coca500');
  });

  it('los números no son difusos', () => {
    expect(search('500')).toEqual(['coca500']); // no trae "550"
  });

  it('encuentra por código de barras completo o parcial', () => {
    expect(search('7790040000117')).toEqual(['alfajor']);
    expect(search('77908950')).toEqual(expect.arrayContaining(['coca500', 'sprite']));
  });

  it('búsqueda vacía no devuelve nada', () => {
    expect(search('   ')).toEqual([]);
  });
});
