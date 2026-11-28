import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Shift } from '../auth/auth.models';
import { StoreAdapter } from './store.adapters';
import { DEFAULT_STORE, StoreInfo } from './store.config';
import { StoreDto } from './store.dto';

/** Datos del local (nombre, cajas, turnos). Se cargan una vez al iniciar la app. */
@Injectable({ providedIn: 'root' })
export class StoreService {
  private readonly http = inject(HttpClient);
  private readonly adapter = inject(StoreAdapter);
  private readonly _info = signal<StoreInfo>(DEFAULT_STORE);

  readonly info = this._info.asReadonly();

  async load(): Promise<void> {
    try {
      const dto = await firstValueFrom(this.http.get<StoreDto>('/api/store'));
      this._info.set(this.adapter.adapt(dto));
    } catch (err) {
      // TODO(offline): leer la última copia guardada en Dexie.
      console.warn('No se pudo cargar /api/store; uso valores por defecto.', err);
    }
  }

  /** Turno que corresponde a la hora actual del local. */
  currentShift(now = new Date()): Shift {
    const { shifts, timeZone } = this._info();
    const hour = Number(
      now.toLocaleString('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone }),
    );
    const sorted = [...shifts].sort((a, b) => a.startHour - b.startHour);
    // El último turno que ya empezó; antes del primero, sigue el último (ej. noche hasta las 6).
    const current = sorted.filter((s) => s.startHour <= hour).at(-1) ?? sorted.at(-1);
    return current?.value ?? 'morning';
  }
}
