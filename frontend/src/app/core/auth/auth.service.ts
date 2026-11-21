import { Injectable, computed, signal } from '@angular/core';
import { LoginRequest, Session, StaffUser } from './auth.models';

/**
 * Sesión del usuario de caja.
 *
 * TODO(backend): hoy usa datos de prueba. Reemplazar por:
 *  - `users`: GET /api/auth/users (cacheado en Dexie para ingresar sin internet).
 *  - `login`: POST /api/auth/login → JWT; offline, validar el PIN contra el hash local.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly _session = signal<Session | null>(null);

  readonly session = this._session.asReadonly();
  readonly isLoggedIn = computed(() => this._session() !== null);

  /** Usuarios habilitados en esta PC. */
  readonly users = signal<StaffUser[]>([
    { id: 'u-lucia', name: 'Lucía', role: 'Cajero' },
    { id: 'u-tomas', name: 'Tomás', role: 'Cajero' },
    { id: 'u-owner', name: 'Dueño', role: 'Dueño' },
  ]).asReadonly();

  readonly registers = [1, 2] as const;

  async login(req: LoginRequest): Promise<boolean> {
    const user = this.users().find((u) => u.id === req.userId);
    // Mock: PIN de prueba 1234 para todos.
    if (!user || req.pin !== '1234') return false;
    this._session.set({
      user,
      register: req.register,
      shift: req.shift,
      startedAt: new Date().toISOString(),
    });
    return true;
  }

  logout(): void {
    this._session.set(null);
  }
}
