/** Contrato de GET /api/store, tal cual. Todo es opcional: hay valores por defecto. */
export interface StoreDto {
  name?: string | null;
  logoLetter?: string | null;
  tagline?: string | null;
  location?: string | null;
  timeZone?: string | null;
  registers?: number[] | null;
  shifts?: { value: string; label: string; startHour: number }[] | null;
}
