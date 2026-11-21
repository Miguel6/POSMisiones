import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, inject } from '@angular/core';

export type HotkeyHandler = (event: KeyboardEvent) => void;

/**
 * Único listener global de teclado. Los componentes registran atajos con `register`
 * y se desregistran solos al destruirse (vía DestroyRef).
 */
@Injectable({ providedIn: 'root' })
export class HotkeyService {
  private readonly handlers = new Map<string, HotkeyHandler[]>();

  constructor() {
    inject(DOCUMENT).addEventListener('keydown', (e) => this.dispatch(e));
  }

  /** combo: 'F1', 'Escape', 'Ctrl+S', 'Alt+1', etc. */
  register(combo: string, handler: HotkeyHandler, destroyRef?: DestroyRef): () => void {
    const key = combo.toLowerCase();
    const list = this.handlers.get(key) ?? [];
    list.push(handler);
    this.handlers.set(key, list);
    const unregister = () => {
      const current = this.handlers.get(key) ?? [];
      this.handlers.set(key, current.filter((h) => h !== handler));
    };
    destroyRef?.onDestroy(unregister);
    return unregister;
  }

  private dispatch(e: KeyboardEvent): void {
    const parts: string[] = [];
    if (e.ctrlKey || e.metaKey) parts.push('ctrl');
    if (e.altKey) parts.push('alt');
    if (e.shiftKey) parts.push('shift');
    parts.push(e.key.toLowerCase());
    const list = this.handlers.get(parts.join('+'));
    if (!list?.length) return;
    e.preventDefault();
    // El último registrado (pantalla/diálogo más reciente) tiene prioridad.
    list[list.length - 1](e);
  }
}
