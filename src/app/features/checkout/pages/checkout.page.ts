import { Component, inject, signal, computed, OnDestroy, AfterViewInit, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { CartStore } from '../../../core/state/cart.store';
import { OrderApi } from '../../../core/api/order.api';
import { AddressApi } from '../../../core/api/address.api';
import { Address } from '../../../shared/models/order.model';
import { NotificationService } from '../../../core/state/notification.service';
import { forkJoin, from, of, switchMap } from 'rxjs';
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
  private readonly fb                  = inject(FormBuilder);
  private readonly orderApi            = inject(OrderApi);
  private readonly http                = inject(HttpClient);
  private readonly addressApi          = inject(AddressApi);
  private readonly notificationService = inject(NotificationService);
  readonly cart = inject(CartStore);

  // ── Signals ────────────────────────────────────────────────
  loading       = signal(false);
  error         = signal<string | null>(null);
  step          = signal<'form' | 'payment'>('form');
  orderId       = signal<number | null>(null);
  showSuccess   = signal(false);
  showBreakdown = signal(false);
  searchResults = signal<any[]>([]);
  scrollThumb   = signal(0);

  // ── Direcciones guardadas ──────────────────────────────────
  savedAddresses   = signal<Address[]>([]);
  selectedAddrId   = signal<number | null>(null);
  useNewAddr       = signal(false);
  saveAddress      = signal(false);

  // ── Tarjetas guardadas ─────────────────────────────────────
  savedCards     = signal<SavedCard[]>([]);
  selectedCardId = signal<string | null>(null);
  saveNewCard    = signal(false);
  useNewCard     = signal(false);

  // ── Computed ───────────────────────────────────────────────
  shipping          = computed(() => this.cart.total() >= 30 ? 0 : 4.95);
  shippingLabel     = computed(() => this.cart.total() >= 30 ? 'GRATUITO' : '4,95 EUR');
  subtotal          = computed(() => this.cart.total());
  iva               = computed(() => this.cart.total() * 0.21);
  total             = computed(() => this.cart.total() + this.shipping());
  hasSavedCards     = computed(() => this.savedCards().length > 0);
  hasSavedAddresses = computed(() => this.savedAddresses().length > 0);
  showAddressForm   = computed(() => !this.hasSavedAddresses() || this.useNewAddr());

  // ── Private ────────────────────────────────────────────────
  private stripe: Stripe | null = null;
  private elements: StripeElements | null = null;
  private cardElement: StripeCardElement | null = null;
  private clientSecret = '';
  private isDragging = false;
  private startX = 0;
  private scrollLeftPos = 0;
  private searchTimeout: ReturnType<typeof setTimeout> | null = null;

  @ViewChild('itemsGrid') itemsGridRef!: ElementRef<HTMLDivElement>;

  addressForm = this.fb.group({
    street:     ['', Validators.required],
    city:       ['', Validators.required],
    postalCode: ['', Validators.required],
    country:    ['España', Validators.required],
  });

  // ── Lifecycle ──────────────────────────────────────────────

  ngAfterViewInit(): void {
    const el = this.itemsGridRef?.nativeElement;
    if (el) {
      const percent = el.scrollWidth > el.clientWidth
        ? (el.clientWidth / el.scrollWidth) * 100
        : 100;
      this.scrollThumb.set(percent);
    }
    this.loadSavedCards();
    this.loadSavedAddresses();
  }

  ngOnDestroy(): void {
    this.cardElement?.destroy();
    this.cardElement = null;
    this.elements    = null;
    this.stripe      = null;
  }

  // ── Tarjetas guardadas ─────────────────────────────────────

  private loadSavedCards(): void {
    this.http.get<SavedCard[]>(`${API}/my/payment-methods`).subscribe({
      next: cards => {
        this.savedCards.set(cards);
        if (cards.length > 0) {
          this.selectedCardId.set(cards[0].id);
        }
      },
      error: () => {},
    });
  }

  private loadSavedAddresses(): void {
    this.addressApi.getAll().subscribe({
      next: addrs => {
        this.savedAddresses.set(addrs);
        if (addrs.length > 0) {
          this.selectedAddrId.set(addrs[0].id);
        }
      },
      error: () => {},
    });
  }

  selectSavedAddress(id: number): void {
    this.selectedAddrId.set(id);
    this.useNewAddr.set(false);
  }

  selectNewAddress(): void {
    this.selectedAddrId.set(null);
    this.useNewAddr.set(true);
  }

  selectSavedCard(id: string): void {
    this.selectedCardId.set(id);
    this.useNewCard.set(false);
  }

  selectNewCard(): void {
    this.selectedCardId.set(null);
    this.useNewCard.set(true);
    if (this.step() === 'payment') {
      setTimeout(() => this.mountCardElement(), 100);
    }
  }

  brandLabel(brand: string): string {
    const map: Record<string, string> = {
      visa: 'VISA', mastercard: 'MASTERCARD',
      amex: 'AMEX', discover: 'DISCOVER',
    };
    return map[brand.toLowerCase()] ?? brand.toUpperCase();
  }

  // ── Formulario ─────────────────────────────────────────────

  t(field: string): boolean {
    const c = this.addressForm.get(field)!;
    return c.invalid && (c.dirty || c.touched);
  }

  private scrollToFirstError(): void {
    const firstInvalid = document.querySelector('form .ng-invalid') as HTMLElement | null;
    firstInvalid?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    firstInvalid?.focus();
  }

  // ── Autocomplete dirección ─────────────────────────────────

  onStreetInput(value: string): void {
    if (this.searchTimeout) clearTimeout(this.searchTimeout);
    if (value.length < 4) { this.searchResults.set([]); return; }
    this.searchTimeout = setTimeout(() => {
      this.http.get<any[]>(
        `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&countrycodes=es&q=${encodeURIComponent(value)}`
      ).subscribe(results => this.searchResults.set(results.slice(0, 5)));
    }, 400);
  }

  selectAddress(result: any): void {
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

  onMouseDown(e: MouseEvent): void {
    this.isDragging    = true;
    this.startX        = e.pageX - this.itemsGridRef.nativeElement.offsetLeft;
    this.scrollLeftPos = this.itemsGridRef.nativeElement.scrollLeft;
  }

  onMouseMove(e: MouseEvent): void {
    if (!this.isDragging) return;
    e.preventDefault();
    const x = e.pageX - this.itemsGridRef.nativeElement.offsetLeft;
    this.itemsGridRef.nativeElement.scrollLeft = this.scrollLeftPos - (x - this.startX) * 1.5;
  }

  onMouseUp(): void { this.isDragging = false; }

  onScroll(e: Event): void {
    const el  = e.target as HTMLDivElement;
    const max = el.scrollWidth - el.clientWidth;
    this.scrollThumb.set(max > 0 ? (el.scrollLeft / max) * 100 : 0);
  }

  // ── Pago ───────────────────────────────────────────────────

  selectCard(): void {
    // Validar formulario solo si el usuario escribe una dirección nueva
    if (this.showAddressForm()) {
      if (this.addressForm.invalid) {
        this.addressForm.markAllAsTouched();
        this.scrollToFirstError();
        this.error.set('Debes introducir una dirección de envío antes de continuar.');
        return;
      }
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
    const items = [...this.cart.items().filter(i => i.product.stock > 0)];

    this.http.get<any>(`${API}/my/cart`).pipe(
      switchMap(cartResponse => {
        const existing: any[] = cartResponse.items ?? [];
        if (existing.length === 0) return of(null);
        return forkJoin(existing.map((i: any) => this.http.delete(`${API}/my/cart/items/${i.id}`)));
      }),
      switchMap(() => forkJoin(
        items.map(i => this.http.post(`${API}/my/cart/items`, {
          productId: i.productId,
          quantity:  i.quantity,
          size:      i.size ?? null,
        }))
      )),
      switchMap(() => {
        const base: any = { payMethod: 'TARJETA', items: [], total: this.total(), totalAmount: this.total() };

        // Caso 1: dirección guardada seleccionada
        if (!this.showAddressForm() && this.selectedAddrId() !== null) {
          return this.orderApi.create({ ...base, addressId: this.selectedAddrId()! });
        }

        // Caso 2: dirección nueva + checkbox guardar → guardar primero, luego pedido
        if (this.saveAddress()) {
          return this.http.post<any>(`${API}/my/addresses`, {
            street: addr.street, city: addr.city, postalCode: addr.postalCode, country: addr.country,
          }).pipe(
            switchMap(address => this.orderApi.create({ ...base, addressId: address.id }))
          );
        }

        // Caso 3: dirección nueva sin guardar → inline en el pedido
        return this.orderApi.create({
          ...base, street: addr.street, city: addr.city, postalCode: addr.postalCode, country: addr.country,
        });
      }),
    ).subscribe({
      next: (order: any) => {
        this.orderId.set(order.id);
        this.initStripePayment(order.id);
      },
      error: (e: any) => {
        this.loading.set(false);
        this.error.set(e?.error?.message ?? 'Error procesando el pedido.');
      },
    });
  }

  // ── Stripe ─────────────────────────────────────────────────

  private initStripePayment(orderId: number): void {
    this.http.post<{ clientSecret: string }>(`${API}/my/payments/intent`, { orderId }).pipe(
      switchMap(({ clientSecret }) => {
        this.clientSecret = clientSecret;
        return from(loadStripe(STRIPE_PK));
      }),
    ).subscribe({
      next: stripeInstance => {
        this.loading.set(false);
        this.step.set('payment');
        this.stripe = stripeInstance;

        if (!this.hasSavedCards() || this.useNewCard()) {
          this.useNewCard.set(true);
          setTimeout(() => this.mountCardElement(), 100);
        }
      },
      error: () => {
        this.loading.set(false);
        this.error.set('Error iniciando el pago. Inténtalo de nuevo.');
      },
    });
  }

  private mountCardElement(): void {
    if (!this.stripe) return;
    if (this.cardElement) {
      this.cardElement.destroy();
      this.cardElement = null;
    }

    this.elements = this.stripe.elements({ locale: 'es' });
    this.cardElement = this.elements.create('card', {
      style: {
        base: {
          fontFamily: 'inherit',
          fontSize: '13px',
          color: '#1a1a1a',
          '::placeholder': { color: '#aaa' },
        },
      },
      hidePostalCode: true,
    });
    setTimeout(() => this.cardElement?.mount('#stripe-card-element'), 50);
  }

  async confirmPayment(): Promise<void> {
    if (!this.stripe) return;

    this.loading.set(true);
    this.error.set(null);

    // ── Pagar con tarjeta guardada ──────────────────────────
    if (this.selectedCardId() && !this.useNewCard()) {
      const { error, paymentIntent } = await this.stripe.confirmCardPayment(
        this.clientSecret,
        { payment_method: this.selectedCardId()! }
      );

      this.loading.set(false);
      if (error) { this.error.set(error.message ?? 'Error en el pago.'); return; }
      if (paymentIntent?.status === 'succeeded') {
        this.cart.clear();
        this.notificationService.refresh();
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

    this.loading.set(false);
    if (error) { this.error.set(error.message ?? 'Error en el pago.'); return; }

    if (this.saveNewCard() && paymentIntent.payment_method) {
      this.http.post(`${API}/my/payment-methods`, {
        paymentMethodId: paymentIntent.payment_method
      }).subscribe();
    }

    if (paymentIntent?.status === 'succeeded') {
      this.cart.clear();
      this.notificationService.refresh();
      this.showSuccess.set(true);
    }
  }
}
