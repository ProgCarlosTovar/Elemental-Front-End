import { Component, inject, signal, computed, OnDestroy, AfterViewInit, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { CartStore } from '../../../core/state/cart.store';
import { OrderApi } from '../../../core/api/order.api';
import { forkJoin, of } from 'rxjs';
import { loadStripe, Stripe, StripeElements, StripeCardElement } from '@stripe/stripe-js';
import { environment } from '../../../../environments/environment';

const STRIPE_PK = environment.stripePk;
const API = `${environment.apiUrl}/api`;

@Component({
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './checkout.page.html',
  styleUrl: './checkout.page.scss',
})
export class CheckoutPage implements OnDestroy, AfterViewInit {
  private fb       = inject(FormBuilder);
  private orderApi = inject(OrderApi);
  private http     = inject(HttpClient);
  cart = inject(CartStore);

  // ── Signals ────────────────────────────────────────────────
  loading       = signal(false);
  error         = signal<string | null>(null);
  step          = signal<'form' | 'payment'>('form');
  orderId       = signal<number | null>(null);
  showSuccess   = signal(false);
  showBreakdown = signal(false);
  searchResults = signal<any[]>([]);
  scrollThumb   = signal(0);

  // ── Computed ───────────────────────────────────────────────
  shipping      = computed(() => this.cart.total() >= 30 ? 0 : 4.95);
  shippingLabel = computed(() => this.cart.total() >= 30 ? 'GRATUITO' : '4,95 EUR');
  subtotal      = computed(() => this.cart.total());
  iva           = computed(() => this.cart.total() * 0.21);
  total         = computed(() => this.cart.total() + this.shipping());

  // ── Private ────────────────────────────────────────────────
  private stripe: Stripe | null = null;
  private elements: StripeElements | null = null;
  private cardElement: StripeCardElement | null = null;
  private clientSecret = '';
  private isDragging = false;
  private startX = 0;
  private scrollLeftPos = 0;
  private searchTimeout: any;

  @ViewChild('itemsGrid') itemsGridRef!: ElementRef<HTMLDivElement>;

  addressForm = this.fb.group({
    street:     ['', Validators.required],
    city:       ['', Validators.required],
    postalCode: ['', Validators.required],
    country:    ['España', Validators.required],
  });

  // ── Lifecycle ──────────────────────────────────────────────

  ngAfterViewInit() {
    const el = this.itemsGridRef?.nativeElement;
    if (el) {
      const percent = el.scrollWidth > el.clientWidth
        ? (el.clientWidth / el.scrollWidth) * 100
        : 100;
      this.scrollThumb.set(percent);
    }
  }

  ngOnDestroy() {
    this.cardElement?.destroy();
  }

  // ── Formulario ─────────────────────────────────────────────

  t(field: string) {
    const c = this.addressForm.get(field)!;
    return c.invalid && (c.dirty || c.touched);
  }

  // ── Autocomplete dirección ─────────────────────────────────

  onStreetInput(value: string) {
    clearTimeout(this.searchTimeout);
    if (value.length < 4) { this.searchResults.set([]); return; }
    this.searchTimeout = setTimeout(() => {
      this.http.get<any[]>(
        `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&countrycodes=es&q=${encodeURIComponent(value)}`
      ).subscribe(results => this.searchResults.set(results.slice(0, 5)));
    }, 400);
  }

  selectAddress(result: any) {
    const addr = result.address;
    this.addressForm.patchValue({
      street:     `${addr.road ?? ''} ${addr.house_number ?? ''}`.trim(),
      city:       addr.city ?? addr.town ?? addr.village ?? '',
      postalCode: addr.postcode ?? '',
    });
    this.searchResults.set([]);
  }

  // ── Fecha estimada ─────────────────────────────────────────

  getDeliveryDate(): string {
    const date = new Date();
    let diasHabiles = 0;
    while (diasHabiles < 3) {
      date.setDate(date.getDate() + 1);
      const dow = date.getDay();
      if (dow !== 0 && dow !== 6) diasHabiles++;
    }
    const days   = ['DOMINGO','LUNES','MARTES','MIÉRCOLES','JUEVES','VIERNES','SÁBADO'];
    const months = ['ENE','FEB','MAR','ABR','MAY','JUN','JUL','AGO','SEP','OCT','NOV','DIC'];
    return `${days[date.getDay()]} ${date.getDate()} ${months[date.getMonth()]}`;
  }

  // ── Drag to scroll ─────────────────────────────────────────

  onMouseDown(e: MouseEvent) {
    this.isDragging = true;
    this.startX = e.pageX - this.itemsGridRef.nativeElement.offsetLeft;
    this.scrollLeftPos = this.itemsGridRef.nativeElement.scrollLeft;
  }

  onMouseMove(e: MouseEvent) {
    if (!this.isDragging) return;
    e.preventDefault();
    const x = e.pageX - this.itemsGridRef.nativeElement.offsetLeft;
    this.itemsGridRef.nativeElement.scrollLeft = this.scrollLeftPos - (x - this.startX) * 1.5;
  }

  onMouseUp() { this.isDragging = false; }

  onScroll(e: Event) {
    const el = e.target as HTMLDivElement;
    const max = el.scrollWidth - el.clientWidth;
    this.scrollThumb.set(max > 0 ? (el.scrollLeft / max) * 100 : 0);
  }

  // ── Pago ───────────────────────────────────────────────────

  selectCard() {
    if (this.addressForm.invalid) {
      this.addressForm.markAllAsTouched();
      this.error.set('Debes introducir una dirección de envío antes de continuar.');
      return;
    }
    if (this.cart.items().length === 0) return;
    if (this.step() === 'payment') return;

    const sinStock = this.cart.items().filter(i => i.product.stock === 0);
    if (sinStock.length > 0) {
      this.error.set(`Sin stock: ${sinStock.map(i => i.product.name).join(', ')}. Elimínalos del carrito.`);
      return;
    }

    this.loading.set(true);
    this.error.set(null);

    const addr  = this.addressForm.value;
    const items = this.cart.items().filter(i => i.product.stock > 0) as any[];

    // PASO 1 — Limpiar carrito del backend
    this.http.get<any>(`${API}/my/cart`).subscribe({
      next: (cartResponse) => {
        const existingItems: any[] = cartResponse.items ?? [];
        const deleteRequests = existingItems.length > 0
          ? existingItems.map((i: any) => this.http.delete(`${API}/my/cart/items/${i.id}`))
          : [of(null)];

        forkJoin(deleteRequests).subscribe({
          next: () => {
            // PASO 2 — Añadir items actuales
            const addRequests = items.map(i =>
              this.http.post(`${API}/my/cart/items`, {
                productId: i.productId,
                quantity:  i.quantity,
                size:      i.size ?? null,
              })
            );

            forkJoin(addRequests).subscribe({
              next: () => {
                // PASO 3 — Guardar dirección
                this.http.post<any>(`${API}/my/addresses`, {
                  street:     addr.street,
                  city:       addr.city,
                  postalCode: addr.postalCode,
                  country:    addr.country,
                }).subscribe({
                  next: (address) => {
                    // PASO 4 — Crear pedido
                    this.orderApi.create({
                      addressId:   address.id,
                      payMethod:   'TARJETA',
                      items:       [],
                      total:       this.total(),
                      totalAmount: this.total(),
                    } as any).subscribe({
                      next: (order: any) => {
                        this.orderId.set(order.id);
                        this.initStripePayment(order.id);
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
              error: () => {
                this.loading.set(false);
                this.error.set('Error sincronizando el carrito.');
              }
            });
          },
          error: () => {
            this.loading.set(false);
            this.error.set('Error limpiando el carrito.');
          }
        });
      },
      error: () => {
        this.loading.set(false);
        this.error.set('Error obteniendo el carrito.');
      }
    });
  }

  // ── Stripe ─────────────────────────────────────────────────

  private async initStripePayment(orderId: number) {
    this.http.post<{ clientSecret: string }>(
      `${API}/my/payments/intent`,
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

        setTimeout(() => this.cardElement!.mount('#stripe-card-element'), 100);
      },
      error: () => {
        this.loading.set(false);
        this.error.set('Error iniciando el pago. Inténtalo de nuevo.');
      }
    });
  }

  async confirmPayment() {
    if (!this.stripe || !this.cardElement) return;

    this.loading.set(true);
    this.error.set(null);

    const { error, paymentIntent } = await this.stripe.confirmCardPayment(
      this.clientSecret,
      { payment_method: { card: this.cardElement } }
    );

    if (error) {
      this.loading.set(false);
      this.error.set(error.message ?? 'Error en el pago.');
      return;
    }

    if (paymentIntent?.status === 'succeeded') {
      this.cart.clear();
      this.showSuccess.set(true);
    }
  }
}