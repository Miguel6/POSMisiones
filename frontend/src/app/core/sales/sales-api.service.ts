import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  QrCharge,
  QrChargeAdapter,
  SaleDraft,
  SaleRequestAdapter,
  SaleResponseAdapter,
  SaleResult,
} from './sales.adapters';
import { QrChargeDto, SaleResponseDto } from './sales.dto';

export type { QrCharge, SaleDraft, SaleResult } from './sales.adapters';

@Injectable({ providedIn: 'root' })
export class SalesApiService {
  private readonly http = inject(HttpClient);
  private readonly saleRequest = inject(SaleRequestAdapter);
  private readonly saleResponse = inject(SaleResponseAdapter);
  private readonly qrAdapter = inject(QrChargeAdapter);

  /** Idempotente: si la venta ya existe, la API responde "exists" y no la duplica. */
  async submit(draft: SaleDraft): Promise<SaleResult> {
    const dto = await firstValueFrom(
      this.http.post<SaleResponseDto>('/api/sales', this.saleRequest.toRequest(draft)),
    );
    return this.saleResponse.adapt(dto);
  }

  async createQr(saleId: string, amountCents: number): Promise<QrCharge> {
    const dto = await firstValueFrom(this.http.post<QrChargeDto>('/api/payments/qr', { saleId, amountCents }));
    return this.qrAdapter.adapt(dto);
  }

  async getQr(id: string): Promise<QrCharge> {
    return this.qrAdapter.adapt(await firstValueFrom(this.http.get<QrChargeDto>(`/api/payments/qr/${id}`)));
  }

  /** Solo desarrollo: fuerza el resultado del QR en el mock. */
  async simulateQr(id: string, status: 'approved' | 'rejected'): Promise<QrCharge> {
    const dto = await firstValueFrom(
      this.http.post<QrChargeDto>(`/api/payments/qr/${id}/simulate`, { status }),
    );
    return this.qrAdapter.adapt(dto);
  }
}
