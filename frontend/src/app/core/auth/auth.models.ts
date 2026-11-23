export type Role = 'Dueño' | 'Cajero';
export type Shift = 'morning' | 'afternoon' | 'night';

export interface StaffUser {
  id: string;
  name: string;
  role: Role;
}

export interface Session {
  user: StaffUser;
  token: string;
  expiresAt: string; // ISO UTC
  register: number;
  shift: Shift;
  startedAt: string; // ISO UTC
}

export interface LoginRequest {
  userId: string;
  pin: string;
  register: number;
  shift: Shift;
}

export interface LoginResponse {
  token: string;
  expiresAt: string;
  user: StaffUser;
}

export type LoginResult = 'ok' | 'invalid-pin' | 'error';
