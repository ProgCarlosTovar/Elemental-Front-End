import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ProductApi } from '../../../core/api/product.api';
import { OrderApi } from '../../../core/api/order.api';
import { CategoryApi } from '../../../core/api/category.api';

@Component({
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="container-el page">
      <h1 class="page-title">Panel de administración</h1>

      <div class="admin-stats">
        <div class="stat-card">
          <div class="stat-card__value">{{ products() }}</div>
          <div class="stat-card__label">Productos</div>
          <a class="stat-card__link" routerLink="/admin/products">Gestionar →</a>
        </div>
        <div class="stat-card">
          <div class="stat-card__value">{{ categories() }}</div>
          <div class="stat-card__label">Categorías</div>
          <a class="stat-card__link" routerLink="/admin/categories">Gestionar →</a>
        </div>
        <div class="stat-card">
          <div class="stat-card__value">{{ orders() }}</div>
          <div class="stat-card__label">Pedidos</div>
          <a class="stat-card__link" routerLink="/admin/orders">Gestionar →</a>
        </div>
      </div>

      <div class="admin-links">
        <a class="admin-link" routerLink="/admin/products">
          <span class="admin-link__title">Productos</span>
          <span class="admin-link__desc">Crear, editar y eliminar productos del catálogo</span>
          <span class="admin-link__arrow">→</span>
        </a>
        <a class="admin-link" routerLink="/admin/categories">
          <span class="admin-link__title">Categorías</span>
          <span class="admin-link__desc">Gestionar las categorías del catálogo</span>
          <span class="admin-link__arrow">→</span>
        </a>
        <a class="admin-link" routerLink="/admin/orders">
          <span class="admin-link__title">Pedidos</span>
          <span class="admin-link__desc">Ver y cambiar el estado de los pedidos</span>
          <span class="admin-link__arrow">→</span>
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

    .admin-stats {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 24px;
      margin-bottom: 48px;

      @media (max-width: 767px) { grid-template-columns: 1fr; }
    }

    .stat-card {
      background: #F5F5F5;
      padding: 32px 24px;

      &__value { font-size: 40px; font-weight: 300; margin-bottom: 4px; }
      &__label { font-size: 10px; letter-spacing: 0.1em; text-transform: uppercase; color: #666; margin-bottom: 16px; }
      &__link  { font-size: 10px; letter-spacing: 0.1em; text-transform: uppercase; text-decoration: none; color: #000; }
    }

    .admin-links { display: flex; flex-direction: column; }

    .admin-link {
      display: grid;
      grid-template-columns: 1fr auto auto;
      gap: 24px;
      align-items: center;
      padding: 20px 0;
      border-bottom: 1px solid #E5E5E5;
      text-decoration: none;
      color: inherit;
      transition: padding-left 0.2s;

      &:hover { padding-left: 8px; }

      &__title { font-size: 12px; font-weight: 500; letter-spacing: 0.05em; text-transform: uppercase; }
      &__desc  { font-size: 11px; color: #666; }
      &__arrow { color: #999; }
    }
  `]
})
export class AdminDashboardPage implements OnInit {
  private productApi  = inject(ProductApi);
  private categoryApi = inject(CategoryApi);
  private orderApi    = inject(OrderApi);

  products   = signal(0);
  categories = signal(0);
  orders     = signal(0);

  ngOnInit() {
    this.productApi.getAll().subscribe(p  => this.products.set(p.length));
    this.categoryApi.getAll().subscribe(c => this.categories.set(c.length));
    this.orderApi.getAllOrders().subscribe(o => this.orders.set(o.length));
  }
}
