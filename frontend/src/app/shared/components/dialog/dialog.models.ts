import { Type } from '@angular/core';

export type DialogTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';
export type DialogSize = 'sm' | 'md' | 'lg';
export type DialogActionVariant = 'primary' | 'secondary' | 'danger' | 'ghost';

export interface DialogAction<T> {
  label: string;
  /** Lo que devuelve `open()` al tocar este botón. */
  value: T;
  variant?: DialogActionVariant;
  /** Tecla que se muestra en el botón ("Enter", "Esc"). Solo visual. */
  hint?: string;
  /** Recibe el foco al abrir: Enter lo activa. */
  autofocus?: boolean;
}

/** Fila "etiqueta … valor" (ej.: "Débito … $ 1.600,00"). */
export interface DialogDetail {
  label: string;
  value: string;
  strong?: boolean;
}

/** Dato destacado en grande (ej.: el vuelto). */
export interface DialogHighlight {
  label: string;
  value: string;
  tone: DialogTone;
}

/** Componente propio dentro del modal, con sus inputs. */
export interface DialogContent {
  component: Type<unknown>;
  inputs?: Record<string, unknown>;
}

export interface DialogConfig<T> {
  title?: string;
  description?: string;
  tone: DialogTone;
  /** Clase de PrimeIcons sin "pi " (ej.: 'pi-check-circle'). Por defecto, según el tono. */
  icon?: string;
  details: DialogDetail[];
  highlight?: DialogHighlight;
  content?: DialogContent;
  actions: DialogAction<T>[];
  /** Esc o clic afuera cierran el modal (devuelve `dismissValue`). */
  dismissible: boolean;
  dismissValue?: T;
  size: DialogSize;
}

/**
 * Lo inyecta un componente puesto con `addComponent()` para cerrar el modal desde adentro
 * y devolver un valor a quien llamó `open()`:
 *
 * ```ts
 * private readonly dialogRef = inject(DialogRef<string>);
 * elegir(id: string) { this.dialogRef.close(id); }
 * ```
 */
export abstract class DialogRef<T = unknown> {
  abstract close(value?: T): void;
}

/** Un modal abierto: su configuración y cómo resolverlo. */
export interface OpenDialog<T = unknown> {
  id: number;
  config: DialogConfig<T>;
  close: (value: T | undefined) => void;
}
