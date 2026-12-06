import { QuickSaleConfigAdapter, QuickSaleRequestAdapter } from './quick-sale.adapters';

describe('QuickSaleConfigAdapter', () => {
  const adapter = new QuickSaleConfigAdapter();

  it('adapta la configuración del usuario', () => {
    expect(adapter.adapt({ items: [{ productId: 'p-1', label: ' Coca ' }], isDefault: false })).toEqual({
      slots: [{ productId: 'p-1', label: 'Coca' }],
      isDefault: false,
    });
  });

  it('sin items ni isDefault: lista vacía y no predeterminada', () => {
    expect(adapter.adapt({ items: null })).toEqual({ slots: [], isDefault: false });
  });

  it('nunca más de 9 botones', () => {
    const items = Array.from({ length: 12 }, (_, i) => ({ productId: `p-${i}` }));
    expect(adapter.adapt({ items }).slots).toHaveLength(9);
  });
});

describe('QuickSaleRequestAdapter', () => {
  it('recorta textos largos y espacios', () => {
    const dto = new QuickSaleRequestAdapter().toRequest([{ productId: 'p-1', label: '  ' + 'x'.repeat(40) }]);
    expect(dto.items[0].label).toHaveLength(24);
  });
});
