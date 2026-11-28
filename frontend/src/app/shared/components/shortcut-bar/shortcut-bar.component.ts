import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export interface Shortcut {
  key: string;
  label: string;
}

/** Barra inferior con los atajos de la pantalla. El contenido proyectado va a la derecha. */
@Component({
  selector: 'app-shortcut-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul aria-label="Atajos de teclado">
      @for (s of shortcuts(); track s.key) {
        <li><kbd>{{ s.key }}</kbd> {{ s.label }}</li>
      }
    </ul>
    <div class="extra"><ng-content /></div>
  `,
  styles: `
    :host {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px 18px;
      padding: 10px 24px;
      background: #fff;
      border-top: 1px solid var(--light-gray-dark);
      font-size: 13px;
      color: var(--dark-gray-dark);
    }
    ul {
      display: flex;
      flex-wrap: wrap;
      gap: 6px 18px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    kbd {
      padding: 3px 7px;
      border-radius: 5px;
      background: var(--dark-gray-dark);
      color: #fff;
      font-family: inherit;
      font-size: 12px;
      font-weight: 700;
    }
    .extra {
      margin-left: auto;
      color: var(--dark-gray);
    }
  `,
})
export class ShortcutBarComponent {
  readonly shortcuts = input.required<Shortcut[]>();
}
