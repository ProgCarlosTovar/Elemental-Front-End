import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { Product } from '../../shared/models/product.model';

const API = `${environment.apiUrl}/api`;

@Injectable({ providedIn: 'root' })
export class FavoriteApi {
  private readonly http = inject(HttpClient);

  getMyFavorites(categoryId?: number) {
    const params = categoryId == null ? '' : `?categoryId=${encodeURIComponent(String(categoryId))}`;
    return this.http.get<Product[]>(`${API}/my/favorites${params}`);
  }

  getMyFavoriteIds() {
    return this.http.get<number[]>(`${API}/my/favorites/ids`);
  }

  addFavorite(productId: number) {
    return this.http.post<void>(`${API}/my/favorites/${productId}`, null);
  }

  removeFavorite(productId: number) {
    return this.http.delete<void>(`${API}/my/favorites/${productId}`);
  }
}