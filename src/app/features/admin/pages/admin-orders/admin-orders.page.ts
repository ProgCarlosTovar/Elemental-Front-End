import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { CommonModule, DecimalPipe } from '@angular/common';
import { OrderApi } from '../../../../core/api/order.api';
import { Order, OrderStatus } from '../../../../shared/models/order.model';

@Component({
  standalone: true,
  imports: [CommonModule, DecimalPipe],
  templateUrl: './admin-orders.page.html',
  styleUrl: './admin-orders.page.scss',
})
export class AdminOrdersPage implements OnInit {
  private readonly orderApi = inject(OrderApi);

  orders       = signal<Order[]>([]);
  loading      = signal(true);
  error        = signal<string | null>(null);
  search       = signal('');
  statusFilter = signal('');

  readonly statuses: { value: OrderStatus; label: string }[] = [
    { value: 'PENDING',   label: 'Pendiente' },
    { value: 'PAID',      label: 'Pagado' },
    { value: 'FAILED',    label: 'Fallido' },
    { value: 'SHIPPED',   label: 'En reparto' },
    { value: 'DELIVERED', label: 'Entregado' },
    { value: 'CANCELLED', label: 'Cancelado' },
  ];

  filtered = computed(() => {
    const q      = this.search().toLowerCase().trim();
    const status = this.statusFilter();
    return this.orders().filter(o => {
      const matchQ = !q || o.customerEmail.toLowerCase().includes(q) || String(o.id).includes(q);
      const matchS = !status || o.status === status;
      return matchQ && matchS;
    });
  });

  ngOnInit(): void {
    this.orderApi.getAllOrders().subscribe({
      next:  o  => { this.orders.set(o); this.loading.set(false); },
      error: () => { this.error.set('Error cargando pedidos'); this.loading.set(false); },
    });
  }

  changeStatus(id: number, status: string): void {
    this.orderApi.updateStatus(id, status).subscribe({
      next:  updated => this.orders.update(list => list.map(o => o.id === id ? updated : o)),
      error: ()      => this.error.set('Error actualizando estado'),
    });
  }

  statusLabel(s: string): string {
    return this.statuses.find(x => x.value === s)?.label ?? s;
  }

  onSearchInput(event: Event): void {
    this.search.set(this.inputValue(event));
  }

  onStatusChange(id: number, event: Event): void {
    this.changeStatus(id, this.inputValue(event));
  }

  private inputValue(event: Event): string {
    const target = event.target;
    return target instanceof HTMLInputElement || target instanceof HTMLSelectElement
      ? target.value
      : '';
  }
}
