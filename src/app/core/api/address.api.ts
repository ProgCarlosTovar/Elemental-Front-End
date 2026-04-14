import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Address } from '../../shared/models/order.model';
import { environment } from '../../../environments/environment';

const API = `${environment.apiUrl}/api`;

@Injectable({ providedIn: 'root' })
export class AddressApi {
  private readonly http = inject(HttpClient);

  getAll() {
    return this.http.get<Address[]>(`${API}/my/addresses`);
  }

  create(body: Pick<Address, 'street' | 'city' | 'postalCode' | 'country'>) {
    return this.http.post<Address>(`${API}/my/addresses`, body);
  }

  delete(id: number) {
    return this.http.delete<void>(`${API}/my/addresses/${id}`);
  }
}
