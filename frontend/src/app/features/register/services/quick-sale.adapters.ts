import { Injectable } from '@angular/core';
import { Adapter, RequestAdapter, adaptList } from '../../../core/api/adapter';

export const MAX_QUICK_SALE_SLOTS = 9;
export const MAX_QUICK_SALE_LABEL = 24;

/** Contrato de /api/quick-sale (GET, PUT, DELETE), tal cual. */
export interface QuickSaleSlotDto {
  productId: string;
  label?: string | null;
}

export interface QuickSaleConfigDto {
  items: QuickSaleSlotDto[] | null;
  /** true = el usuario no configuró los suyos y ve los del local. */
  isDefault?: boolean | null;
}

export interface QuickSaleRequestDto {
  items: { productId: string; label: string }[];
}

export interface QuickSaleSlot {
  productId: string;
  /** Texto corto del botón; vacío = usar el nombre del producto. */
  label: string;
}

export interface QuickSaleConfig {
  slots: QuickSaleSlot[];
  isDefault: boolean;
}

@Injectable({ providedIn: 'root' })
export class QuickSaleSlotAdapter implements Adapter<QuickSaleSlotDto, QuickSaleSlot> {
  adapt(dto: QuickSaleSlotDto): QuickSaleSlot {
    return { productId: dto.productId, label: dto.label?.trim() ?? '' };
  }
}

@Injectable({ providedIn: 'root' })
export class QuickSaleConfigAdapter implements Adapter<QuickSaleConfigDto, QuickSaleConfig> {
  private readonly slot = new QuickSaleSlotAdapter();

  adapt(dto: QuickSaleConfigDto): QuickSaleConfig {
    return {
      slots: adaptList(this.slot, dto.items).slice(0, MAX_QUICK_SALE_SLOTS),
      isDefault: dto.isDefault ?? false,
    };
  }
}

@Injectable({ providedIn: 'root' })
export class QuickSaleRequestAdapter implements RequestAdapter<QuickSaleSlot[], QuickSaleRequestDto> {
  toRequest(slots: QuickSaleSlot[]): QuickSaleRequestDto {
    return {
      items: slots.slice(0, MAX_QUICK_SALE_SLOTS).map((s) => ({
        productId: s.productId,
        label: s.label.trim().slice(0, MAX_QUICK_SALE_LABEL),
      })),
    };
  }
}
