import { Injectable, signal } from '@angular/core';
import { liveQuery } from 'dexie';
import { db } from '../db/kiosco-db';

/**
 * Estado de conexión y ventas pendientes de sincronizar.
 * TODO (roadmap paso 4): enviar ventas pendientes a la API y bajar catálogo cada X minutos.
 */
@Injectable({ providedIn: 'root' })
export class SyncService {
  readonly online = signal(navigator.onLine);
  readonly pendientes = signal(0);

  constructor() {
    window.addEventListener('online', () => this.online.set(true));
    window.addEventListener('offline', () => this.online.set(false));
    liveQuery(() => db.ventas.where('estado').equals('pendiente').count()).subscribe((n) =>
      this.pendientes.set(n),
    );
  }
}
