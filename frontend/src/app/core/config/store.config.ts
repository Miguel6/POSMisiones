import { Shift } from '../auth/auth.models';

export interface ShiftOption {
  value: Shift;
  label: string;
  /** Hora local (0–23) en que empieza el turno; sirve para preseleccionarlo. */
  startHour: number;
}

export interface StoreInfo {
  name: string;
  logoLetter: string;
  tagline: string;
  location: string;
  timeZone: string;
  registers: number[];
  shifts: ShiftOption[];
}

/** Valores de respaldo si la API no responde al arrancar (por ejemplo, sin internet). */
export const DEFAULT_STORE: StoreInfo = {
  name: 'Kiosco',
  logoLetter: 'K',
  tagline: 'Kiosco y librería',
  location: '',
  timeZone: 'America/Argentina/Buenos_Aires',
  registers: [1],
  shifts: [
    { value: 'morning', label: 'Mañana', startHour: 6 },
    { value: 'afternoon', label: 'Tarde', startHour: 14 },
    { value: 'night', label: 'Noche', startHour: 20 },
  ],
};
