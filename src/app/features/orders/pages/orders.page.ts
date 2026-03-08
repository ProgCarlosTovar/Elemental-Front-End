import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { OrderApi } from '../../../core/api/order.api';
import { Order } from '../../../shared/models/order.model';

@Component({
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="container-el page">
      <h1 class="page-title">Mis pedidos</h1>

      <div class="spinner-el spinner-el--center" *ngIf="loading()"></div>
      <div class="alert-el alert-el--error" *ngIf="error()">{{ error() }}</div>

      <div class="empty-state" *ngIf="!loading() && orders().length === 0">
        <p>Aún no tienes pedidos</p>
        <a class="btn-el btn-el--primary" routerLink="/">Ver catálogo</a>
      </div>

      <div class="orders-list" *ngIf="orders().length > 0">
        <a class="order-row" *ngFor="let o of orders()"
           [routerLink]="['/my/orders', o.id]">
          <div class="order-row__id">Pedido #{{ o.id }}</div>
          <div class="order-row__date">{{ o.createdAt | date:'dd/MM/yyyy' }}</div>
          <div class="order-row__total">{{ o.total | number:'1.2-2' }} €</div>
          <div class="order-row__status">
            <span class="badge-el" [ngClass]="statusClass(o.status)">{{ statusLabel(o.status) }}</span>
          </div>
          <div class="order-row__arrow">→</div>
        </a>
      </div>
    </div>
  `,
  styles: [`
    .page-title {
      font-size: 14px;
      font-weight: 300;
      letter-spacing: 0.15em;
      text-transform: uppercase;
      margin-bottom: 32px;
    }

    .empty-state {
      text-align: center;
      padding: 80px 0;
      color: #666;
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 24px;
    }

    .orders-list { display: flex; flex-direction: column; }

    .order-row {
      display: grid;
      grid-template-columns: auto 1fr 1fr 1fr auto;
      gap: 16px;
      align-items: center;
      padding: 20px 0;
      border-bottom: 1px solid #E5E5E5;
      text-decoration: none;
      color: inherit;
      transition: background 0.1s;

      &:hover { background: #F5F5F5; padding-left: 8px; padding-right: 8px; }

      @media (max-width: 767px) {
        grid-template-columns: 1fr 1fr;
        grid-template-rows: auto auto;
      }

      &__id   { font-size: 12px; font-weight: 500; letter-spacing: 0.05em; }
      &__date { font-size: 11px; color: #666; }
      &__total { font-size: 13px; font-weight: 500; }
      &__arrow { color: #999; font-size: 16px; }
    }
  `]
})
export class OrdersPage implements OnInit {
  private orderApi = inject(OrderApi);

  orders  = signal<Order[]>([]);
  loading = signal(true);
  error   = signal<string | null>(null);

  ngOnInit() {
    this.orderApi.getMyOrders().subscribe({
      next: os => { this.orders.set(os); this.loading.set(false); },
      error: e => { this.error.set('Error cargando pedidos'); this.loading.set(false); },
    });
  }

  statusLabel(s: string) {
    const labels: Record<string, string> = {
      PENDING: 'Pendiente', PROCESSING: 'En proceso',
      SHIPPED: 'Enviado', DELIVERED: 'Entregado', CANCELLED: 'Cancelado'
    };
    return labels[s] ?? s;
  }

  statusClass(s: string) {
    return { [`badge-el--${s.toLowerCase()}`]: true };
  }
}
