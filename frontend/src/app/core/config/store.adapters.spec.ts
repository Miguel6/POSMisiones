import { StaffUserAdapter } from '../auth/auth.adapters';
import { StoreAdapter } from './store.adapters';
import { DEFAULT_STORE } from './store.config';

describe('StoreAdapter', () => {
  const adapter = new StoreAdapter();

  it('respuesta vacía → valores por defecto', () => {
    expect(adapter.adapt({})).toEqual(DEFAULT_STORE);
  });

  it('la letra del logo sale del nombre si no viene', () => {
    expect(adapter.adapt({ name: 'Palomar Kiosco' }).logoLetter).toBe('P');
  });

  it('descarta turnos desconocidos', () => {
    const s = adapter.adapt({ shifts: [{ value: 'madrugada', label: 'Madrugada', startHour: 2 }, { value: 'night', label: 'Noche', startHour: 20 }] });
    expect(s.shifts.map((x) => x.value)).toEqual(['night']);
  });
});

describe('StaffUserAdapter', () => {
  const adapter = new StaffUserAdapter();

  it('acepta variantes de escritura del rol dueño', () => {
    for (const role of ['Dueño', 'Dueno', 'owner', 'Admin']) {
      expect(adapter.adapt({ id: 'u', name: 'X', role }).role).toBe('Dueño');
    }
  });

  it('rol desconocido = el de menos permisos', () => {
    expect(adapter.adapt({ id: 'u', name: 'X', role: 'supervisor' }).role).toBe('Cajero');
  });
});
