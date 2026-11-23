import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type BadgeTone = 'ok' | 'warning' | 'danger' | 'info' | 'neutral';

/** Etiqueta redondeada de estado. Colores con contraste AA sobre fondo claro. */
@Component({
  selector: 'app-status-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ng-content />`,
  host: { '[class]': 'tone()' },
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      padding: 3px 9px;
      border-radius: 999px;
      font-size: 13px;
      font-weight: 700;
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
    }
    :host(.ok) { background: #e3f2d3; color: var(--text-green); }
    :host(.warning) { background: #fff1cc; color: var(--text-amber); }
    :host(.danger) { background: #fdecee; color: var(--text-red); }
    :host(.info) { background: #e0ecfb; color: #1f4f8a; }
    :host(.neutral) { background: var(--light-gray-dark); color: var(--dark-gray-dark); }
  `,
})
export class StatusBadgeComponent {
  readonly tone = input<BadgeTone>('neutral');
}
