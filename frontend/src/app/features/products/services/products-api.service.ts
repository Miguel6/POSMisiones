import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import {
  Category,
  Product,
  ProductInput,
  ProductPage,
  ProductQuery,
  Supplier,
} from '../products.models';

@Injectable({ providedIn: 'root' })
export class ProductsApiService {
  private readonly http = inject(HttpClient);

  list(query: ProductQuery): Observable<ProductPage> {
    let params = new HttpParams().set('sort', query.sort).set('stock', query.stock);
    if (query.search.trim()) params = params.set('search', query.search.trim());
    if (query.categoryId) params = params.set('categoryId', query.categoryId);
    if (query.supplierId) params = params.set('supplierId', query.supplierId);
    return this.http.get<ProductPage>('/api/products', { params });
  }

  categories(): Promise<Category[]> {
    return firstValueFrom(this.http.get<Category[]>('/api/categories'));
  }

  suppliers(): Promise<Supplier[]> {
    return firstValueFrom(this.http.get<Supplier[]>('/api/suppliers'));
  }

  save(id: string | null, input: ProductInput): Promise<Product> {
    const req = id
      ? this.http.put<Product>(`/api/products/${id}`, input)
      : this.http.post<Product>('/api/products', input);
    return firstValueFrom(req);
  }
}
