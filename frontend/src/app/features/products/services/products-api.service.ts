import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Product, ProductInput } from '../products.models';

/**
 * Altas y cambios de productos. La lectura y la búsqueda van por CatalogService,
 * que tiene el catálogo en memoria.
 */
@Injectable({ providedIn: 'root' })
export class ProductsApiService {
  private readonly http = inject(HttpClient);

  save(id: string | null, input: ProductInput): Promise<Product> {
    const req = id
      ? this.http.put<Product>(`/api/products/${id}`, input)
      : this.http.post<Product>('/api/products', input);
    return firstValueFrom(req);
  }
}
