import { Injectable } from '@angular/core';
import { Adapter, RequestAdapter } from '../api/adapter';
import { LoginRequestDto, LoginResponseDto, StaffUserDto } from './auth.dto';
import { LoginRequest, LoginResponse, Role, StaffUser } from './auth.models';

@Injectable({ providedIn: 'root' })
export class StaffUserAdapter implements Adapter<StaffUserDto, StaffUser> {
  adapt(dto: StaffUserDto): StaffUser {
    return { id: dto.id, name: dto.name, role: toRole(dto.role) };
  }
}

@Injectable({ providedIn: 'root' })
export class LoginResponseAdapter implements Adapter<LoginResponseDto, LoginResponse> {
  private readonly users = new StaffUserAdapter();

  adapt(dto: LoginResponseDto): LoginResponse {
    return { token: dto.token, expiresAt: dto.expiresAt, user: this.users.adapt(dto.user) };
  }
}

@Injectable({ providedIn: 'root' })
export class LoginRequestAdapter implements RequestAdapter<LoginRequest, LoginRequestDto> {
  toRequest(req: LoginRequest): LoginRequestDto {
    return { userId: req.userId, pin: req.pin, register: req.register, shift: req.shift };
  }
}

/**
 * Roles de ASP.NET Identity. Acepta variantes de escritura ("Dueño", "Dueno", "Owner", "admin")
 * para no depender de cómo se cargaron en la base. Ante la duda, el rol con menos permisos.
 */
function toRole(role: string): Role {
  const r = role.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  return ['dueno', 'owner', 'admin', 'administrador'].includes(r) ? 'Dueño' : 'Cajero';
}
