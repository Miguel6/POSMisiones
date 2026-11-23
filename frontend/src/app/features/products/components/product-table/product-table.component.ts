import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { BadgeTone, StatusBadgeComponent } from '../../../../shared/components/status-badge/status-badge.component';
import { MoneyPipe } from '../../../../shared/pipes/money.pipe';
import { Category, Product, Supplier } from '../../products.models';

@Component({
  selector: 'app-product-table',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MoneyPipe, StatusBadgeComponent],
  templateUrl: './product-table.component.html',
  styleUrl: './product-table.component.scss',
})
export class ProductTableComponent {
  readonly products = input.required<Product[]>();
  readonly categories = input.required<Category[]>();
  readonly suppliers = input.required<Supplier[]>();
  readonly selectedId = input<string | null>(null);
  readonly loading = input(false);
  readonly productSelect = output<Product>();

  protected readonly categoryById = computed(
    () => new Map(this.categories().map((c) => [c.id, c])),
  );
  protected readonly supplierById = computed(
    () => new Map(this.suppliers().map((s) => [s.id, s.name])),
  );

  protected subtitle(p: Product): string {
    if (p.isService) return 'Servicio · sin stock';
    const variants = p.variants.length;
    const parts = [p.barcode || 'Sin código'];
    if (variants) parts.push(variants === 1 ? '1 variante' : `${variants} variantes`);
    return parts.join(' · ');
  }

  protected stockBadge(p: Product): { tone: BadgeTone; text: string } {
    switch (p.stockStatus) {
      case 'service':
        return { tone: 'neutral', text: 'Servicio' };
      case 'out':
        return { tone: 'danger', text: 'Sin stock' };
      case 'low':
        return { tone: 'warning', text: `${p.stock} · bajo` };
      default:
        return { tone: 'ok', text: `${p.stock} u.` };
    }
  }
}
