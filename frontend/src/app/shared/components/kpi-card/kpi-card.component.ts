import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type KpiTone = 'neutral' | 'warning' | 'danger' | 'ok';

/** Tarjeta con un número destacado: "Productos afectados · 24". */
@Component({
  selector: 'app-kpi-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'tone()' },
  template: `
    <div class="label">{{ label() }}</div>
    <div class="value">{{ value() }}</div>
    @if (hint()) {
      <div class="hint">{{ hint() }}</div>
    }
  `,
  styles: `
    :host {
      display: block;
      padding: 14px 18px;
      border-radius: 14px;
      background: #fff;
      box-shadow: 0 0 0 1px var(--light-gray-dark);
      font-variant-numeric: tabular-nums;
    }
    .label {
      font-size: 13px;
      font-weight: 700;
      color: var(--dark-gray);
    }
    .value {
      font-size: 30px;
      font-weight: 800;
      line-height: 1.2;
    }
    .hint {
      font-size: 12px;
      color: var(--dark-gray);
    }
    :host(.warning) {
      background: #fff1cc;
      box-shadow: none;
    }
    :host(.warning) .label,
    :host(.warning) .hint {
      color: var(--text-amber);
    }
    :host(.danger) {
      background: #fdecee;
      box-shadow: none;
    }
    :host(.danger) .label,
    :host(.danger) .hint {
      color: var(--text-red);
    }
    :host(.ok) {
      background: #e3f2d3;
      box-shadow: none;
    }
    :host(.ok) .label,
    :host(.ok) .hint {
      color: var(--text-green);
    }
  `,
})
export class KpiCardComponent {
  readonly label = input.required<string>();
  readonly value = input.required<string | number>();
  readonly hint = input<string>('');
  readonly tone = input<KpiTone>('neutral');
}
