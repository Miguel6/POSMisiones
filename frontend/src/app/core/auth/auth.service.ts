import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { LoginRequest, LoginResponse, LoginResult, Session, StaffUser } from './auth.models';

/**
 * Sesión del usuario de caja. Habla con /api/auth (mock-api en desarrollo, Kiosco.Api en prod).
 *
 * TODO(offline): cachear usuarios y hash del PIN en Dexie para ingresar sin internet.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);

  private readonly _session = signal<Session | null>(null);
  private readonly _users = signal<StaffUser[]>([]);
  private readonly _usersError = signal(false);

  readonly session = this._session.asReadonly();
  readonly isLoggedIn = computed(() => this._session() !== null);
  readonly token = computed(() => this._session()?.token ?? null);

  /** Usuarios habilitados para ingresar. */
  readonly users = this._users.asReadonly();
  readonly usersError = this._usersError.asReadonly();

  async loadUsers(): Promise<void> {
    try {
      this._users.set(await firstValueFrom(this.http.get<StaffUser[]>('/api/auth/users')));
      this._usersError.set(false);
    } catch {
      this._usersError.set(true);
    }
  }

  async login(req: LoginRequest): Promise<LoginResult> {
    try {
      const res = await firstValueFrom(this.http.post<LoginResponse>('/api/auth/login', req));
      this._session.set({
        user: res.user,
        token: res.token,
        expiresAt: res.expiresAt,
        register: req.register,
        shift: req.shift,
        startedAt: new Date().toISOString(),
      });
      return 'ok';
    } catch (err) {
      return err instanceof HttpErrorResponse && err.status === 401 ? 'invalid-pin' : 'error';
    }
  }

  logout(): void {
    this._session.set(null);
  }
}
