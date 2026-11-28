import { Type } from '@angular/core';
import {
  DialogAction,
  DialogActionVariant,
  DialogConfig,
  DialogSize,
  DialogTone,
} from './dialog.models';

/**
 * Arma un modal paso a paso. Cada método devuelve el mismo builder, así se encadenan:
 *
 * ```ts
 * const ok = await dialogs.create<boolean>()
 *   .addTitle('¿Anular la venta?')
 *   .addDescription('Se genera una operación inversa.')
 *   .setTone('danger')
 *   .addCancel()
 *   .addAction({ label: 'Anular', value: true, variant: 'danger', autofocus: true })
 *   .open();
 * ```
 *
 * `open()` devuelve una Promise con el `value` del botón tocado,
 * o `dismissValue` (por defecto `undefined`) si se cerró con Esc o clic afuera.
 */
export class DialogBuilder<T = boolean> {
  private readonly config: DialogConfig<T> = {
    tone: 'neutral',
    details: [],
    actions: [],
    dismissible: true,
    size: 'md',
  };

  constructor(private readonly opener: (config: DialogConfig<T>) => Promise<T | undefined>) {}

  addTitle(title: string): this {
    this.config.title = title;
    return this;
  }

  addDescription(description: string): this {
    this.config.description = description;
    return this;
  }

  /** Color del ícono y del dato destacado. */
  setTone(tone: DialogTone): this {
    this.config.tone = tone;
    return this;
  }

  /** Clase de PrimeIcons (ej.: 'pi-receipt'). Sin ícono: `setIcon(null)`. */
  setIcon(icon: string | null): this {
    this.config.icon = icon ?? '';
    return this;
  }

  setSize(size: DialogSize): this {
    this.config.size = size;
    return this;
  }

  /** Fila "etiqueta … valor". Se pueden agregar varias. */
  addDetail(label: string, value: string, options: { strong?: boolean } = {}): this {
    this.config.details.push({ label, value, strong: options.strong });
    return this;
  }

  /** Dato en grande, por ejemplo el vuelto. */
  addHighlight(label: string, value: string, tone: DialogTone = 'warning'): this {
    this.config.highlight = { label, value, tone };
    return this;
  }

  /** Componente propio dentro del modal (entre la descripción y los botones). */
  addComponent(component: Type<unknown>, inputs?: Record<string, unknown>): this {
    this.config.content = { component, inputs };
    return this;
  }

  addAction(action: DialogAction<T>): this {
    this.config.actions.push(action);
    return this;
  }

  /** Atajo para el botón que cierra sin hacer nada (devuelve `dismissValue`). */
  addCancel(label = 'Cancelar', variant: DialogActionVariant = 'secondary'): this {
    return this.addAction({ label, value: this.config.dismissValue as T, variant, hint: 'Esc' });
  }

  /**
   * Si Esc o el clic afuera cierran el modal, y qué devuelve en ese caso.
   * `setDismissible(false)` obliga a elegir un botón.
   */
  setDismissible(dismissible: boolean, dismissValue?: T): this {
    this.config.dismissible = dismissible;
    this.config.dismissValue = dismissValue;
    for (const a of this.config.actions) if (a.hint === 'Esc') a.value = dismissValue as T;
    return this;
  }

  open(): Promise<T | undefined> {
    if (!this.config.actions.length) this.addAction({ label: 'Aceptar', value: true as T, variant: 'primary', autofocus: true });
    return this.opener(this.config);
  }
}
