import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  BulkPriceRequest,
  BulkPriceRequestAdapter,
  BulkPriceResponseAdapter,
  BulkPriceResponseDto,
  BulkPriceResult,
} from './pricing.adapters';

@Injectable({ providedIn: 'root' })
export class PricingApiService {
  private readonly http = inject(HttpClient);
  private readonly request = inject(BulkPriceRequestAdapter);
  private readonly response = inject(BulkPriceResponseAdapter);

  /** Aplica el aumento. La API recalcula todo (es la fuente de verdad) y deja el historial. */
  async bulkUpdate(req: BulkPriceRequest): Promise<BulkPriceResult> {
    const dto = await firstValueFrom(
      this.http.post<BulkPriceResponseDto>('/api/prices/bulk-update', this.request.toRequest(req)),
    );
    return this.response.adapt(dto);
  }
}
