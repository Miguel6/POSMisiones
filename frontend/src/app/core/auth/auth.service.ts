import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { adaptList } from '../api/adapter';
import { LoginRequestAdapter, LoginResponseAdapter, StaffUserAdapter } from './auth.adapters';
import { LoginResponseDto, StaffUserDto } from './auth.dto';
import { LoginRequest, LoginResult, Session, StaffUser } from './auth.models';

const STORAGE_KEY = 'kiosco.session';

/**
 * Sesión del usuario de caja. Habla con /api/auth (mock-api en desarrollo, Kiosco.Api en prod).
 * La sesión se guarda en sessionStorage: sobrevive a un F5 pero no a cerrar el navegador.
 *
 * TODO(offline): cachear usuarios y hash del PIN en Dexie para ingresar sin internet.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly userAdapter = inject(StaffUserAdapter);
  private readonly loginResponse = inject(LoginResponseAdapter);
  private readonly loginRequest = inject(LoginRequestAdapter);

  private readonly _session = signal<Session | null>(restoreSession());
  private readonly _users = signal<StaffUser[]>([]);
  private readonly _usersError = signal(false);

  readonly session = this._session.asReadonly();
  readonly isLoggedIn = computed(() => this._session() !== null);
  readonly token = computed(() => this._session()?.token ?? null);
  readonly isOwner = computed(() => this._session()?.user.role === 'Dueño');

  constructor() {
    effect(() => persistSession(this._session()));
  }

  /** Usuarios habilitados para ingresar. */
  readonly users = this._users.asReadonly();
  readonly usersError = this._usersError.asReadonly();

  async loadUsers(): Promise<void> {
    try {
      const dtos = await firstValueFrom(this.http.get<StaffUserDto[]>('/api/auth/users'));
      this._users.set(adaptList(this.userAdapter, dtos));
      this._usersError.set(false);
    } catch {
      this._usersError.set(true);
    }
  }

  async login(req: LoginRequest): Promise<LoginResult> {
    try {
      const dto = await firstValueFrom(
        this.http.post<LoginResponseDto>('/api/auth/login', this.loginRequest.toRequest(req)),
      );
      const res = this.loginResponse.adapt(dto);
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

function restoreSession(): Session | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    const session = raw ? (JSON.parse(raw) as Session) : null;
    return session && new Date(session.expiresAt) > new Date() ? session : null;
  } catch {
    return null;
  }
}

function persistSession(session: Session | null): void {
  try {
    if (session) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    else sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Almacenamiento no disponible (modo privado): la sesión vive solo en memoria.
  }
}
