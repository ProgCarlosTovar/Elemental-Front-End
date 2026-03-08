import { Component, inject, signal, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { CartStore } from '../../../core/state/cart.store';
import { OrderApi } from '../../../core/api/order.api';
import { loadStripe, Stripe, StripeElements, StripeCardElement } from '@stripe/stripe-js';

const STRIPE_PK = 'pk_test_51SycJvKDJfX3i5EmC9ipp06zFCAEy8s4we7CpQZ3PEaBU7ImG4y9jt77j2B7H1fLm7XQu1CM36jxVqOwaDUf09SI00W1JXYH6y'; // ← reemplaza con tu clave pública

@Component({
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './checkout.page.html',
  styleUrl: './checkout.page.scss',
})
export class CheckoutPage implements OnDestroy {
  private fb       = inject(FormBuilder);
  private orderApi = inject(OrderApi);
  private router   = inject(Router);
  private http     = inject(HttpClient);
  cart = inject(CartStore);

  loading      = signal(false);
  error        = signal<string | null>(null);
  selectedPay  = signal('TARJETA');
  step         = signal<'form' | 'payment'>('form'); // form = dirección, payment = stripe
  orderId      = signal<number | null>(null);

  private stripe: Stripe | null = null;
  private elements: StripeElements | null = null;
  private cardElement: StripeCardElement | null = null;
  private clientSecret = '';

  payMethods = [
    { label: 'Tarjeta de crédito / débito', value: 'TARJETA' },
    { label: 'Transferencia bancaria',       value: 'TRANSFERENCIA' },
    { label: 'Contra reembolso',             value: 'REEMBOLSO' },
  ];

  addressForm = this.fb.group({
    street:     ['', Validators.required],
    city:       ['', Validators.required],
    postalCode: ['', Validators.required],
    country:    ['España', Validators.required],
  });

  t(field: string) {
    const c = this.addressForm.get(field)!;
    return c.invalid && (c.dirty || c.touched);
  }

  // PASO 1: Crear pedido
placeOrder() {
  if (this.addressForm.invalid) { this.addressForm.markAllAsTouched(); return; }
  if (this.cart.items().length === 0) return;

  this.loading.set(true);
  this.error.set(null);

  const addr = this.addressForm.value;
  const items = this.cart.items() as any[];

  // PASO 1: Sincronizar items al carrito del backend
  const addRequests = items.map(i =>
    this.http.post('http://localhost:8080/api/my/cart/items', {
      productId: i.productId,
      quantity:  i.quantity,
      size:      i.size ?? null,
    })
  );

  import('rxjs').then(({ forkJoin }) => {
    forkJoin(addRequests).subscribe({
      next: () => {
        // PASO 2: Guardar dirección
        this.http.post<any>('http://localhost:8080/api/my/addresses', {
          street:     addr.street,
          city:       addr.city,
          postalCode: addr.postalCode,
          country:    addr.country,
        }).subscribe({
          next: (address) => {
            // PASO 3: Crear pedido
            this.orderApi.create({
              addressId:   address.id,
              payMethod:   this.selectedPay(),
              items:       [],
              total:       this.cart.total(),
              totalAmount: this.cart.total(),
            } as any).subscribe({
              next: (order: any) => {
                this.orderId.set(order.id);
                if (this.selectedPay() === 'TARJETA') {
                  this.initStripePayment(order.id);
                } else {
                  this.cart.clear();
                  this.router.navigateByUrl(`/my/checkout/confirm/${order.id}`);
                }
              },
              error: (e: any) => {
                this.loading.set(false);
                this.error.set(e?.error?.message ?? 'Error al crear el pedido.');
              }
            });
          },
          error: (e: any) => {
            this.loading.set(false);
            this.error.set(e?.error?.message ?? 'Error al guardar la dirección.');
          }
        });
      },
      error: (e: any) => {
        this.loading.set(false);
        this.error.set('Error sincronizando el carrito.');
      }
    });
  });
}

  // PASO 2: Inicializar Stripe
  private async initStripePayment(orderId: number) {
    this.http.post<{ clientSecret: string }>(
    'http://localhost:8080/api/my/payments/intent',
    { orderId }
    ).subscribe({
      next: async ({ clientSecret }) => {
        this.loading.set(false);
        this.step.set('payment');

        this.stripe = await loadStripe(STRIPE_PK);
        if (!this.stripe) return;

        this.clientSecret = clientSecret;
        this.elements = this.stripe.elements({ clientSecret, locale: 'es' });
        this.cardElement = this.elements.create('card', {
          style: {
            base: {
              fontFamily: 'inherit',
              fontSize: '13px',
              color: '#1a1a1a',
              '::placeholder': { color: '#aaa' },
            }
          },
          hidePostalCode: true,
        });

        setTimeout(() => {
          this.cardElement!.mount('#stripe-card-element');
        }, 100);
      },
      error: (e) => {
        this.loading.set(false);
        this.error.set('Error iniciando el pago. Inténtalo de nuevo.');
      }
    });
  }

  // PASO 3: Confirmar pago con Stripe
  async confirmPayment() {
    if (!this.stripe || !this.cardElement) return;

    this.loading.set(true);
    this.error.set(null);

    const { error, paymentIntent } = await this.stripe.confirmCardPayment(this.clientSecret,
      { payment_method: { card: this.cardElement } }
    );

    if (error) {
      this.loading.set(false);
      this.error.set(error.message ?? 'Error en el pago.');
      return;
    }

    if (paymentIntent?.status === 'succeeded') {
      this.cart.clear();
      this.router.navigateByUrl(`/my/checkout/confirm/${this.orderId()}`);
    }
  }

  ngOnDestroy() {
    this.cardElement?.destroy();
  }
}
