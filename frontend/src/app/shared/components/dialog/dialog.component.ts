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
    const ref: DialogRef = { close: (value?: unknown) => this.finish(value) };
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
    this.finish(value);
  }

  /** Esc: el navegador dispara "cancel". */
  protected onCancel(e: Event): void {
    e.preventDefault();
    if (this.config().dismissible) this.finish(this.config().dismissValue);
  }

  /** Clic en el fondo (el propio <dialog>, fuera de la caja). */
  protected onBackdrop(e: MouseEvent): void {
    if (e.target === this.el().nativeElement && this.config().dismissible) {
      this.finish(this.config().dismissValue);
    }
  }

  /**
   * Todo cierre pasa por acá. Primero se cierra el <dialog> nativo: así la página deja de estar
   * inerte en el acto y el navegador devuelve el foco a donde estaba antes de abrir (el lector,
   * en la Caja). Recién después se resuelve `open()`: si el código que esperaba hace `focus()`,
   * ya funciona. Si se resolviera antes, el <dialog> seguiría abierto hasta el próximo render
   * y ese `focus()` fallaría en silencio.
   */
  private finish(value: unknown): void {
    const el = this.el().nativeElement;
    if (el.open) el.close();
    this.dialog().close(value);
  }
}
