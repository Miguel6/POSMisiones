import { Injectable } from '@angular/core';
import { Adapter, oneOf } from '../api/adapter';
import { Shift } from '../auth/auth.models';
import { DEFAULT_STORE, ShiftOption, StoreInfo } from './store.config';
import { StoreDto } from './store.dto';

const SHIFTS: readonly Shift[] = ['morning', 'afternoon', 'night'];

/** Lo que falte en la respuesta se completa con `DEFAULT_STORE`. */
@Injectable({ providedIn: 'root' })
export class StoreAdapter implements Adapter<StoreDto, StoreInfo> {
  adapt(dto: StoreDto): StoreInfo {
    const name = dto.name?.trim() || DEFAULT_STORE.name;
    const shifts: ShiftOption[] = (dto.shifts ?? [])
      .filter((s) => SHIFTS.includes(s.value as Shift))
      .map((s) => ({ value: oneOf(s.value, SHIFTS, 'morning'), label: s.label, startHour: s.startHour }));

    return {
      name,
      logoLetter: dto.logoLetter?.trim() || name.charAt(0).toUpperCase(),
      tagline: dto.tagline ?? DEFAULT_STORE.tagline,
      location: dto.location ?? DEFAULT_STORE.location,
      timeZone: dto.timeZone || DEFAULT_STORE.timeZone,
      registers: dto.registers?.length ? dto.registers : DEFAULT_STORE.registers,
      shifts: shifts.length ? shifts : DEFAULT_STORE.shifts,
    };
  }
}
