import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DialogComponent } from './dialog.component';
import { DialogService } from './dialog.service';

/** Dibuja los modales abiertos. Va una sola vez, en `app.html`. */
@Component({
  selector: 'app-dialog-host',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DialogComponent],
  template: `
    @for (d of dialogs.open(); track d.id) {
      <app-dialog [dialog]="d" />
    }
  `,
})
export class DialogHostComponent {
  protected readonly dialogs = inject(DialogService);
}
