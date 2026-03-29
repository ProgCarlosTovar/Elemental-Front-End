import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Category } from '../../shared/models/product.model';
import { environment } from '../../../environments/environment';
const API = `${environment.apiUrl}/api`;

@Injectable({ providedIn: 'root' })
export class CategoryApi {
  private http = inject(HttpClient);

  getAll()                              { return this.http.get<Category[]>(`${API}/categories`); }
  getById(id: number)                   { return this.http.get<Category>(`${API}/categories/${id}`); }
  create(data: Partial<Category>)       { return this.http.post<Category>(`${API}/categories`, data); }
  update(id: number, d: Partial<Category>) { return this.http.put<Category>(`${API}/categories/${id}`, d); }
  delete(id: number)                    { return this.http.delete<void>(`${API}/categories/${id}`); }
}
