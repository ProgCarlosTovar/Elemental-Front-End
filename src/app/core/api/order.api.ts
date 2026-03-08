import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Order, OrderRequest } from '../../shared/models/order.model';

const API = 'http://localhost:8080/api';

@Injectable({ providedIn: 'root' })
export class OrderApi {
  private http = inject(HttpClient);

  create(data: OrderRequest) { return this.http.post<Order>(`${API}/my/orders`, data); }
  getMyOrders()                       { return this.http.get<Order[]>(`${API}/my/orders`); }
  getMyOrderById(id: number)          { return this.http.get<Order>(`${API}/my/orders/${id}`); }

  // Admin
  getAllOrders()                       { return this.http.get<Order[]>(`${API}/admin/orders`); }
  getAdminOrderById(id: number)        { return this.http.get<Order>(`${API}/admin/orders/${id}`); }
  updateStatus(id: number, status: string) {
    return this.http.put<Order>(`${API}/admin/orders/${id}/status`, { status });
  }
}
