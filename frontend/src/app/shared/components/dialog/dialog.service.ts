import { Injectable, inject, signal } from '@angular/core';
import { HotkeyService } from '../../../core/services/hotkey.service';
import { DialogBuilder } from './dialog-builder';
import { DialogConfig, OpenDialog } from './dialog.models';

/**
 * Modales de la app. Se dibujan en `<app-dialog-host />` (en `app.html`).
 * Mientras haya alguno abierto, los atajos de la pantalla de atrás quedan en pausa.
 */
@Injectable({ providedIn: 'root' })
export class DialogService {
  private readonly hotkeys = inject(HotkeyService);
  private readonly _open = signal<OpenDialog[]>([]);
  private nextId = 1;

  /** Modales abiertos, del de más abajo al de más arriba. */
  readonly open = this._open.asReadonly();

  /** Empieza a armar un modal. `T` es el tipo de lo que devuelven los botones. */
  create<T = boolean>(): DialogBuilder<T> {
    return new DialogBuilder<T>((config) => this.show(config));
  }

  private show<T>(config: DialogConfig<T>): Promise<T | undefined> {
    return new Promise<T | undefined>((resolve) => {
      const resume = this.hotkeys.suspend();
      const id = this.nextId++;
      const dialog: OpenDialog<T> = {
        id,
        config,
        close: (value) => {
          this._open.update((list) => list.filter((d) => d.id !== id));
          resume();
          resolve(value);
        },
      };
      this._open.update((list) => [...list, dialog as OpenDialog]);
    });
  }
}
