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
  private suspensions = 0;

  /**
   * Pausa todos los atajos (por ejemplo, mientras hay un modal abierto: el modal maneja
   * su propio teclado). Devuelve la función que la levanta. Admite pausas anidadas.
   */
  suspend(): () => void {
    this.suspensions++;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.suspensions--;
    };
  }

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
    if (this.suspensions > 0) return;
    const parts: string[] = [];
    if (e.ctrlKey || e.metaKey) parts.push('ctrl');
    if (e.altKey) parts.push('alt');
    if (e.shiftKey) parts.push('shift');
    parts.push(keyName(e));
    const list = this.handlers.get(parts.join('+'));
    if (!list?.length) return;
    e.preventDefault();
    // El último registrado (pantalla/diálogo más reciente) tiene prioridad.
    list[list.length - 1](e);
  }
}

/**
 * Nombre de la tecla. Con modificadores se usa la tecla física (`e.code`): en Mac,
 * Option+1 produce "¡" y Option+S "ß", pero el atajo tiene que ser "alt+1" / "alt+s".
 */
function keyName(e: KeyboardEvent): string {
  if (e.altKey || e.ctrlKey || e.metaKey) {
    const digit = /^(?:Digit|Numpad)(\d)$/.exec(e.code);
    if (digit) return digit[1];
    const letter = /^Key([A-Z])$/.exec(e.code);
    if (letter) return letter[1].toLowerCase();
  }
  return e.key.toLowerCase();
}
