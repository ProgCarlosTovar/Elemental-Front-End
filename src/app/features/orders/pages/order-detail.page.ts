import { Component, inject, signal, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { OrderApi } from '../../../core/api/order.api';
import { Order } from '../../../shared/models/order.model';
import { loadStripe, Stripe, StripeCardElement } from '@stripe/stripe-js';

const STRIPE_PK = 'pk_test_51SycJvKDJfX3i5EmC9ipp06zFCAEy8s4we7CpQZ3PEaBU7ImG4y9jt77j2B7H1fLm7XQu1CM36jxVqOwaDUf09SI00W1JXYH6y';

@Component({
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="container-el page">
      <a class="back-link" routerLink="/my/orders">← Mis pedidos</a>

      <div *ngIf="order()">
        <div class="order-header">
          <div>
            <h1 class="order-header__title">Pedido #{{ order()!.id }}</h1>
            <div class="order-header__date">{{ order()!.createDate | date:'dd/MM/yyyy HH:mm' }}</div>
          </div>
          <span class="badge-el" [ngClass]="statusClass(order()!.status)">
            {{ statusLabel(order()!.status) }}
          </span>
        </div>

        <hr class="divider">

        <!-- Productos -->
        <h2 class="section-title">Productos</h2>
        <div class="items-list">
          <div class="item-row" *ngFor="let item of order()!.items">
            <span class="item-row__name">{{ item.productName ?? 'Producto #' + item.productId }}</span>
            <span class="item-row__qty">× {{ item.quantity }}</span>
            <span class="item-row__price">{{ item.unitPrice | number:'1.2-2' }} € / ud</span>
            <span class="item-row__sub">{{ item.unitPrice * item.quantity | number:'1.2-2' }} €</span>
          </div>
        </div>

        <div class="order-total">
          <span>Total</span>
          <span>{{ order()!.totalAmount | number:'1.2-2' }} €</span>
        </div>

        <hr class="divider">

        <!-- PAGO PENDIENTE -->
        <div *ngIf="order()!.status === 'PENDING'">

          <!-- Botón inicial -->
          <div *ngIf="!showPayment()">
            <button class="btn-pay" (click)="initPayment()">
              {{ loadingPayment() ? 'CARGANDO...' : 'PROCEDER AL PAGO' }}
            </button>
          </div>

          <!-- Formulario Stripe -->
          <div *ngIf="showPayment()">
            <h2 class="section-title" style="margin-top: 32px">Datos de tarjeta</h2>
            <div class="stripe-card-wrapper">
              <div id="stripe-card-element-detail"></div>
            </div>
            <div class="alert-error" *ngIf="payError()">{{ payError() }}</div>
            <button class="btn-pay" [disabled]="loadingPayment()" (click)="confirmPayment()">
              {{ loadingPayment() ? 'PROCESANDO...' : 'PAGAR ' + (order()!.totalAmount | number:'1.2-2') + ' €' }}
            </button>
          </div>
        </div>

        <hr class="divider">

        <!-- Info -->
        <h2 class="section-title">Detalles</h2>
        <div class="info-grid">
          <div class="info-item">
            <div class="info-item__label">Método de pago</div>
            <div class="info-item__value">{{ order()!.payMethod }}</div>
          </div>
          <div class="info-item">
            <div class="info-item__label">Email</div>
            <div class="info-item__value">{{ order()!.customerEmail }}</div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .back-link {
      display: inline-block;
      font-size: 10px;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: #666;
      margin-bottom: 32px;
      text-decoration: none;
      &:hover { color: #000; }
    }
    .order-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 24px;
      &__title { font-size: 16px; font-weight: 300; letter-spacing: 0.1em; text-transform: uppercase; }
      &__date { font-size: 11px; color: #666; margin-top: 4px; }
    }
    .section-title {
      font-size: 11px; font-weight: 500; letter-spacing: 0.1em;
      text-transform: uppercase; margin-bottom: 16px;
    }
    .items-list { display: flex; flex-direction: column; }
    .item-row {
      display: grid;
      grid-template-columns: 1fr auto auto auto;
      gap: 24px;
      padding: 14px 0;
      border-bottom: 1px solid #E5E5E5;
      font-size: 12px;
      align-items: center;
      &__name { font-weight: 500; }
      &__qty, &__price { color: #666; }
      &__sub { font-weight: 500; text-align: right; }
    }
    .order-total {
      display: flex;
      justify-content: space-between;
      padding: 16px 0;
      font-size: 14px;
      font-weight: 500;
    }
    .info-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 24px; }
    .info-item {
      &__label { font-size: 10px; letter-spacing: 0.1em; text-transform: uppercase; color: #666; margin-bottom: 6px; }
      &__value { font-size: 12px; }
    }
    .stripe-card-wrapper {
      border-bottom: 1px solid #ccc;
      padding: 12px 0;
      margin-bottom: 16px;
    }
    .btn-pay {
      margin-top: 16px;
      padding: 14px 32px;
      font-size: 11px;
      letter-spacing: 0.2em;
      text-transform: uppercase;
      background: #1a1a1a;
      color: #fff;
      border: none;
      cursor: pointer;
      font-family: inherit;
      transition: all 0.2s;
      &:hover:not(:disabled) { background: #333; }
      &:disabled { opacity: 0.5; cursor: not-allowed; }
    }
    .alert-error {
      font-size: 11px; color: #c0392b; background: #fdf0ef;
      border-left: 2px solid #c0392b; padding: 10px 14px; margin-bottom: 16px;
    }
  `]
})
export class OrderDetailPage implements OnInit, OnDestroy {
  private route    = inject(ActivatedRoute);
  private orderApi = inject(OrderApi);
  private http     = inject(HttpClient);
  private router   = inject(Router);

  order          = signal<Order | null>(null);
  loading        = signal(true);
  error          = signal<string | null>(null);
  showPayment    = signal(false);
  loadingPayment = signal(false);
  payError       = signal<string | null>(null);

  private stripe: Stripe | null = null;
  private cardElement: StripeCardElement | null = null;
  private clientSecret = '';

  ngOnInit() {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.orderApi.getMyOrderById(id).subscribe({
      next: o  => { this.order.set(o as any); this.loading.set(false); },
      error: () => { this.error.set('Pedido no encontrado'); this.loading.set(false); },
    });
  }

  async initPayment() {
    this.loadingPayment.set(true);
    const orderId = this.order()!.id;

    this.http.post<{ clientSecret: string }>(
      'http://localhost:8080/api/my/payments/intent',
      { orderId }
    ).subscribe({
      next: async ({ clientSecret }) => {
        this.clientSecret = clientSecret;
        this.showPayment.set(true);
        this.loadingPayment.set(false);

        this.stripe = await loadStripe(STRIPE_PK);
        if (!this.stripe) return;

        const elements = this.stripe.elements({ clientSecret, locale: 'es' });
        this.cardElement = elements.create('card', {
          style: {
            base: { fontFamily: 'inherit', fontSize: '13px', color: '#1a1a1a', '::placeholder': { color: '#aaa' } }
          },
          hidePostalCode: true,
        });

        setTimeout(() => this.cardElement!.mount('#stripe-card-element-detail'), 100);
      },
      error: () => {
        this.loadingPayment.set(false);
        this.payError.set('Error iniciando el pago.');
      }
    });
  }

  async confirmPayment() {
    if (!this.stripe || !this.cardElement) return;
    this.loadingPayment.set(true);
    this.payError.set(null);

    const { error, paymentIntent } = await this.stripe.confirmCardPayment(
      this.clientSecret,
      { payment_method: { card: this.cardElement } }
    );

    if (error) {
      this.loadingPayment.set(false);
      this.payError.set(error.message ?? 'Error en el pago.');
      return;
    }

    if (paymentIntent?.status === 'succeeded') {
      this.router.navigateByUrl(`/my/checkout/confirm/${this.order()!.id}`);
    }
  }

  ngOnDestroy() { this.cardElement?.destroy(); }

  statusLabel(s: string) {
    const map: Record<string,string> = {
      PENDING: 'Pendiente', PAID: 'Pagado', FAILED: 'Fallido',
      PROCESSING: 'En proceso', SHIPPED: 'Enviado',
      DELIVERED: 'Entregado', CANCELLED: 'Cancelado'
    };
    return map[s] ?? s;
  }

  statusClass(s: string) { return { [`badge-el--${s.toLowerCase()}`]: true }; }
}