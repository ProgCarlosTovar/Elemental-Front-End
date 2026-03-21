import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { OrderApi } from '../../../core/api/order.api';
import { Order, OrderStatus } from '../../../shared/models/order.model';

@Component({
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="container-el page">
      <div class="admin-header">
        <a class="back-link" routerLink="/admin">← Admin</a>
        <h1 class="page-title">Pedidos</h1>
      </div>

      <div class="alert-el alert-el--error" *ngIf="error()">{{ error() }}</div>
      <div class="spinner-el spinner-el--center" *ngIf="loading()"></div>

      <div class="admin-table-wrap" *ngIf="!loading()">
        <table class="admin-table">
          <thead>
            <tr><th>ID</th><th>Cliente</th><th>Fecha</th><th>Total</th><th>Estado</th><th></th></tr>
          </thead>
          <tbody>
            <tr *ngFor="let o of orders()">
              <td class="muted">#{{ o.id }}</td>
              <td>{{ o.customerEmail }}</td>
              <td class="muted">{{ o.createdAt | date:'dd/MM/yy' }}</td>
              <td>{{ o.totalAmount | number:'1.2-2' }} €</td>
              <td>{{ o.createDate | date:'dd/MM/yy' }}</td>
              <td>
                <span class="badge-el" [ngClass]="statusClass(o.status)">{{ statusLabel(o.status) }}</span>
              </td>
              <td class="actions">
  <select class="status-select" 
          [value]="o.status"
          (change)="changeStatus(o.id, $any($event.target).value)">
    <option *ngFor="let s of statuses"
            [value]="s.value"
            [selected]="s.value === o.status">
      {{ s.label }}
    </option>
  </select>
</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  `,
  styles: [`
    .admin-header { display: flex; align-items: center; gap: 16px; margin-bottom: 32px; .page-title { flex: 1; margin: 0; } }
    .back-link { font-size: 10px; letter-spacing: 0.1em; text-transform: uppercase; color: #666; text-decoration: none; &:hover { color: #000; } }
    .page-title { font-size: 14px; font-weight: 300; letter-spacing: 0.15em; text-transform: uppercase; }
    .admin-table-wrap { overflow-x: auto; }
    .admin-table {
      width: 100%; border-collapse: collapse; font-size: 12px;
      th { text-align: left; font-size: 10px; letter-spacing: 0.1em; text-transform: uppercase; color: #666; padding: 12px 0; border-bottom: 1px solid #E5E5E5; }
      td { padding: 14px 0; border-bottom: 1px solid #E5E5E5; vertical-align: middle; }
      .muted { color: #666; }
    }
    .actions { display: flex; gap: 8px; }
    .status-select {
      font-size: 10px; letter-spacing: 0.05em; text-transform: uppercase;
      border: 1px solid #E5E5E5; padding: 6px 8px; background: #fff; cursor: pointer;
      &:focus { outline: none; border-color: #000; }
    }
  `]
})
export class AdminOrdersPage implements OnInit {
  private orderApi = inject(OrderApi);

  orders  = signal<Order[]>([]);
  loading = signal(true);
  error   = signal<string | null>(null);

statuses: { value: OrderStatus; label: string }[] = [
  { value: 'PENDING',   label: 'Pendiente' },
  { value: 'PAID',      label: 'Pagado' },
  { value: 'FAILED',    label: 'Fallido' },
  { value: 'SHIPPED',   label: 'Enviado' },
  { value: 'DELIVERED', label: 'Entregado' },
  { value: 'CANCELLED', label: 'Cancelado' },
];

  ngOnInit() {
    this.orderApi.getAllOrders().subscribe({
      next: o  => { this.orders.set(o); this.loading.set(false); },
      error: () => { this.error.set('Error cargando pedidos'); this.loading.set(false); },
    });
  }

  changeStatus(id: number, status: string) {
    this.orderApi.updateStatus(id, status).subscribe({
      next: updated => {
        this.orders.update(orders => orders.map(o => o.id === id ? updated : o));
      },
      error: () => this.error.set('Error actualizando estado'),
    });
  }

  statusLabel(s: string) {
    return this.statuses.find(x => x.value === s)?.label ?? s;
  }

  statusClass(s: string) { return { [`badge-el--${s.toLowerCase()}`]: true }; }
}
