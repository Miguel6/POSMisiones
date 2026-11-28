import { Injectable } from '@angular/core';
import { Adapter } from '../../../core/api/adapter';

/** Contrato de GET /api/quick-sale, tal cual. */
export interface QuickSaleSlotDto {
  productId: string;
  label?: string | null;
}

export interface QuickSaleSlot {
  productId: string;
  /** Texto corto del botón; vacío = usar el nombre del producto. */
  label: string;
}

@Injectable({ providedIn: 'root' })
export class QuickSaleSlotAdapter implements Adapter<QuickSaleSlotDto, QuickSaleSlot> {
  adapt(dto: QuickSaleSlotDto): QuickSaleSlot {
    return { productId: dto.productId, label: dto.label?.trim() ?? '' };
  }
}
