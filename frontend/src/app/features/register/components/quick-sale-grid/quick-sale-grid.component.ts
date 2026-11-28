import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MoneyPipe } from '../../../../shared/pipes/money.pipe';
import { QuickSaleTile } from '../../services/quick-sale.service';

@Component({
  selector: 'app-quick-sale-grid',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MoneyPipe],
  template: `
    <div class="grid">
      @for (t of tiles(); track t.key) {
        <button
          type="button"
          class="tile"
          [style.--tint]="'var(--' + t.color + ')'"
          [attr.aria-keyshortcuts]="'Alt+' + t.key"
          (click)="tileSelect.emit(t)"
        >
          <span class="name">{{ t.label }}</span>
          <span class="foot">
            <span class="price">{{ t.product.priceCents | money: true }}</span>
            <span class="key">Alt {{ t.key }}</span>
          </span>
        </button>
      } @empty {
        <p class="empty">No hay botones configurados.</p>
      }
    </div>
  `,
  styles: `
    .grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;
    }
    .tile {
      min-height: 72px;
      padding: 10px 10px 8px;
      border: 0;
      border-radius: 10px;
      background: color-mix(in srgb, var(--tint) 25%, white);
      color: var(--text);
      font: inherit;
      text-align: left;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 4px;
      cursor: pointer;
    }
    .tile:hover {
      background: color-mix(in srgb, var(--tint) 40%, white);
    }
    .tile:active {
      transform: translateY(1px);
    }
    .tile:focus-visible {
      outline: 3px solid var(--blue-jeans-dark);
      outline-offset: 1px;
    }
    .name {
      font-size: 13px;
      font-weight: 700;
      line-height: 1.2;
    }
    .foot {
      display: flex;
      justify-content: space-between;
      align-items: center;
      width: 100%;
    }
    .price {
      font-size: 13px;
      font-weight: 600;
      color: var(--dark-gray-dark);
      font-variant-numeric: tabular-nums;
    }
    .key {
      padding: 1px 5px;
      border-radius: 4px;
      background: rgb(255 255 255 / 70%);
      font-size: 11px;
      font-weight: 700;
      color: var(--dark-gray-dark);
    }
    .empty {
      grid-column: 1 / -1;
      margin: 0;
      font-size: 13px;
      color: var(--dark-gray);
    }
  `,
})
export class QuickSaleGridComponent {
  readonly tiles = input.required<QuickSaleTile[]>();
  readonly tileSelect = output<QuickSaleTile>();
}
