export type Role = 'Dueño' | 'Cajero';
export type Shift = 'morning' | 'afternoon';

export interface StaffUser {
  id: string;
  name: string;
  role: Role;
}

export interface Session {
  user: StaffUser;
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
