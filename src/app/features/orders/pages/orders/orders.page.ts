import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { OrderApi } from '../../../../core/api/order.api';
import { Address, Order, OrderDetail } from '../../../../shared/models/order.model';
import { environment } from '../../../../../environments/environment';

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

  orderDay(order: Order): string {
    const date = new Date(order.createDate || order.createdAt || '');
    if (Number.isNaN(date.getTime())) return '';
    return date.getDate().toString().padStart(2, '0');
  }

  orderMonth(order: Order): string {
    const date = new Date(order.createDate || order.createdAt || '');
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleDateString('es-ES', { month: 'short' }).replace('.', '').toUpperCase();
  }

  shippingAddress(address?: Address | null): string {
    if (!address) return 'DIRECCIÓN DE ENVÍO NO DISPONIBLE';

    return [
      address.street,
      [address.postalCode, address.city].filter(Boolean).join(' '),
      address.country,
    ].filter(Boolean).join(', ').toUpperCase();
  }

  itemImage(item: OrderDetail): string | null {
    const raw = item.imageUrl || item.product?.imageUrl;
    if (!raw) return null;
    if (/^(https?:)?\/\//.test(raw) || raw.startsWith('data:') || raw.startsWith('/assets/')) return raw;
    if (raw.startsWith('/uploads/')) return `${environment.apiUrl}${raw}`;
    return `${environment.apiUrl}/uploads/${raw}`;
  }
}
