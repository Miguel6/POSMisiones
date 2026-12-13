import { CategoryAdapter, ProductAdapter, ProductRequestAdapter } from './catalog.adapters';
import { ProductDto } from './catalog.dto';

const minimal: ProductDto = {
  id: 'p-1',
  name: 'Alfajor',
  categoryId: 'cat-golosinas',
  costCents: 70_000,
  marginPct: 57,
  priceCents: 110_000,
};

describe('ProductAdapter', () => {
  const adapter = new ProductAdapter();

  it('completa con valores por defecto lo que la API no manda', () => {
    const p = adapter.adapt(minimal);
    expect(p).toMatchObject({
      brand: '',
      barcode: '',
      supplierId: null,
      isService: false,
      sellBy: 'unit',
      minStock: 0,
      tracksExpiration: false,
      variants: [],
      stock: 0,
      stockStatus: 'out',
      active: true,
      lastPriceChange: null,
    });
  });

  it('calcula el estado de stock si la API no lo manda', () => {
    expect(adapter.adapt({ ...minimal, stock: 30, minStock: 10 }).stockStatus).toBe('ok');
    expect(adapter.adapt({ ...minimal, stock: 6, minStock: 10 }).stockStatus).toBe('low');
    expect(adapter.adapt({ ...minimal, isService: true }).stockStatus).toBe('service');
  });

  it('respeta el estado que manda la API si es válido, e ignora valores desconocidos', () => {
    expect(adapter.adapt({ ...minimal, stock: 30, stockStatus: 'low' }).stockStatus).toBe('low');
    expect(adapter.adapt({ ...minimal, stock: 30, stockStatus: 'raro' }).stockStatus).toBe('ok');
  });

  it('el stock de un producto con variantes es la suma de las variantes', () => {
    const p = adapter.adapt({
      ...minimal,
      stock: 999, // se ignora: manda la suma
      variants: [{ id: 'v1', name: 'Rayado', stock: 12 }, { id: 'v2', name: 'Liso', stock: null }],
    });
    expect(p.stock).toBe(12);
    expect(p.variants[1].stock).toBe(0);
  });

  it('un servicio no tiene stock ni variantes', () => {
    const p = adapter.adapt({ ...minimal, isService: true, stock: 5, variants: [{ id: 'v', name: 'x' }] });
    expect(p.stock).toBeNull();
    expect(p.variants).toEqual([]);
  });

  it('"se vende por" desconocido cae en unidad', () => {
    expect(adapter.adapt({ ...minimal, sellBy: 'kilo' }).sellBy).toBe('unit');
  });
});

describe('CategoryAdapter', () => {
  it('sin color ni redondeo usa los de respaldo', () => {
    expect(new CategoryAdapter().adapt({ id: 'c', name: 'Varios' })).toEqual({
      id: 'c', name: 'Varios', color: 'medium-gray', roundTo: 10,
    });
  });
});

describe('ProductRequestAdapter', () => {
  const adapter = new ProductRequestAdapter();
  const input = {
    name: '  Cuaderno ', brand: ' Rivadavia ', barcode: ' 779 ', categoryId: 'c', supplierId: null, costCents: 100, marginPct: 50,
    isService: false, sellBy: 'unit' as const, minStock: 3, tracksExpiration: false,
    variants: [{ id: 'v1', name: 'Rayado', stock: 12 }, { name: 'Liso' }],
  };

  it('limpia textos y manda las variantes sin el stock (el stock no se edita desde acá)', () => {
    expect(adapter.toRequest(input)).toMatchObject({
      name: 'Cuaderno',
      brand: 'Rivadavia',
      barcode: '779',
      variants: [{ id: 'v1', name: 'Rayado' }, { name: 'Liso' }],
    });
  });

  it('un servicio va sin variantes ni stock mínimo', () => {
    expect(adapter.toRequest({ ...input, isService: true })).toMatchObject({ variants: [], minStock: 0 });
  });
});
