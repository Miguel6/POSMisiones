import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnInit,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { CdkDrag, CdkDragDrop, CdkDragHandle, CdkDragPlaceholder, CdkDropList, moveItemInArray } from '@angular/cdk/drag-drop';
import { Product } from '../../../../core/catalog/catalog.models';
import { CatalogService } from '../../../../core/catalog/catalog.service';
import { MoneyPipe } from '../../../../shared/pipes/money.pipe';
import {
  MAX_QUICK_SALE_LABEL,
  MAX_QUICK_SALE_SLOTS,
  QuickSaleSlot,
} from '../../services/quick-sale.adapters';

const MAX_SUGGESTIONS = 6;

/**
 * Editor de los botones de venta rápida. Se muestra dentro de un modal (`addComponent`):
 * como el modal no escucha eventos del componente, avisa cada cambio con `onChange`.
 */
@Component({
  selector: 'app-quick-sale-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MoneyPipe, CdkDropList, CdkDrag, CdkDragHandle, CdkDragPlaceholder],
  templateUrl: './quick-sale-editor.component.html',
  styleUrl: './quick-sale-editor.component.scss',
})
export class QuickSaleEditorComponent implements OnInit {
  private readonly catalog = inject(CatalogService);

  readonly initial = input<QuickSaleSlot[]>([]);
  readonly onChange = input<(slots: QuickSaleSlot[]) => void>(() => {});

  protected readonly max = MAX_QUICK_SALE_SLOTS;
  protected readonly maxLabel = MAX_QUICK_SALE_LABEL;
  protected readonly draft = signal<QuickSaleSlot[]>([]);
  protected readonly search = signal('');
  protected readonly highlight = signal(0);

  protected readonly productById = this.catalog.productById;
  protected readonly colorOf = computed(
    () => new Map(this.catalog.categories().map((c) => [c.id, c.color])),
  );
  protected readonly full = computed(() => this.draft().length >= MAX_QUICK_SALE_SLOTS);

  /** Productos que coinciden con la búsqueda y todavía no están en la lista. */
  protected readonly suggestions = computed(() => {
    const text = this.search().trim();
    if (text.length < 2 || this.full()) return [];
    const used = new Set(this.draft().map((s) => s.productId));
    return this.catalog
      .search(text)
      .filter((p) => !used.has(p.id))
      .slice(0, MAX_SUGGESTIONS);
  });

  private readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');

  ngOnInit(): void {
    // Solo productos que existen: si alguno se dio de baja, desaparece de la lista.
    const byId = this.productById();
    this.draft.set(this.initial().filter((s) => byId.has(s.productId)).map((s) => ({ ...s })));
    setTimeout(() => this.searchInput()?.nativeElement.focus());
  }

  protected add(product: Product): void {
    if (this.full()) return;
    this.update((list) => [...list, { productId: product.id, label: '' }]);
    this.search.set('');
    this.highlight.set(0);
    this.searchInput()?.nativeElement.focus();
  }

  protected remove(index: number): void {
    this.update((list) => list.filter((_, i) => i !== index));
  }

  protected move(index: number, delta: number): void {
    const to = index + delta;
    this.update((list) => {
      if (to < 0 || to >= list.length) return list;
      const next = [...list];
      [next[index], next[to]] = [next[to], next[index]];
      return next;
    });
  }

  /** Soltar después de arrastrar con la agarradera. */
  protected drop(event: CdkDragDrop<QuickSaleSlot[]>): void {
    if (event.previousIndex === event.currentIndex) return;
    this.update((list) => {
      const next = [...list];
      moveItemInArray(next, event.previousIndex, event.currentIndex);
      return next;
    });
  }

  protected setLabel(index: number, label: string): void {
    this.update((list) => list.map((s, i) => (i === index ? { ...s, label } : s)));
  }

  protected onSearchKeydown(e: KeyboardEvent): void {
    const list = this.suggestions();
    if (!list.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const delta = e.key === 'ArrowDown' ? 1 : -1;
      this.highlight.update((i) => (i + delta + list.length) % list.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      this.add(list[this.highlight()] ?? list[0]);
    }
  }

  private update(fn: (list: QuickSaleSlot[]) => QuickSaleSlot[]): void {
    this.draft.update(fn);
    this.onChange()(this.draft());
  }
}
