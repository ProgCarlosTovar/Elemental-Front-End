import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { CommonModule, DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ProductApi } from '../../../core/api/product.api';
import { OrderApi } from '../../../core/api/order.api';
import { CategoryApi } from '../../../core/api/category.api';
import { Order } from '../../../shared/models/order.model';

@Component({
  standalone: true,
  imports: [CommonModule, RouterLink, DecimalPipe],
  template: `
    <div class="dash">

      <!-- Header -->
      <div class="dash__header">
        <div>
          <h1 class="dash__title">Dashboard</h1>
          <p class="dash__subtitle">Resumen general de la tienda</p>
        </div>
      </div>

      <!-- KPI Cards -->
      <div class="dash__kpis">

        <a class="kpi" routerLink="/admin/products">
          <div class="kpi__icon kpi__icon--blue">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
              <path d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z"/>
              <polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/>
            </svg>
          </div>
          <div class="kpi__body">
            <span class="kpi__value">{{ products() }}</span>
            <span class="kpi__label">Productos</span>
          </div>
          <svg class="kpi__arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <path d="M5 12h14M12 5l7 7-7 7"/>
          </svg>
        </a>

        <a class="kpi" routerLink="/admin/categories">
          <div class="kpi__icon kpi__icon--purple">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
              <path d="M20.59 13.41l-7.17 7.17a2 2 0 01-2.83 0L2 12V2h10l8.59 8.59a2 2 0 010 2.82z"/>
              <line x1="7" y1="7" x2="7.01" y2="7"/>
            </svg>
          </div>
          <div class="kpi__body">
            <span class="kpi__value">{{ categories() }}</span>
            <span class="kpi__label">Categorías</span>
          </div>
          <svg class="kpi__arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <path d="M5 12h14M12 5l7 7-7 7"/>
          </svg>
        </a>

        <a class="kpi" routerLink="/admin/orders">
          <div class="kpi__icon kpi__icon--amber">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
              <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/>
              <polyline points="14 2 14 8 20 8"/>
              <line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>
            </svg>
          </div>
          <div class="kpi__body">
            <span class="kpi__value">{{ orders() }}</span>
            <span class="kpi__label">Pedidos totales</span>
          </div>
          <svg class="kpi__arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <path d="M5 12h14M12 5l7 7-7 7"/>
          </svg>
        </a>

        <a class="kpi" routerLink="/admin/orders">
          <div class="kpi__icon kpi__icon--green">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
              <line x1="12" y1="1" x2="12" y2="23"/>
              <path d="M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6"/>
            </svg>
          </div>
          <div class="kpi__body">
            <span class="kpi__value">{{ revenue() | number:'1.0-0' }} €</span>
            <span class="kpi__label">Ingresos totales</span>
          </div>
          <svg class="kpi__arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <path d="M5 12h14M12 5l7 7-7 7"/>
          </svg>
        </a>

      </div>

      <!-- Secciones inferiores -->
      <div class="dash__grid">

        <!-- Pedidos recientes -->
        <div class="dash__panel">
          <div class="dash__panel-header">
            <h2 class="dash__panel-title">Pedidos recientes</h2>
            <a routerLink="/admin/orders" class="dash__panel-link">Ver todos</a>
          </div>

          @if (recentOrders().length === 0) {
            <p class="dash__empty">Sin pedidos recientes</p>
          } @else {
            <div class="orders-list">
              @for (o of recentOrders(); track o.id) {
                <div class="order-row">
                  <div class="order-row__left">
                    <span class="order-row__id">#{{ o.id }}</span>
                    <span class="order-row__email">{{ o.customerEmail }}</span>
                  </div>
                  <div class="order-row__right">
                    <span class="order-row__amount">{{ o.totalAmount | number:'1.2-2' }} €</span>
                    <span class="order-badge" [class]="'order-badge--' + o.status.toLowerCase()">
                      {{ statusLabel(o.status) }}
                    </span>
                  </div>
                </div>
              }
            </div>
          }
        </div>

        <!-- Accesos rápidos -->
        <div class="dash__panel">
          <div class="dash__panel-header">
            <h2 class="dash__panel-title">Accesos rápidos</h2>
          </div>

          <div class="quick-links">
            <a class="quick-link" routerLink="/admin/products">
              <div class="quick-link__icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                  <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/>
                  <line x1="8" y1="12" x2="16" y2="12"/>
                </svg>
              </div>
              <div>
                <span class="quick-link__title">Nuevo producto</span>
                <span class="quick-link__desc">Añadir al catálogo</span>
              </div>
            </a>
            <a class="quick-link" routerLink="/admin/categories">
              <div class="quick-link__icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                  <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/>
                  <line x1="8" y1="12" x2="16" y2="12"/>
                </svg>
              </div>
              <div>
                <span class="quick-link__title">Nueva categoría</span>
                <span class="quick-link__desc">Organizar el catálogo</span>
              </div>
            </a>
            <a class="quick-link" routerLink="/admin/orders">
              <div class="quick-link__icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                  <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
                </svg>
              </div>
              <div>
                <span class="quick-link__title">Gestionar pedidos</span>
                <span class="quick-link__desc">Actualizar estados</span>
              </div>
            </a>
            <a class="quick-link" routerLink="/admin/users">
              <div class="quick-link__icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                  <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/>
                  <circle cx="9" cy="7" r="4"/>
                </svg>
              </div>
              <div>
                <span class="quick-link__title">Ver usuarios</span>
                <span class="quick-link__desc">Clientes y admins</span>
              </div>
            </a>
          </div>
        </div>

      </div>
    </div>
  `,
  styles: [`
    .dash {
      &__header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 28px;
      }
      &__title {
        font-size: 20px;
        font-weight: 600;
        letter-spacing: -0.02em;
        text-transform: none;
        color: #111;
        margin: 0 0 4px;
      }
      &__subtitle {
        font-size: 12px;
        color: #71717a;
        margin: 0;
      }
    }

    /* KPI cards */
    .dash__kpis {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 16px;
      margin-bottom: 24px;
      @media (max-width: 1100px) { grid-template-columns: repeat(2, 1fr); }
    }

    .kpi {
      background: #fff;
      border: 1px solid #e4e4e7;
      padding: 20px;
      display: flex;
      align-items: center;
      gap: 16px;
      text-decoration: none;
      color: inherit;
      transition: border-color 0.2s, box-shadow 0.2s;

      &:hover {
        border-color: #a1a1aa;
        box-shadow: 0 2px 8px rgba(0,0,0,0.06);
        .kpi__arrow { opacity: 1; transform: translateX(2px); }
      }

      &__icon {
        width: 40px;
        height: 40px;
        border-radius: 8px;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        svg { width: 18px; height: 18px; }

        &--blue   { background: #eff6ff; color: #3b82f6; }
        &--purple { background: #f5f3ff; color: #8b5cf6; }
        &--amber  { background: #fffbeb; color: #f59e0b; }
        &--green  { background: #f0fdf4; color: #10b981; }
      }

      &__body {
        display: flex;
        flex-direction: column;
        gap: 2px;
        flex: 1;
        min-width: 0;
      }

      &__value {
        font-size: 22px;
        font-weight: 600;
        color: #111;
        letter-spacing: -0.02em;
        line-height: 1;
      }

      &__label {
        font-size: 11px;
        color: #71717a;
        letter-spacing: 0.02em;
      }

      &__arrow {
        width: 16px;
        height: 16px;
        color: #d4d4d8;
        flex-shrink: 0;
        opacity: 0;
        transition: opacity 0.2s, transform 0.2s;
      }
    }

    /* Bottom grid */
    .dash__grid {
      display: grid;
      grid-template-columns: 1fr 320px;
      gap: 16px;
      @media (max-width: 1100px) { grid-template-columns: 1fr; }
    }

    .dash__panel {
      background: #fff;
      border: 1px solid #e4e4e7;
      padding: 24px;

      &-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 20px;
        padding-bottom: 16px;
        border-bottom: 1px solid #f4f4f5;
      }
      &-title {
        font-size: 13px;
        font-weight: 600;
        color: #111;
        letter-spacing: 0;
        text-transform: none;
      }
      &-link {
        font-size: 11px;
        color: #3b82f6;
        text-decoration: none;
        letter-spacing: 0.02em;
        &:hover { text-decoration: underline; }
      }
    }

    .dash__empty {
      font-size: 12px;
      color: #a1a1aa;
      padding: 24px 0;
      text-align: center;
    }

    /* Recent orders list */
    .orders-list { display: flex; flex-direction: column; }

    .order-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 0;
      border-bottom: 1px solid #f4f4f5;
      gap: 12px;

      &:last-child { border-bottom: none; }

      &__left {
        display: flex;
        align-items: center;
        gap: 12px;
        min-width: 0;
      }
      &__id {
        font-size: 11px;
        font-weight: 600;
        color: #a1a1aa;
        flex-shrink: 0;
        font-variant-numeric: tabular-nums;
      }
      &__email {
        font-size: 12px;
        color: #3f3f46;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      &__right {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-shrink: 0;
      }
      &__amount {
        font-size: 12px;
        font-weight: 600;
        color: #111;
        font-variant-numeric: tabular-nums;
      }
    }

    .order-badge {
      font-size: 10px;
      font-weight: 600;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      padding: 3px 8px;
      border-radius: 20px;

      &--pending   { background: #fffbeb; color: #d97706; }
      &--paid      { background: #f0fdf4; color: #16a34a; }
      &--failed    { background: #fef2f2; color: #dc2626; }
      &--shipped   { background: #eff6ff; color: #2563eb; }
      &--delivered { background: #f5f3ff; color: #7c3aed; }
      &--cancelled { background: #f4f4f5; color: #71717a; }
    }

    /* Quick links */
    .quick-links { display: flex; flex-direction: column; gap: 4px; }

    .quick-link {
      display: flex;
      align-items: center;
      gap: 14px;
      padding: 12px;
      text-decoration: none;
      color: inherit;
      transition: background 0.15s;
      border-radius: 6px;

      &:hover { background: #f4f4f5; }

      &__icon {
        width: 34px;
        height: 34px;
        background: #f4f4f5;
        border-radius: 6px;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        color: #71717a;
        svg { width: 15px; height: 15px; }
      }

      &__title {
        display: block;
        font-size: 12px;
        font-weight: 500;
        color: #111;
        margin-bottom: 2px;
      }
      &__desc {
        display: block;
        font-size: 11px;
        color: #a1a1aa;
      }
    }
  `]
})
export class AdminDashboardPage implements OnInit {
  private readonly productApi  = inject(ProductApi);
  private readonly categoryApi = inject(CategoryApi);
  private readonly orderApi    = inject(OrderApi);

  products   = signal(0);
  categories = signal(0);
  orders     = signal(0);
  allOrders  = signal<Order[]>([]);

  revenue      = computed(() => this.allOrders().filter(o => o.status === 'PAID' || o.status === 'DELIVERED' || o.status === 'SHIPPED').reduce((s, o) => s + (o.totalAmount ?? 0), 0));
  recentOrders = computed(() => [...this.allOrders()].slice(0, 6));

  ngOnInit(): void {
    this.productApi.getAll().subscribe(p   => this.products.set(p.length));
    this.categoryApi.getAll().subscribe(c  => this.categories.set(c.length));
    this.orderApi.getAllOrders().subscribe(o => {
      this.allOrders.set(o);
      this.orders.set(o.length);
    });
  }

  statusLabel(s: string): string {
    const map: Record<string, string> = {
      PENDING: 'Pendiente', PAID: 'Pagado', FAILED: 'Fallido',
      SHIPPED: 'Enviado', DELIVERED: 'Entregado', CANCELLED: 'Cancelado',
    };
    return map[s] ?? s;
  }
}
