import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, signal, viewChild } from '@angular/core';

let nextId = 0;

/**
 * Ícono ⓘ con una ayuda flotante. Se abre al pasar el mouse, al enfocarlo con el teclado
 * o con un clic (pantallas táctiles); con clic queda fijo hasta otro clic, Esc o salir con el foco.
 *
 * ```html
 * <app-info-tip label="Cómo funciona el redondeo">Texto o HTML de la ayuda…</app-info-tip>
 * ```
 */
@Component({
  selector: 'app-info-tip',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(mouseenter)': 'place(); hovered.set(true)',
    '(mouseleave)': 'hovered.set(false)',
    '(focusout)': 'onFocusOut($event)',
    '(keydown.escape)': 'close()',
  },
  template: `
    <button
      type="button"
      class="icon"
      [attr.aria-label]="label()"
      [attr.aria-expanded]="open()"
      [attr.aria-describedby]="id"
      (click)="place(); pinned.set(!pinned())"
      (focus)="place(); focused.set(true)"
    >
      <i class="pi pi-info-circle" aria-hidden="true"></i>
    </button>
    <div
      #panel
      class="panel"
      role="tooltip"
      [id]="id"
      [class.open]="open()"
      [class.up]="up()"
      [class.end]="align() === 'end'"
    >
      <ng-content />
    </div>
  `,
  styles: `
    :host {
      position: relative;
      display: inline-flex;
      vertical-align: middle;
    }
    .icon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 24px;
      height: 24px;
      padding: 0;
      border: 0;
      border-radius: 50%;
      background: transparent;
      color: var(--text-blue);
      cursor: pointer;
    }
    .icon .pi {
      font-size: 15px;
    }
    .icon:hover,
    .icon[aria-expanded='true'] {
      background: #e0ecfb;
    }
    .icon:focus-visible {
      outline: 3px solid var(--blue-jeans-dark);
      outline-offset: 1px;
    }
    /* Oculto con visibility (no display) para que aria-describedby siga leyendo el texto. */
    .panel {
      position: absolute;
      z-index: 40;
      top: calc(100% + 8px);
      left: -12px;
      width: min(340px, 80vw);
      padding: 14px 16px;
      border-radius: 12px;
      background: #fff;
      box-shadow:
        0 0 0 1px var(--light-gray-dark),
        0 14px 32px rgb(43 48 56 / 22%);
      font-size: 13px;
      font-weight: 400;
      line-height: 1.5;
      letter-spacing: normal;
      text-transform: none;
      text-align: left;
      white-space: normal;
      color: var(--text);
      visibility: hidden;
      opacity: 0;
      transform: translateY(-4px);
      transition:
        opacity 120ms ease,
        transform 120ms ease,
        visibility 0s linear 120ms;
    }
    /* Alineada a la derecha del ícono (para íconos cerca del borde derecho). */
    .panel.end {
      left: auto;
      right: -12px;
    }
    /* Sin lugar abajo: se abre hacia arriba del ícono. */
    .panel.up {
      top: auto;
      bottom: calc(100% + 8px);
      transform: translateY(4px);
    }
    .panel.open {
      visibility: visible;
      opacity: 1;
      transform: none;
      transition:
        opacity 120ms ease,
        transform 120ms ease;
    }
    @media (prefers-reduced-motion: reduce) {
      .panel,
      .panel.open {
        transition: none;
      }
    }
  `,
})
export class InfoTipComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  /** Nombre del ícono para lectores de pantalla ("Cómo funciona el redondeo"). */
  readonly label = input('Más información');
  /** `start`: la ayuda se extiende hacia la derecha del ícono; `end`: hacia la izquierda. */
  readonly align = input<'start' | 'end'>('start');

  protected readonly id = `info-tip-${nextId++}`;
  protected readonly hovered = signal(false);
  protected readonly focused = signal(false);
  protected readonly pinned = signal(false);
  protected readonly open = computed(() => this.hovered() || this.focused() || this.pinned());
  /** true = se abre hacia arriba (no entra debajo del ícono). */
  protected readonly up = signal(false);
  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');

  /** Antes de abrir: si abajo no entra y arriba hay más lugar, se abre hacia arriba. */
  protected place(): void {
    if (this.open()) return;
    const icon = this.host.nativeElement.getBoundingClientRect();
    const height = this.panel().nativeElement.offsetHeight + 16;
    const below = window.innerHeight - icon.bottom;
    this.up.set(below < height && icon.top > below);
  }

  protected close(): void {
    this.hovered.set(false);
    this.focused.set(false);
    this.pinned.set(false);
  }

  /** Al salir con el foco (Tab o clic en otro lado) se cierra, aunque se haya abierto con clic. */
  protected onFocusOut(e: FocusEvent): void {
    if (!this.host.nativeElement.contains(e.relatedTarget as Node | null)) this.close();
  }
}
