import { Component, inject, signal, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Router } from '@angular/router';
import { OrderApi } from '../../../../core/api/order.api';
import { Order } from '../../../../shared/models/order.model';
import { firstValueFrom } from 'rxjs';
import { loadStripe, Stripe, StripeCardElement } from '@stripe/stripe-js';
import { environment } from '../../../../../environments/environment';

const STRIPE_PK = environment.stripePk;
const API       = `${environment.apiUrl}/api`;

@Component({
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './order-detail.page.html',
  styleUrl:    './order-detail.page.scss',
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

  cancelling        = signal(false);
  cancelError       = signal<string | null>(null);
  showCancelConfirm = signal(false);

  private stripe: Stripe | null = null;
  private cardElement: StripeCardElement | null = null;
  private clientSecret = '';

  private get authHeaders(): HttpHeaders {
    const token = localStorage.getItem('token') ?? sessionStorage.getItem('token') ?? '';
    return new HttpHeaders({ Authorization: `Bearer ${token}` });
  }

  ngOnInit() {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.orderApi.getMyOrderById(id).subscribe({
      next:  o  => { this.order.set(o as any); this.loading.set(false); },
      error: () => { this.error.set('Pedido no encontrado'); this.loading.set(false); },
    });
  }

  async initPayment() {
    this.loadingPayment.set(true);
    const orderId = this.order()!.id;

    this.http.post<{ clientSecret: string }>(`${API}/my/payments/intent`, { orderId })
      .subscribe({
        next: async ({ clientSecret }) => {
          this.clientSecret = clientSecret;
          this.showPayment.set(true);
          this.loadingPayment.set(false);

          this.stripe = await loadStripe(STRIPE_PK);
          if (!this.stripe) return;

          const elements = this.stripe.elements({ clientSecret, locale: 'es' });
          this.cardElement = elements.create('card', {
            style: {
              base: {
                fontFamily: 'inherit',
                fontSize: '13px',
                color: '#1a1a1a',
                '::placeholder': { color: '#aaa' }
              }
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
      await firstValueFrom(
        this.http.post<void>(`${API}/my/payments/confirm`, {
          orderId: this.order()!.id,
          paymentMethodId: typeof paymentIntent.payment_method === 'string'
            ? paymentIntent.payment_method
            : paymentIntent.payment_method?.id ?? null,
        })
      );
      this.router.navigateByUrl(`/my/checkout/confirm/${this.order()!.id}`);
    }
  }

  cancelOrder(): void {
    const order = this.order();
    if (!order) return;
    this.cancelling.set(true);
    this.cancelError.set(null);

    this.http.put<any>(`${API}/my/orders/${order.id}/cancel`, {}, { headers: this.authHeaders })
      .subscribe({
        next: updated => {
          this.order.set(updated);
          this.cancelling.set(false);
          this.showCancelConfirm.set(false);
        },
        error: () => {
          this.cancelError.set('No se pudo cancelar el pedido.');
          this.cancelling.set(false);
          this.showCancelConfirm.set(false);
        }
      });
  }

  ngOnDestroy() { this.cardElement?.destroy(); }

  paymentMethodLabel(order: Order): string {
    if (order.cardBrand && order.cardLast4) {
      return `${this.brandLabel(order.cardBrand)} terminada en ${order.cardLast4}`;
    }
    const payMethod = (order.payMethod ?? '').trim();
    if (payMethod) {
      return this.payMethodLabelFromCode(payMethod);
    }
    if (order.status !== 'FAILED' && order.status !== 'CANCELLED') {
      return 'Tarjeta';
    }
    return '—';
  }

  private brandLabel(brand: string): string {
    const map: Record<string, string> = {
      visa: 'VISA',
      mastercard: 'Mastercard',
      amex: 'American Express',
      discover: 'Discover',
    };
    return map[brand.toLowerCase()] ?? brand.toUpperCase();
  }

  private payMethodLabelFromCode(payMethod: string): string {
    const normalized = payMethod.toUpperCase();
    const map: Record<string, string> = {
      TARJETA: 'Tarjeta',
      CARD: 'Tarjeta',
      PAYPAL: 'PayPal',
      BIZUM: 'Bizum',
    };
    return map[normalized] ?? `${payMethod.charAt(0).toUpperCase()}${payMethod.slice(1).toLowerCase()}`;
  }

  statusLabel(s: string): string {
    const map: Record<string, string> = {
      PENDING:    'Pendiente',
      PAID:       'Pagado',
      FAILED:     'Fallido',
      PROCESSING: 'En proceso',
      SHIPPED:    'En reparto',
      DELIVERED:  'Entregado',
      CANCELLED:  'Cancelado',
    };
    return map[s] ?? s;
  }

  statusClass(s: string): string {
    const map: Record<string, string> = {
      PENDING:    'od__badge--pending',
      PAID:       'od__badge--paid',
      FAILED:     'od__badge--failed',
      PROCESSING: 'od__badge--processing',
      SHIPPED:    'od__badge--shipped',
      DELIVERED:  'od__badge--delivered',
      CANCELLED:  'od__badge--cancelled',
    };
    return map[s] ?? '';
  }
}
