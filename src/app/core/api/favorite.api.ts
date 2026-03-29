import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { Product } from '../../shared/models/product.model';

const API = `${environment.apiUrl}/api`;

@Injectable({ providedIn: 'root' })
export class FavoriteApi {
  private http = inject(HttpClient);

  private get headers(): HttpHeaders {
    const token = localStorage.getItem('token') ?? sessionStorage.getItem('token') ?? '';
    return new HttpHeaders({ Authorization: `Bearer ${token}` });
  }

  getMyFavorites(categoryId?: number) {
    const params = categoryId ? `?categoryId=${categoryId}` : '';
    return this.http.get<Product[]>(`${API}/my/favorites${params}`, { headers: this.headers });
  }

  getMyFavoriteIds() {
    return this.http.get<number[]>(`${API}/my/favorites/ids`, { headers: this.headers });
  }

  addFavorite(productId: number) {
    return this.http.post<void>(`${API}/my/favorites/${productId}`, null, { headers: this.headers });
  }

  removeFavorite(productId: number) {
    return this.http.delete<void>(`${API}/my/favorites/${productId}`, { headers: this.headers });
  }
}