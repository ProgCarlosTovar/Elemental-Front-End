import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Product } from '../../shared/models/product.model';

const API = 'http://localhost:8080/api';

@Injectable({ providedIn: 'root' })
export class ProductApi {
  private http = inject(HttpClient);

  getAll()                          { return this.http.get<Product[]>(`${API}/products`); }
  getById(id: number)               { return this.http.get<Product>(`${API}/products/${id}`); }
  getByCategory(catId: number)      { return this.http.get<Product[]>(`${API}/products/by-category/${catId}`); }
  create(data: Partial<Product>)    { return this.http.post<Product>(`${API}/products`, data); }
  update(id: number, data: Partial<Product>) { return this.http.put<Product>(`${API}/products/${id}`, data); }
  delete(id: number)                { return this.http.delete<void>(`${API}/products/${id}`); }
}
