import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { CommonModule, DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ProductApi } from '../../../../core/api/product.api';
import { OrderApi } from '../../../../core/api/order.api';
import { CategoryApi } from '../../../../core/api/category.api';
import { Order } from '../../../../shared/models/order.model';

@Component({
  standalone: true,
  imports: [CommonModule, RouterLink, DecimalPipe],
  templateUrl: './admin-dashboard.page.html',
  styleUrl: './admin-dashboard.page.scss',
})
export class AdminDashboardPage implements OnInit {
  private readonly productApi  = inject(ProductApi);
  private readonly categoryApi = inject(CategoryApi);
  private readonly orderApi    = inject(OrderApi);

  products   = signal(0);
  categories = signal(0);
  orders     = signal(0);
  allOrders  = signal<Order[]>([]);

  revenue      = computed(() => this.allOrders().filter(o => ['PAID','DELIVERED','SHIPPED'].includes(o.status)).reduce((s, o) => s + (o.totalAmount ?? 0), 0));
  recentOrders = computed(() =>
    [...this.allOrders()]
      .sort((a, b) => {
        const dateA = new Date(a.createdAt ?? a.createDate ?? 0).getTime();
        const dateB = new Date(b.createdAt ?? b.createDate ?? 0).getTime();
        return dateB - dateA;
      })
      .slice(0, 6)
  );

  ngOnInit(): void {
    this.productApi.getAll().subscribe(p  => this.products.set(p.length));
    this.categoryApi.getAll().subscribe(c => this.categories.set(c.length));
    this.orderApi.getAllOrders().subscribe(o => { this.allOrders.set(o); this.orders.set(o.length); });
  }

  statusLabel(s: string): string {
    const map: Record<string, string> = { PENDING: 'Pendiente', PAID: 'Pagado', FAILED: 'Fallido', SHIPPED: 'En reparto', DELIVERED: 'Entregado', CANCELLED: 'Cancelado' };
    return map[s] ?? s;
  }
}
