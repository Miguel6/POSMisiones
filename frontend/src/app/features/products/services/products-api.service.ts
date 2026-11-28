import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ProductAdapter, ProductRequestAdapter } from '../../../core/catalog/catalog.adapters';
import { ProductDto } from '../../../core/catalog/catalog.dto';
import { Product, ProductInput } from '../products.models';

/**
 * Altas y cambios de productos. La lectura y la búsqueda van por CatalogService,
 * que tiene el catálogo en memoria.
 */
@Injectable({ providedIn: 'root' })
export class ProductsApiService {
  private readonly http = inject(HttpClient);
  private readonly request = inject(ProductRequestAdapter);
  private readonly response = inject(ProductAdapter);

  async save(id: string | null, input: ProductInput): Promise<Product> {
    const body = this.request.toRequest(input);
    const req = id
      ? this.http.put<ProductDto>(`/api/products/${id}`, body)
      : this.http.post<ProductDto>('/api/products', body);
    return this.response.adapt(await firstValueFrom(req));
  }
}
