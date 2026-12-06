import { NgComponentOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  Injector,
  computed,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { DialogRef, DialogTone, OpenDialog } from './dialog.models';

const DEFAULT_ICONS: Record<DialogTone, string> = {
  neutral: '',
  info: 'pi-info-circle',
  success: 'pi-check-circle',
  warning: 'pi-exclamation-triangle',
  danger: 'pi-times-circle',
};

/** Un modal. Usa `<dialog>` nativo: foco atrapado, Esc y fondo bloqueado vienen del navegador. */
@Component({
  selector: 'app-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgComponentOutlet],
  templateUrl: './dialog.component.html',
  styleUrl: './dialog.component.scss',
})
export class DialogComponent {
  readonly dialog = input.required<OpenDialog>();

  protected readonly config = computed(() => this.dialog().config);
  protected readonly icon = computed(() => this.config().icon ?? DEFAULT_ICONS[this.config().tone]);
  protected readonly titleId = computed(() => `dialog-title-${this.dialog().id}`);
  protected readonly descId = computed(() => `dialog-desc-${this.dialog().id}`);

  private readonly injector = inject(Injector);

  /** Le da al componente de adentro un `DialogRef` para cerrar este modal. */
  protected readonly contentInjector = computed(() => {
    const dialog = this.dialog();
    const ref: DialogRef = { close: (value?: unknown) => dialog.close(value) };
    return Injector.create({ providers: [{ provide: DialogRef, useValue: ref }], parent: this.injector });
  });

  private readonly el = viewChild.required<ElementRef<HTMLDialogElement>>('el');

  constructor() {
    afterNextRender(() => {
      const el = this.el().nativeElement;
      el.showModal();
      // El botón marcado con autofocus recibe el foco (Enter lo activa).
      el.querySelector<HTMLButtonElement>('button[data-autofocus]')?.focus();
    });
  }

  protected choose(value: unknown): void {
    this.dialog().close(value);
  }

  /** Esc: el navegador dispara "cancel". */
  protected onCancel(e: Event): void {
    e.preventDefault();
    if (this.config().dismissible) this.dialog().close(this.config().dismissValue);
  }

  /** Clic en el fondo (el propio <dialog>, fuera de la caja). */
  protected onBackdrop(e: MouseEvent): void {
    if (e.target === this.el().nativeElement && this.config().dismissible) {
      this.dialog().close(this.config().dismissValue);
    }
  }
}
