import Dexie, { type EntityTable } from 'dexie';

export type EstadoSync = 'pendiente' | 'sincronizada' | 'error';

/** Venta guardada localmente hasta que la API la confirma. Montos en centavos. */
export interface VentaLocal {
  id: string; // GUID generado en el cliente (idempotencia)
  creadaEn: string; // ISO UTC
  totalCentavos: number;
  estado: EstadoSync;
  intentos: number;
  payload: unknown;
}

export interface ProductoLocal {
  id: string;
  codigoBarras: string;
  nombre: string;
  precioCentavos: number;
  stock: number | null; // null = servicio sin stock
  actualizadoEn: string;
}

export class KioscoDb extends Dexie {
  ventas!: EntityTable<VentaLocal, 'id'>;
  productos!: EntityTable<ProductoLocal, 'id'>;

  constructor() {
    super('kiosco');
    this.version(1).stores({
      ventas: 'id, estado, creadaEn',
      productos: 'id, &codigoBarras, nombre',
    });
  }
}

export const db = new KioscoDb();
