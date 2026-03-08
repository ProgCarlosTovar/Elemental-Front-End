import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { CartStore } from '../../../core/state/cart.store';

@Component({
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="container-el page">
      <h1 class="page-title">Mi carrito</h1>

      <!-- Vacío -->
      <div class="empty-state" *ngIf="cart.items().length === 0">
        <p>Tu carrito está vacío</p>
        <a class="btn-el btn-el--primary" routerLink="/" style="margin-top: 24px; display:inline-flex">
          Ver catálogo
        </a>
      </div>

      <div class="cart-layout" *ngIf="cart.items().length > 0">
        <!-- Items -->
        <div class="cart-items">
          <div class="cart-item" *ngFor="let item of cart.items()">
            <div class="cart-item__image">
              <img *ngIf="item.product.imageUrl" [src]="item.product.imageUrl" [alt]="item.product.name">
              <div class="cart-item__placeholder" *ngIf="!item.product.imageUrl">{{ item.product.name[0] }}</div>
            </div>

            <div class="cart-item__info">
              <div class="cart-item__name">{{ item.product.name }}</div>
              <div class="cart-item__price">{{ item.product.price | number:'1.2-2' }} €</div>
              <div class="cart-item__size" *ngIf="item.size">Talla: {{ item.size }}</div>
            </div>

            <div class="cart-item__qty">
              <button class="qty-btn" (click)="dec(item)" [disabled]="item.quantity <= 1">−</button>
              <span>{{ item.quantity }}</span>
              <button class="qty-btn" (click)="inc(item)">+</button>
            </div>

            <div class="cart-item__subtotal">
              {{ item.product.price * item.quantity | number:'1.2-2' }} €
            </div>

            <button class="cart-item__remove" (click)="remove(item)" aria-label="Eliminar">
              ×
            </button>
          </div>
        </div>

        <!-- Resumen -->
        <div class="cart-summary">
          <h2 class="cart-summary__title">Resumen</h2>
          <hr class="divider">

          <div class="cart-summary__row">
            <span>Subtotal ({{ cart.itemCount() }} art.)</span>
            <span>{{ cart.subtotal() | number:'1.2-2' }} €</span>
          </div>
          <div class="cart-summary__row cart-summary__row--total">
            <span>Total</span>
            <span>{{ cart.total() | number:'1.2-2' }} €</span>
          </div>

          <hr class="divider">
          <a class="btn-el btn-el--primary btn-el--full" routerLink="/my/checkout">
            Proceder al pago
          </a>
          <a class="btn-el btn-el--ghost btn-el--full" routerLink="/" style="text-align:center; margin-top:8px">
            Seguir comprando
          </a>
        </div>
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
      letter-spacing: 0.05em;
      text-transform: uppercase;
    }

    .cart-layout {
      display: grid;
      grid-template-columns: 1fr 320px;
      gap: 48px;
      align-items: start;

      @media (max-width: 1023px) { grid-template-columns: 1fr; }
    }

    .cart-items { display: flex; flex-direction: column; gap: 0; }

    .cart-item {
      display: grid;
      grid-template-columns: 80px 1fr auto auto auto;
      gap: 16px;
      align-items: center;
      padding: 20px 0;
      border-bottom: 1px solid #E5E5E5;

      @media (max-width: 767px) {
        grid-template-columns: 60px 1fr;
        grid-template-rows: auto auto;
      }

      &__image {
        width: 80px;
        aspect-ratio: 3/4;
        background: #F5F5F5;
        overflow: hidden;
        img { width: 100%; height: 100%; object-fit: cover; }
      }

      &__placeholder {
        width: 100%; height: 100%;
        display: flex; align-items: center; justify-content: center;
        font-size: 28px; color: #E5E5E5;
      }

      &__info { display: flex; flex-direction: column; gap: 4px; }

      &__name {
        font-size: 12px;
        text-transform: uppercase;
        letter-spacing: 0.05em;
      }

      &__price, &__size {
        font-size: 11px;
        color: #666;
      }

      &__qty {
        display: flex;
        align-items: center;
        gap: 12px;
        font-size: 12px;
      }

      &__subtotal {
        font-size: 12px;
        font-weight: 500;
        min-width: 70px;
        text-align: right;
      }

      &__remove {
        background: none;
        border: none;
        font-size: 20px;
        color: #999;
        cursor: pointer;
        line-height: 1;
        padding: 0 4px;

        &:hover { color: #000; }
      }
    }

    .qty-btn {
      width: 28px;
      height: 28px;
      border: 1px solid #E5E5E5;
      background: none;
      cursor: pointer;
      font-size: 16px;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s;

      &:hover:not(:disabled) { border-color: #000; }
      &:disabled { opacity: 0.3; cursor: not-allowed; }
    }

    .cart-summary {
      background: #F5F5F5;
      padding: 32px 24px;

      &__title {
        font-size: 12px;
        font-weight: 500;
        letter-spacing: 0.1em;
        text-transform: uppercase;
        margin-bottom: 16px;
      }

      &__row {
        display: flex;
        justify-content: space-between;
        font-size: 12px;
        margin-bottom: 12px;
        color: #666;

        &--total {
          font-size: 14px;
          font-weight: 500;
          color: #000;
          margin-top: 4px;
        }
      }
    }
  `]
})
export class CartPage {
  cart = inject(CartStore);

  inc(item: any) { this.cart.update(item.productId, item.quantity + 1, item.size); }
  dec(item: any) { this.cart.update(item.productId, item.quantity - 1, item.size); }
  remove(item: any) { this.cart.remove(item.productId, item.size); }
}
