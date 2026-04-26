import { Component, OnInit, OnDestroy, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Title } from '@angular/platform-browser';
import {
  loadStripe,
  Stripe,
  StripeCardCvcElement,
  StripeCardExpiryElement,
  StripeCardNumberElement
} from '@stripe/stripe-js';
import { environment } from '../../../../environments/environment';

interface PaymentMethod {
  id: string;
  brand: string;
  last4: string;
  expMonth: number;
  expYear: number;
}

const API = `${environment.apiUrl}/api`;

@Component({
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './payment.page.html',
  styleUrl: './payment.page.scss',
})
export class PaymentPage implements OnInit, OnDestroy {
  private http  = inject(HttpClient);
  private title = inject(Title);

  methods     = signal<PaymentMethod[]>([]);
  loading     = signal(true);
  error       = signal<string | null>(null);

  showForm    = signal(false);
  savingCard  = signal(false);
  cardError   = signal<string | null>(null);
  cardNumberError = signal<string | null>(null);
  cardExpiryError = signal<string | null>(null);
  cardCvcError    = signal<string | null>(null);
  cardSuccess = signal(false);
  deletingId  = signal<string | null>(null);
  confirmDeleteId = signal<string | null>(null);
  showCvvHelp = signal(false);
  cardholderName = '';

  private stripe: Stripe | null = null;
  private cardNumberElement: StripeCardNumberElement | null = null;
  private cardExpiryElement: StripeCardExpiryElement | null = null;
  private cardCvcElement: StripeCardCvcElement | null = null;
  private clientSecret = '';

  ngOnInit(): void {
    this.title.setTitle('Elemental — Método de pago');
    this.loadMethods();
  }

  loadMethods(): void {
    this.loading.set(true);
    this.http.get<PaymentMethod[]>(`${API}/my/payment-methods`)
      .subscribe({
        next:  m  => { this.methods.set(m); this.loading.set(false); },
        error: () => { this.error.set('Error cargando métodos de pago.'); this.loading.set(false); }
      });
  }

  async openForm(): Promise<void> {
    this.showForm.set(true);
    this.cardError.set(null);
    this.clearFieldErrors();
    this.cardSuccess.set(false);

    this.http.post<{ clientSecret: string }>(
      `${API}/my/payment-methods/setup-intent`, {}
    ).subscribe({
      next: async ({ clientSecret }) => {
        this.clientSecret = clientSecret;
        this.stripe = await loadStripe(environment.stripePk);
        if (!this.stripe) return;

        const elements = this.stripe.elements({ locale: 'es' });
        const style = {
          base: {
            fontFamily: 'inherit',
            fontSize: '16px',
            color: '#111',
            '::placeholder': { color: 'transparent' }
          },
          invalid: {
            color: '#ff2b2b',
          }
        };

        this.destroyStripeElements();
        this.cardNumberElement = elements.create('cardNumber', { style, showIcon: false });
        this.cardExpiryElement = elements.create('cardExpiry', { style });
        this.cardCvcElement = elements.create('cardCvc', { style });

        this.cardNumberElement.on('change', e => this.cardNumberError.set(e.error?.message ?? null));
        this.cardExpiryElement.on('change', e => this.cardExpiryError.set(e.error?.message ?? null));
        this.cardCvcElement.on('change', e => this.cardCvcError.set(e.error?.message ?? null));

        setTimeout(() => {
          this.cardNumberElement!.mount('#stripe-card-number');
          this.cardExpiryElement!.mount('#stripe-card-expiry');
          this.cardCvcElement!.mount('#stripe-card-cvc');
        }, 100);
      },
      error: () => this.cardError.set('Error iniciando el formulario. Inténtalo de nuevo.')
    });
  }

  closeForm(): void {
    if (this.savingCard()) return;
    this.showForm.set(false);
    this.cardError.set(null);
    this.clearFieldErrors();
    this.cardholderName = '';
    this.destroyStripeElements();
    this.clientSecret = '';
  }

  async saveCard(): Promise<void> {
    if (!this.stripe || !this.cardNumberElement || !this.clientSecret) return;
    this.savingCard.set(true);
    this.cardError.set(null);
    this.clearFieldErrors();

    const { error } = await this.stripe.confirmCardSetup(this.clientSecret, {
      payment_method: {
        card: this.cardNumberElement,
        billing_details: {
          name: this.cardholderName.trim() || undefined,
        }
      }
    });

    if (error) {
      this.setStripeFieldError(error.code, error.message ?? 'Error guardando la tarjeta.');
      this.savingCard.set(false);
      return;
    }

    this.savingCard.set(false);
    this.cardSuccess.set(true);
    this.showForm.set(false);
    this.cardholderName = '';
    this.destroyStripeElements();
    this.clientSecret = '';

    setTimeout(() => {
      this.cardSuccess.set(false);
      this.loadMethods();
    }, 1500);
  }

  openConfirmDelete(id: string): void {
    this.confirmDeleteId.set(id);
  }

  cancelDelete(): void {
    this.confirmDeleteId.set(null);
  }

  toggleCvvHelp(): void {
    this.showCvvHelp.update(value => !value);
  }

  deleteMethod(id: string): void {
    this.deletingId.set(id);
    this.confirmDeleteId.set(null);
    this.http.delete(`${API}/my/payment-methods/${id}`)
      .subscribe({
        next:  () => { this.methods.update(list => list.filter(m => m.id !== id)); this.deletingId.set(null); },
        error: () => this.deletingId.set(null)
      });
  }

  brandLabel(brand: string): string {
    const map: Record<string, string> = {
      visa: 'Visa', mastercard: 'Mastercard',
      amex: 'American Express', discover: 'Discover'
    };
    return map[brand.toLowerCase()] ?? brand.toUpperCase();
  }

  ngOnDestroy(): void {
    this.destroyStripeElements();
  }

  private destroyStripeElements(): void {
    this.cardNumberElement?.destroy();
    this.cardExpiryElement?.destroy();
    this.cardCvcElement?.destroy();
    this.cardNumberElement = null;
    this.cardExpiryElement = null;
    this.cardCvcElement = null;
  }

  private clearFieldErrors(): void {
    this.cardNumberError.set(null);
    this.cardExpiryError.set(null);
    this.cardCvcError.set(null);
  }

  private setStripeFieldError(code: string | undefined, message: string): void {
    if (code?.includes('expiry')) {
      this.cardExpiryError.set(message);
      return;
    }

    if (code?.includes('cvc')) {
      this.cardCvcError.set(message);
      return;
    }

    this.cardNumberError.set(message);
  }
}
