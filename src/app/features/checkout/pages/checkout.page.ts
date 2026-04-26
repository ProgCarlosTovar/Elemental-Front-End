import { Component, inject, signal, computed, OnDestroy, AfterViewInit, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { CartStore } from '../../../core/state/cart.store';
import { OrderApi } from '../../../core/api/order.api';
import { AddressApi } from '../../../core/api/address.api';
import { Address, OrderRequest } from '../../../shared/models/order.model';
import { NotificationService } from '../../../core/state/notification.service';
import { firstValueFrom, forkJoin, of, switchMap } from 'rxjs';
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

interface NominatimAddress {
  road?: string;
  house_number?: string;
  city?: string;
  town?: string;
  village?: string;
  postcode?: string;
}

interface NominatimResult {
  place_id: number;
  address: NominatimAddress;
  display_name: string;
}

interface BackendCartResponse {
  items?: Array<{ id: number }>;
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

  loading       = signal(false);
  error         = signal<string | null>(null);
  step          = signal<'form' | 'payment'>('form');
  orderId       = signal<number | null>(null);
  showSuccess   = signal(false);
  showBreakdown = signal(false);
  searchResults = signal<NominatimResult[]>([]);
  scrollThumb   = signal(0);

  savedAddresses   = signal<Address[]>([]);
  selectedAddrId   = signal<number | null>(null);
  useNewAddr       = signal(false);
  saveAddress      = signal(false);

  savedCards     = signal<SavedCard[]>([]);
  selectedCardId = signal<string | null>(null);
  saveNewCard    = signal(false);
  useNewCard     = signal(false);

  shipping          = computed(() => this.cart.total() >= 30 ? 0 : 4.95);
  shippingLabel     = computed(() => this.cart.total() >= 30 ? 'GRATUITO' : '4,95 EUR');
  subtotal          = computed(() => this.cart.total());
  iva               = computed(() => this.cart.total() * 0.21);
  total             = computed(() => this.cart.total() + this.shipping());
  hasSavedCards     = computed(() => this.savedCards().length > 0);
  hasSavedAddresses = computed(() => this.savedAddresses().length > 0);
  showAddressForm   = computed(() => !this.hasSavedAddresses() || this.useNewAddr());

  private stripe: Stripe | null = null;
  private elements: StripeElements | null = null;
  private cardElement: StripeCardElement | null = null;
  private clientSecret = '';
  private intentSavePaymentMethod: boolean | null = null;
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

  t(field: string): boolean {
    const c = this.addressForm.get(field)!;
    return c.invalid && (c.dirty || c.touched);
  }

  private scrollToFirstError(): void {
    const firstInvalid = document.querySelector('form .ng-invalid') as HTMLElement | null;
    firstInvalid?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    firstInvalid?.focus();
  }

  onStreetInput(event: Event): void {
    const value = this.inputValue(event);
    if (this.searchTimeout) clearTimeout(this.searchTimeout);
    if (value.length < 4) { this.searchResults.set([]); return; }
    this.searchTimeout = setTimeout(() => {
      this.http.get<NominatimResult[]>(
        `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&countrycodes=es&q=${encodeURIComponent(value)}`
      ).subscribe(results => this.searchResults.set(results.slice(0, 5)));
    }, 400);
  }

  selectAddress(result: NominatimResult): void {
    const addr = result.address;
    this.addressForm.patchValue({
      street:     `${addr.road ?? ''} ${addr.house_number ?? ''}`.trim(),
      city:       addr.city ?? addr.town ?? addr.village ?? '',
      postalCode: addr.postcode ?? '',
    });
    this.searchResults.set([]);
  }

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

  private validateCheckoutBeforePayment(): boolean {
    if (this.showAddressForm()) {
      if (this.addressForm.invalid) {
        this.addressForm.markAllAsTouched();
        this.scrollToFirstError();
        this.error.set('Debes introducir una dirección de envío antes de continuar.');
        return false;
      }
    }

    if (this.cart.items().length === 0) return false;

    const sinStock = this.cart.items().filter(i => i.product.stock === 0);
    if (sinStock.length > 0) {
      this.error.set(`Sin stock: ${sinStock.map(i => i.product.name).join(', ')}. Elimínalos del carrito.`);
      return false;
    }

    this.error.set(null);
    return true;
  }

  private async ensureStripeLoaded(): Promise<boolean> {
    if (this.stripe) return true;
    this.stripe = await loadStripe(STRIPE_PK);
    if (!this.stripe) {
      this.error.set('Error iniciando el pago. Inténtalo de nuevo.');
      return false;
    }
    return true;
  }

  selectCard(): void {
    if (!this.validateCheckoutBeforePayment()) return;
    if (this.step() === 'payment') return;

    this.step.set('payment');

    void (async () => {
      const stripeReady = await this.ensureStripeLoaded();
      if (!stripeReady) {
        this.step.set('form');
        return;
      }

      if (!this.hasSavedCards() || this.useNewCard()) {
        this.useNewCard.set(true);
        setTimeout(() => this.mountCardElement(), 100);
      }
    })();
  }

  private async createPendingOrder(): Promise<number> {
    const addr  = this.addressForm.value;
    const items = [...this.cart.items().filter(i => i.product.stock > 0)];

    const order = await firstValueFrom(this.http.get<BackendCartResponse>(`${API}/my/cart`).pipe(
      switchMap(cartResponse => {
        const existing = cartResponse.items ?? [];
        if (existing.length === 0) return of([]);
        return forkJoin(existing.map(i => this.http.delete(`${API}/my/cart/items/${i.id}`)));
      }),
      switchMap(() => forkJoin(
        items.map(i => this.http.post(`${API}/my/cart/items`, {
          productId: i.productId,
          quantity:  i.quantity,
          size:      i.size ?? null,
        }))
      )),
      switchMap(() => {
        const base: OrderRequest = { payMethod: 'TARJETA' };

        if (!this.showAddressForm() && this.selectedAddrId() !== null) {
          return this.orderApi.create({ ...base, addressId: this.selectedAddrId()! });
        }

        return this.http.post<Address>(`${API}/my/addresses`, {
          street:     addr.street,
          city:       addr.city,
          postalCode: addr.postalCode,
          country:    addr.country,
        }).pipe(
          switchMap(address => this.orderApi.create({ ...base, addressId: address.id }))
        );
      }),
    ));

    this.orderId.set(order.id);
    return order.id;
  }

  private async initStripePayment(orderId: number, savePaymentMethod: boolean): Promise<void> {
    const { clientSecret } = await firstValueFrom(
      this.http.post<{ clientSecret: string }>(`${API}/my/payments/intent`, {
        orderId,
        savePaymentMethod,
      })
    );
    this.clientSecret = clientSecret;
    this.intentSavePaymentMethod = savePaymentMethod;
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

  private selectedSavedCard(): SavedCard | null {
    const selectedId = this.selectedCardId();
    if (!selectedId) return null;
    return this.savedCards().find(card => card.id === selectedId) ?? null;
  }

  private paymentMethodIdFromIntent(paymentIntent: { payment_method?: string | { id?: string } | null }): string | null {
    const method = paymentIntent.payment_method;
    if (typeof method === 'string') return method;
    return method?.id ?? null;
  }

  private async savePaymentMethod(paymentMethodId: string): Promise<void> {
    await firstValueFrom(
      this.http.post<void>(`${API}/my/payment-methods`, { paymentMethodId })
    );
  }

  private async finalizeSuccessfulPayment(
    orderId: number,
    snapshot?: { paymentMethodId?: string | null; cardBrand?: string | null; cardLast4?: string | null }
  ): Promise<void> {
    await firstValueFrom(
      this.http.post<void>(`${API}/my/payments/confirm`, {
        orderId,
        paymentMethodId: snapshot?.paymentMethodId ?? null,
        cardBrand: snapshot?.cardBrand ?? null,
        cardLast4: snapshot?.cardLast4 ?? null,
      })
    );
    this.cart.clear();
    this.notificationService.refresh();
    this.showSuccess.set(true);
  }

  async confirmPayment(): Promise<void> {
    if (!this.validateCheckoutBeforePayment()) return;

    const stripeReady = await this.ensureStripeLoaded();
    if (!stripeReady || !this.stripe) return;

    this.loading.set(true);
    this.error.set(null);

    try {
      const orderId = this.orderId() ?? await this.createPendingOrder();
      const shouldSaveNewCard = this.useNewCard() && this.saveNewCard();

      if (!this.clientSecret || this.intentSavePaymentMethod !== shouldSaveNewCard) {
        await this.initStripePayment(orderId, shouldSaveNewCard);
      }

      if (this.selectedCardId() && !this.useNewCard()) {
        const { error, paymentIntent } = await this.stripe.confirmCardPayment(
          this.clientSecret,
          { payment_method: this.selectedCardId()! }
        );

        this.loading.set(false);
        if (error) { this.error.set(error.message ?? 'Error en el pago.'); return; }
        if (paymentIntent?.status === 'succeeded') {
          const selectedCard = this.selectedSavedCard();
          await this.finalizeSuccessfulPayment(orderId, {
            paymentMethodId: this.paymentMethodIdFromIntent(paymentIntent) ?? selectedCard?.id ?? null,
            cardBrand: selectedCard?.brand ?? null,
            cardLast4: selectedCard?.last4 ?? null,
          });
        }
        return;
      }

      if (!this.cardElement) {
        setTimeout(() => this.mountCardElement(), 100);
        this.loading.set(false);
        this.error.set('Completa los datos de la tarjeta antes de realizar el pago.');
        return;
      }

      const { error, paymentIntent } = await this.stripe.confirmCardPayment(
        this.clientSecret,
        { payment_method: { card: this.cardElement } }
      );

      this.loading.set(false);
      if (error) { this.error.set(error.message ?? 'Error en el pago.'); return; }

      if (paymentIntent?.status === 'succeeded') {
        const paymentMethodId = this.paymentMethodIdFromIntent(paymentIntent);

        await this.finalizeSuccessfulPayment(orderId, {
          paymentMethodId,
        });

        if (shouldSaveNewCard && paymentMethodId) {
          await this.trySavePaymentMethod(paymentMethodId);
        }
      }
    } catch (e: unknown) {
      this.loading.set(false);
      const message = this.getErrorMessage(e);
      this.error.set(message ?? 'Error procesando el pedido.');
    }
  }

  private getErrorMessage(error: unknown): string | null {
    if (typeof error !== 'object' || error === null || !('error' in error)) return null;
    const response = error as { error?: { message?: unknown } };
    return typeof response.error?.message === 'string' ? response.error.message : null;
  }

  private inputValue(event: Event): string {
    return event.target instanceof HTMLInputElement ? event.target.value : '';
  }

  private async trySavePaymentMethod(paymentMethodId: string): Promise<void> {
    try {
      await this.savePaymentMethod(paymentMethodId);
    } catch {
      this.error.set('Compra realizada, pero no se pudo guardar la tarjeta en métodos de pago.');
    }
  }
}
