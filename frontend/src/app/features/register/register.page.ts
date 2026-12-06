import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { Product, Variant } from '../../core/catalog/catalog.models';
import { CatalogService } from '../../core/catalog/catalog.service';
import { NewCartLine, Sale } from '../../core/sales/cart.models';
import { CartService } from '../../core/sales/cart.service';
import { methodInfo } from '../../core/sales/payment-methods';
import { HotkeyService } from '../../core/services/hotkey.service';
import { Shortcut, ShortcutBarComponent } from '../../shared/components/shortcut-bar/shortcut-bar.component';
import { DialogService } from '../../shared/components/dialog/dialog.service';
import { MoneyPipe } from '../../shared/pipes/money.pipe';
import { apiErrorMessage } from '../../shared/utils/api-error';
import { parseScanInput } from '../../shared/utils/scan-input';
import { CartTableComponent } from './components/cart-table/cart-table.component';
import { HeldSaleChoice, HeldSalesPickerComponent } from './components/held-sales-picker/held-sales-picker.component';
import { QuickSaleEditorComponent } from './components/quick-sale-editor/quick-sale-editor.component';
import { QuickSaleGridComponent } from './components/quick-sale-grid/quick-sale-grid.component';
import { QuickSaleService, QuickSaleTile } from './services/quick-sale.service';

/** Algo que espera confirmación antes de entrar al carrito. */
type Pending =
  | { kind: 'variant'; product: Product; qty: number }
  | { kind: 'no-stock'; product: Product; variant: Variant | null; qty: number; available: number };

const MAX_SUGGESTIONS = 8;

@Component({
  selector: 'app-register-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MoneyPipe, CartTableComponent, QuickSaleGridComponent, ShortcutBarComponent],
  templateUrl: './register.page.html',
  styleUrl: './register.page.scss',
})
export class RegisterPage {
  protected readonly cart = inject(CartService);
  private readonly catalog = inject(CatalogService);
  private readonly quickSale = inject(QuickSaleService);
  private readonly dialogs = inject(DialogService);
  private readonly auth = inject(AuthService);
  private readonly hotkeys = inject(HotkeyService);
  private readonly router = inject(Router);

  protected readonly text = signal('');
  protected readonly highlight = signal(0);
  protected readonly pending = signal<Pending | null>(null);
  protected readonly noStock = computed(() => {
    const p = this.pending();
    return p?.kind === 'no-stock' ? p : null;
  });
  protected readonly variantChoice = computed(() => {
    const p = this.pending();
    return p?.kind === 'variant' ? p : null;
  });
/** Aviso temporal: `error` en rojo (algo salió mal), `info` en azul (confirmación de una acción). */
  protected readonly flash = signal<{ text: string; tone: 'error' | 'info' } | null>(null);

  protected readonly tiles = this.quickSale.tiles;
  protected readonly quickSaleIsDefault = this.quickSale.isDefault;
  protected readonly catalogLoading = this.catalog.loading;
  protected readonly catalogError = this.catalog.error;

  private readonly parsed = computed(() => parseScanInput(this.text()));

  /** Sugerencias mientras se tipea un nombre (o un código parcial de 4+ dígitos). */
  protected readonly suggestions = computed(() => {
    const { text, isCode } = this.parsed();
    if (this.pending() || text.length < (isCode ? 4 : 2)) return [];
    return this.catalog.search(text).slice(0, MAX_SUGGESTIONS);
  });

  protected readonly categoryById = computed(
    () => new Map(this.catalog.categories().map((c) => [c.id, c])),
  );

  protected readonly shortcuts = computed<Shortcut[]>(() =>
    this.cart.isEmpty()
      ? [
          { key: 'F2', label: 'Buscar' },
          { key: 'F9', label: this.cart.held().length ? 'Retomar venta en espera' : 'Ventas en espera' },
          { key: 'Alt 1–9', label: 'Venta rápida' },
        ]
      : [
          { key: 'F1', label: 'Cobrar' },
          { key: 'F2', label: 'Buscar' },
          { key: 'F3', label: 'Cantidad' },
          { key: '+ / −', label: 'Sumar / restar' },
          { key: 'F8', label: 'Quitar ítem' },
          { key: 'F9', label: 'Poner en espera' },
          { key: 'Esc', label: 'Cancelar venta' },
        ],
  );

  private readonly scanner = viewChild.required<ElementRef<HTMLInputElement>>('scanner');
  private readonly cartTable = viewChild(CartTableComponent);
  private flashTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    const destroyRef = inject(DestroyRef);
    this.catalog.ensureLoaded();
    this.quickSale.ensureLoaded();

    afterNextRender(() => this.focusScanner());

    const on = (combo: string, fn: () => void) => this.hotkeys.register(combo, fn, destroyRef);
    on('F1', () => this.checkout());
    on('F2', () => this.focusScanner(true));
    on('F3', () => this.editQty());
    on('F8', () => this.removeSelected());
    on('F9', () => this.toggleHold());
    on('Escape', () => this.escape());
    for (let n = 1; n <= 9; n++) on(`Alt+${n}`, () => this.quickAdd(n));
  }

  // ---------- Lector / buscador ----------

  protected onInput(value: string): void {
    this.text.set(value);
    this.highlight.set(0);
    this.flash.set(null);
  }

  protected onKeydown(e: KeyboardEvent): void {
    const pending = this.pending();

    if (e.key === 'Enter') {
      e.preventDefault();
      this.submit();
      return;
    }

    // Variante: 1..9 elige.
    if (pending?.kind === 'variant' && /^[1-9]$/.test(e.key)) {
      e.preventDefault();
      const variant = pending.product.variants[Number(e.key) - 1];
      if (variant) this.chooseVariant(variant);
      return;
    }

    const suggestions = this.suggestions();
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const delta = e.key === 'ArrowDown' ? 1 : -1;
      if (suggestions.length) {
        this.highlight.update((i) => (i + delta + suggestions.length) % suggestions.length);
      } else {
        this.cart.moveSelection(delta);
      }
      return;
    }

    // Con el campo vacío, + y − cambian la cantidad de la línea resaltada.
    if (!this.text() && (e.key === '+' || e.key === '-')) {
      e.preventDefault();
      const id = this.cart.selectedLineId();
      if (id) this.cart.changeQty(id, e.key === '+' ? 1 : -1);
    }
  }

  /** El lector tiene que quedar siempre enfocado: si el foco se va a "ningún lado", vuelve. */
  protected onScannerBlur(e: FocusEvent): void {
    if (!e.relatedTarget) setTimeout(() => this.focusScanner());
  }

  private submit(): void {
    const pending = this.pending();
    if (pending?.kind === 'no-stock') {
      this.confirmNoStock();
      return;
    }
    if (pending) return;

    const { qty, text, isCode } = this.parsed();
    if (!text) return;

    if (isCode) {
      const product = this.catalog.findByBarcode(text);
      if (product) {
        this.addProduct(product, qty);
        return;
      }
    }

    const suggestion = this.suggestions()[this.highlight()];
    if (suggestion) {
      this.addProduct(suggestion, qty);
      return;
    }

    this.showFlash(
      isCode ? `No encontramos el código ${text}.` : `No hay productos que coincidan con "${text}".`,
    );
    this.scanner().nativeElement.select();
  }

  protected pickSuggestion(product: Product): void {
    this.addProduct(product, this.parsed().qty);
    this.focusScanner();
  }

  // ---------- Agregar al carrito ----------

  private addProduct(product: Product, qty: number): void {
    if (!product.isService && product.variants.length) {
      this.pending.set({ kind: 'variant', product, qty });
      this.text.set('');
      return;
    }
    this.tryAdd(product, null, qty);
  }

  protected chooseVariant(variant: Variant): void {
    const pending = this.pending();
    if (pending?.kind !== 'variant') return;
    this.pending.set(null);
    this.tryAdd(pending.product, variant, pending.qty);
    this.focusScanner();
  }

  /** Avisa si no alcanza el stock; si alcanza (o es servicio), agrega directo. */
  private tryAdd(product: Product, variant: Variant | null, qty: number): void {
    const stock = product.isService ? null : variant ? (variant.stock ?? 0) : (product.stock ?? 0);
    if (stock !== null) {
      const available = stock - this.cart.qtyInCart(product.id, variant?.id ?? null);
      if (qty > available) {
        this.pending.set({ kind: 'no-stock', product, variant, qty, available });
        this.text.set('');
        return;
      }
    }
    this.cart.add(this.lineFor(product, variant), qty);
    this.text.set('');
    this.flash.set(null);
  }

  protected confirmNoStock(): void {
    const pending = this.pending();
    if (pending?.kind !== 'no-stock') return;
    this.pending.set(null);
    this.cart.add(this.lineFor(pending.product, pending.variant), pending.qty);
    this.focusScanner();
  }

  protected cancelPending(): void {
    this.pending.set(null);
    this.focusScanner();
  }

  protected quickAdd(key: number): void {
    const tile = this.tiles().find((t) => t.key === key);
    if (tile) this.addTile(tile);
  }

  protected addTile(tile: QuickSaleTile): void {
    this.pending.set(null);
    this.addProduct(tile.product, 1);
    this.focusScanner();
  }

  private lineFor(product: Product, variant: Variant | null): NewCartLine {
    const category = this.categoryById().get(product.categoryId);
    const code = product.isService ? 'Servicio' : product.barcode || 'Sin código';
    return {
      productId: product.id,
      variantId: variant?.id ?? null,
      name: variant ? `${product.name} · ${variant.name}` : product.name,
      detail: [category?.name, code].filter(Boolean).join(' · '),
      color: category?.color ?? 'medium-gray',
      unitPriceCents: product.priceCents,
      isService: product.isService,
    };
  }

  // ---------- Acciones de teclado ----------

  protected checkout(): void {
    if (this.cart.isEmpty() || this.pending()) return;
    this.router.navigateByUrl('/checkout');
  }

  private editQty(): void {
    const id = this.cart.selectedLineId();
    if (id) this.cartTable()?.focusQty(id);
  }

  private removeSelected(): void {
    const id = this.cart.selectedLineId();
    if (id) this.cart.remove(id);
    this.focusScanner();
  }

  /** F9: con productos, pone la venta en espera; con la caja vacía, abre la lista para retomar. */
  protected toggleHold(): void {
    if (this.cart.isEmpty()) {
      if (this.cart.held().length) this.openHeldSales();
      else this.showFlash('No hay ventas en espera.', 'info');
    } else {
      this.cart.hold();
      this.showFlash('Venta puesta en espera. F9 para retomarla.', 'info');
    }
    this.focusScanner();
  }

  /** Esc: cierra lo que esté abierto; si no hay nada, cancela la venta. */
  private escape(): void {
    if (document.activeElement !== this.scanner().nativeElement) {
      this.focusScanner();
    } else if (this.pending()) {
      this.cancelPending();
    } else if (this.text()) {
      this.text.set('');
    } else if (!this.cart.isEmpty()) {
      this.cancelSale();
    }
  }

  /** Esc con productos: vaciar la venta en curso, previa confirmación. */
  private async cancelSale(): Promise<void> {
    const ok = await this.confirmDropSale(this.cart.sale(), {
      title: '¿Cancelar la venta en curso?',
      description: 'Se vacía el carrito. No se registra ninguna venta.',
      confirmLabel: 'Cancelar venta',
    });
    if (ok) {
      this.cart.clear();
      this.showFlash('Venta cancelada.', 'info');
    }
    this.focusScanner();
  }

  protected focusScanner(select = false): void {
    const input = this.scanner().nativeElement;
    input.focus();
    if (select) input.select();
  }

  /** Lista de ventas en espera: retomar una o descartarla (con confirmación). */
  protected async openHeldSales(): Promise<void> {
    while (this.cart.held().length) {
      const sales = [...this.cart.held()].reverse(); // la más reciente primero
      const choice = await this.dialogs
        .create<HeldSaleChoice>()
        .addTitle(sales.length === 1 ? '1 venta en espera' : `${sales.length} ventas en espera`)
        .addDescription('Elegí con el número, o con ↑ ↓ y Enter. La más reciente está primero.')
        .setTone('info')
        .setIcon('pi-clock')
        .setSize('lg')
        .addComponent(HeldSalesPickerComponent, { sales })
        .addCancel('Cerrar')
        .open();

      if (!choice) break;
      if (choice.action === 'resume') {
        this.cart.resume(choice.saleId);
        this.flash.set(null);
        break;
      }
      // Descartar: confirmar y volver a mostrar la lista con las que queden.
      const sale = sales.find((s) => s.id === choice.saleId);
      const ok =
        sale &&
        (await this.confirmDropSale(sale, {
          title: '¿Descartar la venta en espera?',
          description: 'Se pierde lo que tenía cargado. No se registra ninguna venta.',
          confirmLabel: 'Descartar',
        }));
      if (sale && ok) {
        this.cart.discardHeld(sale.id);
        this.showFlash('Venta en espera descartada.', 'info');
      }
    }
    this.focusScanner();
  }

  /**
   * Confirmación para tirar una venta sin registrarla (cancelar la actual o descartar una en espera).
   * Muestra qué se pierde y, si había pagos cargados, los lista para que el cajero los devuelva.
   * El foco queda en "Volver": un Enter apurado (o el lector) no borra nada.
   */
  private confirmDropSale(
    sale: Sale,
    text: { title: string; description: string; confirmLabel: string },
  ): Promise<boolean | undefined> {
    const money = new MoneyPipe();
    const total = sale.lines.reduce((s, l) => s + l.unitPriceCents * l.qty, 0);
    const units = sale.lines.reduce((s, l) => s + l.qty, 0);
    const payments = sale.payments.filter((p) => p.status === 'approved');

    const dialog = this.dialogs
      .create<boolean>()
      .addTitle(text.title)
      .addDescription(
        payments.length
          ? `${text.description} Tenía pagos cargados: si ya se cobraron, hay que devolvérselos al cliente.`
          : text.description,
      )
      .setTone('danger')
      .setIcon('pi-trash')
      .setSize('sm')
      .addDetail('Productos', `${units} ${units === 1 ? 'unidad' : 'unidades'}`);

    for (const p of payments) {
      const label = p.method === 'cash' ? 'Efectivo recibido' : methodInfo(p.method).label;
      dialog.addDetail(label, money.transform(p.amountCents));
    }

    return dialog
      .addDetail('Total', money.transform(total), { strong: true })
      .addAction({ label: 'Volver', value: false, variant: 'secondary', hint: 'Esc', autofocus: true })
      .addAction({ label: text.confirmLabel, value: true, variant: 'danger' })
      .setDismissible(true, false)
      .open();
  }

  /** "Editar" venta rápida: cada usuario configura sus propios botones. */
  protected async editQuickSale(): Promise<void> {
    let draft = this.quickSale.slots();
    const name = this.auth.session()?.user.name ?? '';
    const dialog = this.dialogs
      .create<'save' | 'reset'>()
      .addTitle(`Venta rápida de ${name}`)
      .addDescription(
        'Elegí hasta 9 productos para Alt+1 … Alt+9. Solo cambia tus botones: los demás usuarios tienen los suyos.',
      )
      .setTone('info')
      .setIcon('pi-th-large')
      .setSize('lg')
      .addComponent(QuickSaleEditorComponent, {
        initial: draft,
        onChange: (slots: typeof draft) => (draft = slots),
      });
    if (!this.quickSaleIsDefault()) {
      dialog.addAction({ label: 'Restaurar predeterminados', value: 'reset', variant: 'ghost' });
    }
    const choice = await dialog
      .addCancel()
      .addAction({ label: 'Guardar', value: 'save', variant: 'primary' })
      .open();

    try {
      if (choice === 'save') {
        await this.quickSale.save(draft);
        this.showFlash('Venta rápida guardada.', 'info');
      } else if (choice === 'reset') {
        await this.quickSale.reset();
        this.showFlash('Volviste a la venta rápida predeterminada.', 'info');
      }
    } catch (err) {
      this.showFlash(`No se pudo guardar: ${apiErrorMessage(err)}`);
    }
    this.focusScanner();
  }

  private showFlash(text: string, tone: 'error' | 'info' = 'error'): void {
    clearTimeout(this.flashTimer);
    this.flash.set({ text, tone });
    this.flashTimer = setTimeout(() => this.flash.set(null), 4000);
  }
}
