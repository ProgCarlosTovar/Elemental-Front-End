import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { CommonModule, DecimalPipe } from '@angular/common';
import { OrderApi } from '../../../core/api/order.api';
import { Order, OrderStatus } from '../../../shared/models/order.model';

@Component({
  standalone: true,
  imports: [CommonModule, DecimalPipe],
  template: `
    <div class="pg">

      <div class="pg__head">
        <div>
          <h1 class="pg__title">Pedidos</h1>
          <p class="pg__subtitle">{{ filtered().length }} de {{ orders().length }} pedidos</p>
        </div>
      </div>

      <!-- Toolbar: búsqueda + filtros de estado -->
      <div class="pg__toolbar">
        <div class="search-wrap">
          <svg class="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
          </svg>
          <input class="search-input" type="text" placeholder="Buscar por email o ID..."
            [value]="search()"
            (input)="search.set($any($event.target).value)" />
        </div>

        <div class="filter-tabs">
          <button class="filter-tab" [class.filter-tab--active]="statusFilter() === ''"
            (click)="statusFilter.set('')">Todos</button>
          @for (s of statuses; track s.value) {
            <button class="filter-tab" [class.filter-tab--active]="statusFilter() === s.value"
              (click)="statusFilter.set(s.value)">
              {{ s.label }}
            </button>
          }
        </div>
      </div>

      @if (error()) {
        <div class="alert-err">{{ error() }}</div>
      }

      @if (loading()) {
        <div class="spinner-wrap"><div class="spinner"></div></div>
      }

      @if (!loading()) {
        <div class="tbl-wrap">
          <table class="tbl">
            <thead>
              <tr>
                <th class="tbl__th tbl__th--id">ID</th>
                <th class="tbl__th">Cliente</th>
                <th class="tbl__th">Fecha</th>
                <th class="tbl__th tbl__th--num">Total</th>
                <th class="tbl__th">Estado</th>
                <th class="tbl__th tbl__th--select">Cambiar estado</th>
              </tr>
            </thead>
            <tbody>
              @for (o of filtered(); track o.id) {
                <tr class="tbl__tr">
                  <td class="tbl__td tbl__td--id">#{{ o.id }}</td>
                  <td class="tbl__td tbl__td--email">{{ o.customerEmail }}</td>
                  <td class="tbl__td tbl__td--muted">{{ (o.createdAt ?? o.createDate) | date:'dd/MM/yy HH:mm' }}</td>
                  <td class="tbl__td tbl__td--num">{{ o.totalAmount | number:'1.2-2' }} €</td>
                  <td class="tbl__td">
                    <span class="status-badge" [class]="'status-badge--' + o.status.toLowerCase()">
                      <span class="status-badge__dot"></span>
                      {{ statusLabel(o.status) }}
                    </span>
                  </td>
                  <td class="tbl__td tbl__td--select">
                    <select class="status-select"
                      [value]="o.status"
                      (change)="changeStatus(o.id, $any($event.target).value)">
                      @for (s of statuses; track s.value) {
                        <option [value]="s.value" [selected]="s.value === o.status">{{ s.label }}</option>
                      }
                    </select>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="6" class="tbl__empty">
                    @if (search() || statusFilter()) { Sin resultados para los filtros actuales. }
                    @else { No hay pedidos todavía. }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>
  `,
  styles: [`
    .pg {
      &__head { display: flex; align-items: flex-start; justify-content: space-between; margin-bottom: 24px; gap: 16px; }
      &__title { font-size: 20px; font-weight: 600; letter-spacing: -0.02em; text-transform: none; color: #111; margin: 0 0 4px; }
      &__subtitle { font-size: 12px; color: #71717a; margin: 0; }
      &__toolbar { display: flex; align-items: center; gap: 16px; margin-bottom: 20px; flex-wrap: wrap; }
    }
    .search-wrap { position: relative; max-width: 300px; flex-shrink: 0; }
    .search-icon { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); width: 14px; height: 14px; color: #a1a1aa; pointer-events: none; }
    .search-input {
      width: 100%; padding: 9px 14px 9px 36px; border: 1px solid #e4e4e7; background: #fff;
      font-size: 12px; color: #111; outline: none; font-family: inherit; transition: border-color 0.2s;
      &::placeholder { color: #a1a1aa; } &:focus { border-color: #111; }
    }
    .filter-tabs { display: flex; gap: 4px; flex-wrap: wrap; }
    .filter-tab {
      padding: 7px 14px; background: #fff; border: 1px solid #e4e4e7; font-size: 11px;
      color: #71717a; cursor: pointer; font-family: inherit; transition: all 0.15s; letter-spacing: 0.02em;
      &:hover { border-color: #a1a1aa; color: #333; }
      &--active { background: #111; border-color: #111; color: #fff; }
    }
    .alert-err { background: #fef2f2; border-left: 3px solid #dc2626; color: #b91c1c; padding: 10px 14px; font-size: 12px; margin-bottom: 16px; }
    .spinner-wrap { padding: 64px 0; display: flex; justify-content: center; }
    .spinner { width: 24px; height: 24px; border: 2px solid #e4e4e7; border-top-color: #111; border-radius: 50%; animation: spin 0.7s linear infinite; }
    @keyframes spin { to { transform: rotate(360deg); } }
    .tbl-wrap { background: #fff; border: 1px solid #e4e4e7; overflow-x: auto; }
    .tbl { width: 100%; border-collapse: collapse; font-size: 12px; }
    .tbl__th {
      padding: 12px 16px; text-align: left; font-size: 10px; font-weight: 600; letter-spacing: 0.1em;
      text-transform: uppercase; color: #a1a1aa; background: #fafafa; border-bottom: 1px solid #e4e4e7; white-space: nowrap;
      &--id { width: 64px; } &--num { text-align: right; } &--select { width: 180px; }
    }
    .tbl__tr { border-bottom: 1px solid #f4f4f5; transition: background 0.12s; &:last-child { border-bottom: none; } &:hover { background: #fafafa; } }
    .tbl__td {
      padding: 13px 16px; color: #3f3f46; vertical-align: middle;
      &--id { color: #a1a1aa; font-size: 11px; font-weight: 600; font-variant-numeric: tabular-nums; }
      &--email { font-weight: 500; color: #111; max-width: 220px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      &--muted { color: #a1a1aa; }
      &--num { text-align: right; font-weight: 600; font-variant-numeric: tabular-nums; }
      &--select { }
    }
    .tbl__empty { padding: 48px; text-align: center; color: #a1a1aa; font-size: 12px; }

    /* Status badge */
    .status-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 11px;
      font-weight: 500;
      padding: 4px 10px;
      border-radius: 20px;
      white-space: nowrap;

      &__dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        flex-shrink: 0;
      }

      &--pending   { background: #fffbeb; color: #b45309; .status-badge__dot { background: #f59e0b; } }
      &--paid      { background: #f0fdf4; color: #15803d; .status-badge__dot { background: #22c55e; } }
      &--failed    { background: #fef2f2; color: #b91c1c; .status-badge__dot { background: #ef4444; } }
      &--shipped   { background: #eff6ff; color: #1d4ed8; .status-badge__dot { background: #3b82f6; } }
      &--delivered { background: #f5f3ff; color: #6d28d9; .status-badge__dot { background: #8b5cf6; } }
      &--cancelled { background: #f4f4f5; color: #52525b; .status-badge__dot { background: #a1a1aa; } }
    }

    /* Status select */
    .status-select {
      padding: 6px 28px 6px 10px;
      border: 1px solid #e4e4e7;
      background: #fafafa;
      font-size: 11px;
      color: #111;
      outline: none;
      font-family: inherit;
      cursor: pointer;
      transition: border-color 0.2s;
      appearance: none;
      background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6'%3E%3Cpath d='M0 0l5 6 5-6z' fill='%23999'/%3E%3C/svg%3E");
      background-repeat: no-repeat;
      background-position: right 8px center;
      &:focus { border-color: #111; background-color: #fff; }
    }
  `]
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
    { value: 'SHIPPED',   label: 'Enviado' },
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
}
