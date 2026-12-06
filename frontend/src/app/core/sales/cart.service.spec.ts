import { TestBed } from '@angular/core/testing';
import { NewCartLine } from './cart.models';
import { CartService } from './cart.service';

const coca: NewCartLine = {
  productId: 'p-001', variantId: null, name: 'Coca-Cola 500 ml', detail: '', color: 'aqua',
  unitPriceCents: 230_000, isService: false,
};
const alfajor: NewCartLine = { ...coca, productId: 'p-002', name: 'Alfajor', unitPriceCents: 110_000 };
const cuadernoRayado: NewCartLine = { ...coca, productId: 'p-003', variantId: 'v-1', name: 'Cuaderno rayado', unitPriceCents: 690_000 };
const cuadernoLiso: NewCartLine = { ...cuadernoRayado, variantId: 'v-3', name: 'Cuaderno liso' };

describe('CartService', () => {
  let cart: CartService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    cart = TestBed.inject(CartService);
  });

  it('empieza vacío y con un id de venta', () => {
    expect(cart.isEmpty()).toBe(true);
    expect(cart.sale().id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('suma al mismo producto en vez de repetir la línea', () => {
    cart.add(coca);
    cart.add(coca, 2);
    expect(cart.lines()).toHaveLength(1);
    expect(cart.lines()[0].qty).toBe(3);
  });

  it('cada variante es una línea distinta', () => {
    cart.add(cuadernoRayado);
    cart.add(cuadernoLiso);
    expect(cart.lines()).toHaveLength(2);
  });

  it('calcula total y unidades en centavos', () => {
    cart.add(coca, 2); // 4.600
    cart.add(alfajor, 3); // 3.300
    expect(cart.totalCents()).toBe(790_000);
    expect(cart.unitCount()).toBe(5);
  });

  it('resalta lo último agregado, aunque ya estuviera', () => {
    cart.add(coca);
    cart.add(alfajor);
    cart.add(coca);
    expect(cart.selectedLineId()).toBe('p-001:');
  });

  it('la cantidad no baja de 1', () => {
    const line = cart.add(coca);
    cart.changeQty(line.id, -5);
    expect(cart.lines()[0].qty).toBe(1);
  });

  it('al quitar resalta la siguiente línea', () => {
    cart.add(coca);
    const a = cart.add(alfajor);
    cart.add(cuadernoRayado);
    cart.remove(a.id);
    expect(cart.selectedLineId()).toBe('p-003:v-1');
  });

  it('pone en espera y retoma', () => {
    cart.add(coca);
    const saleId = cart.sale().id;
    expect(cart.hold()).toBe(true);
    expect(cart.isEmpty()).toBe(true);
    expect(cart.held()).toHaveLength(1);

    expect(cart.resume()).toBe(true);
    expect(cart.sale().id).toBe(saleId);
    expect(cart.held()).toHaveLength(0);
  });

  it('no retoma si hay una venta en curso', () => {
    cart.add(coca);
    cart.hold();
    cart.add(alfajor);
    expect(cart.resume()).toBe(false);
  });

  it('al poner en espera guarda la hora, y al retomar la saca', () => {
    cart.add(coca);
    cart.hold();
    expect(cart.held()[0].heldAt).toBeTruthy();
    cart.resume();
    expect(cart.sale().heldAt).toBeUndefined();
  });

  it('retoma la venta elegida, no siempre la última', () => {
    cart.add(coca);
    const first = cart.sale().id;
    cart.hold();
    cart.add(alfajor);
    cart.hold();
    expect(cart.resume(first)).toBe(true);
    expect(cart.lines()[0].productId).toBe('p-001');
    expect(cart.held()).toHaveLength(1);
  });

  it('descarta una venta en espera sin pagos', () => {
    cart.add(coca);
    const id = cart.sale().id;
    cart.hold();
    expect(cart.discardHeld(id)).toBe(true);
    expect(cart.held()).toHaveLength(0);
  });

  it('no descarta una venta en espera con pagos aprobados (no perder plata)', () => {
    cart.add(coca);
    cart.addPayment({ method: 'qr', amountCents: 230_000, status: 'approved' });
    const id = cart.sale().id;
    cart.hold();
    expect(cart.discardHeld(id)).toBe(false);
    expect(cart.held()).toHaveLength(1);
  });

  it('limpiar genera una venta nueva', () => {
    cart.add(coca);
    const before = cart.sale().id;
    cart.clear();
    expect(cart.isEmpty()).toBe(true);
    expect(cart.sale().id).not.toBe(before);
  });
});
