import { Component, inject, signal, computed, OnDestroy, AfterViewInit, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { CartStore } from '../../../core/state/cart.store';
import { OrderApi } from '../../../core/api/order.api';
import { forkJoin, of } from 'rxjs';
import { loadStripe, Stripe, StripeElements, StripeCardElement } from '@stripe/stripe-js';
import { environment } from '../../../../environments/environment';

const STRIPE_PK = environment.stripePk;
const API = `${environment.apiUrl}/api`;

interface SavedCard {
  id: string;
  brand: string;
  last4: string;
  expMonth: number;
  expYear: number;
}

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

  // ── Tarjetas guardadas ─────────────────────────────────────
  savedCards      = signal<SavedCard[]>([]);
  selectedCardId  = signal<string | null>(null); // null = nueva tarjeta
  saveNewCard     = signal(false);
  useNewCard      = signal(false); // forzar nueva tarjeta aunque haya guardadas

  // ── Computed ───────────────────────────────────────────────
  shipping      = computed(() => this.cart.total() >= 30 ? 0 : 4.95);
  shippingLabel = computed(() => this.cart.total() >= 30 ? 'GRATUITO' : '4,95 EUR');
  subtotal      = computed(() => this.cart.total());
  iva           = computed(() => this.cart.total() * 0.21);
  total         = computed(() => this.cart.total() + this.shipping());
  hasSavedCards = computed(() => this.savedCards().length > 0);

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

  private get authHeaders(): HttpHeaders {
    const token = localStorage.getItem('token') ?? sessionStorage.getItem('token') ?? '';
    return new HttpHeaders({ Authorization: `Bearer ${token}` });
  }

  // ── Lifecycle ──────────────────────────────────────────────

  ngAfterViewInit() {
    const el = this.itemsGridRef?.nativeElement;
    if (el) {
      const percent = el.scrollWidth > el.clientWidth
        ? (el.clientWidth / el.scrollWidth) * 100
        : 100;
      this.scrollThumb.set(percent);
    }
    // Cargar tarjetas guardadas al iniciar
    this.loadSavedCards();
  }

  ngOnDestroy() {
    this.cardElement?.destroy();
  }

  // ── Tarjetas guardadas ─────────────────────────────────────

  private loadSavedCards(): void {
    this.http.get<SavedCard[]>(`${API}/my/payment-methods`, { headers: this.authHeaders })
      .subscribe({
        next: cards => {
          this.savedCards.set(cards);
          // Preseleccionar la primera tarjeta si hay alguna
          if (cards.length > 0) {
            this.selectedCardId.set(cards[0].id);
          }
        },
        error: () => {} // silencioso — si no hay tarjetas simplemente no se muestran
      });
  }

  selectSavedCard(id: string): void {
    this.selectedCardId.set(id);
    this.useNewCard.set(false);
  }

  selectNewCard(): void {
    this.selectedCardId.set(null);
    this.useNewCard.set(true);
    // Montar el elemento de Stripe si ya estamos en el paso de pago
    if (this.step() === 'payment') {
      setTimeout(() => this.mountCardElement(), 100);
    }
  }

  brandLabel(brand: string): string {
    const map: Record<string, string> = {
      visa: 'VISA', mastercard: 'MASTERCARD',
      amex: 'AMEX', discover: 'DISCOVER'
    };
    return map[brand.toLowerCase()] ?? brand.toUpperCase();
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

    this.http.get<any>(`${API}/my/cart`, { headers: this.authHeaders }).subscribe({
      next: (cartResponse) => {
        const existingItems: any[] = cartResponse.items ?? [];
        const deleteRequests = existingItems.length > 0
          ? existingItems.map((i: any) => this.http.delete(`${API}/my/cart/items/${i.id}`, { headers: this.authHeaders }))
          : [of(null)];

        forkJoin(deleteRequests).subscribe({
          next: () => {
            const addRequests = items.map(i =>
              this.http.post(`${API}/my/cart/items`, {
                productId: i.productId,
                quantity:  i.quantity,
                size:      i.size ?? null,
              }, { headers: this.authHeaders })
            );

            forkJoin(addRequests).subscribe({
              next: () => {
                this.http.post<any>(`${API}/my/addresses`, {
                  street:     addr.street,
                  city:       addr.city,
                  postalCode: addr.postalCode,
                  country:    addr.country,
                }, { headers: this.authHeaders }).subscribe({
                  next: (address) => {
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
              error: () => { this.loading.set(false); this.error.set('Error sincronizando el carrito.'); }
            });
          },
          error: () => { this.loading.set(false); this.error.set('Error limpiando el carrito.'); }
        });
      },
      error: () => { this.loading.set(false); this.error.set('Error obteniendo el carrito.'); }
    });
  }

  // ── Stripe ─────────────────────────────────────────────────

  private async initStripePayment(orderId: number) {
    this.http.post<{ clientSecret: string }>(
      `${API}/my/payments/intent`,
      { orderId },
      { headers: this.authHeaders }
    ).subscribe({
      next: async ({ clientSecret }) => {
        this.loading.set(false);
        this.step.set('payment');
        this.clientSecret = clientSecret;

        this.stripe = await loadStripe(STRIPE_PK);
        if (!this.stripe) return;

        // Si no hay tarjetas guardadas o el usuario quiere nueva tarjeta, montar el elemento
        if (!this.hasSavedCards() || this.useNewCard()) {
          this.useNewCard.set(true);
          setTimeout(() => this.mountCardElement(), 100);
        }
      },
      error: () => {
        this.loading.set(false);
        this.error.set('Error iniciando el pago. Inténtalo de nuevo.');
      }
    });
  }

  private mountCardElement(): void {
    if (!this.stripe) return;
    if (this.cardElement) { this.cardElement.destroy(); }

    this.elements = this.stripe.elements({ locale: 'es' });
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
    setTimeout(() => this.cardElement!.mount('#stripe-card-element'), 50);
  }

  async confirmPayment() {
    if (!this.stripe) return;

    this.loading.set(true);
    this.error.set(null);

    // ── Pagar con tarjeta guardada ──────────────────────────
    if (this.selectedCardId() && !this.useNewCard()) {
      const { error, paymentIntent } = await this.stripe.confirmCardPayment(
        this.clientSecret,
        { payment_method: this.selectedCardId()! }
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
      return;
    }

    // ── Pagar con tarjeta nueva ─────────────────────────────
    if (!this.cardElement) return;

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
      // Guardar tarjeta si el usuario lo pidió
      if (this.saveNewCard() && paymentIntent.payment_method) {
        this.http.post(`${API}/my/payment-methods/setup-intent`, {}, { headers: this.authHeaders })
          .subscribe(); // best-effort, no bloqueamos
      }
      this.cart.clear();
      this.showSuccess.set(true);
    }
  }
}