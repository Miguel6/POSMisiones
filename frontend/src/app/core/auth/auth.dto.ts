/** Contrato de /api/auth, tal cual lo manda y recibe la API. */

export interface StaffUserDto {
  id: string;
  name: string;
  role: string;
}

export interface LoginRequestDto {
  userId: string;
  pin: string;
  register: number;
  shift: string;
}

export interface LoginResponseDto {
  token: string;
  expiresAt: string;
  user: StaffUserDto;
}
