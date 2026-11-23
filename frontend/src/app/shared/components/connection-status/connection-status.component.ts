import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { SyncService } from '../../../core/services/sync.service';

/** Píldora con el estado de conexión y las ventas pendientes de sincronizar. */
@Component({
  selector: 'app-connection-status',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span role="status" [class.offline]="!sync.online()">{{ label() }}</span>`,
  styles: `
    span {
      display: inline-block;
      padding: 6px 12px;
      border-radius: 999px;
      background: var(--grass);
      color: #1f2329;
      font-size: 13px;
      font-weight: 600;
      white-space: nowrap;
    }
    span.offline {
      background: var(--sunflower);
    }
  `,
})
export class ConnectionStatusComponent {
  protected readonly sync = inject(SyncService);

  protected readonly label = computed(() => {
    const pending = this.sync.pendientes();
    const pendingText = pending === 1 ? '1 venta pendiente' : `${pending} ventas pendientes`;
    if (!this.sync.online()) return `Sin conexión · ${pendingText}`;
    return pending ? `En línea · ${pendingText}` : 'En línea · sincronizado';
  });
}
