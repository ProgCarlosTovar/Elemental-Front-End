import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { OrderApi } from '../../../../core/api/order.api';
import { Order } from '../../../../shared/models/order.model';

@Component({
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './orders.page.html',
  styleUrl: './orders.page.scss',
})
export class OrdersPage implements OnInit {
  private orderApi = inject(OrderApi);

  orders  = signal<Order[]>([]);
  loading = signal(true);
  error   = signal<string | null>(null);

  ngOnInit() {
    this.orderApi.getMyOrders().subscribe({
      next:  os => { this.orders.set(os); this.loading.set(false); },
      error: ()  => { this.error.set('Error cargando pedidos'); this.loading.set(false); },
    });
  }

  statusLabel(s: string): string {
    const labels: Record<string, string> = {
      PENDING:    'Pendiente',
      PAID:       'Pagado',
      FAILED:     'Fallido',
      PROCESSING: 'En proceso',
      SHIPPED:    'En reparto',
      DELIVERED:  'Entregado',
      CANCELLED:  'Cancelado',
    };
    return labels[s] ?? s;
  }

  statusClass(s: string): string {
    const map: Record<string, string> = {
      PENDING:    'or__badge--pending',
      PAID:       'or__badge--paid',
      FAILED:     'or__badge--failed',
      PROCESSING: 'or__badge--processing',
      SHIPPED:    'or__badge--shipped',
      DELIVERED:  'or__badge--delivered',
      CANCELLED:  'or__badge--cancelled',
    };
    return map[s] ?? '';
  }
}
