import { Component, OnInit, OnDestroy, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Title } from '@angular/platform-browser';
import { loadStripe, Stripe, StripeCardElement } from '@stripe/stripe-js';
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
  imports: [CommonModule],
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
  cardSuccess = signal(false);
  deletingId  = signal<string | null>(null);
  confirmDeleteId = signal<string | null>(null);

  private stripe:      Stripe | null = null;
  private cardElement: StripeCardElement | null = null;
  private clientSecret = '';

  ngOnInit(): void {
    this.title.setTitle('Elemental — Método de pago');
    this.loadMethods();
  }

  private get headers(): HttpHeaders {
    const token = localStorage.getItem('token') ?? sessionStorage.getItem('token') ?? '';
    return new HttpHeaders({ Authorization: `Bearer ${token}` });
  }

  loadMethods(): void {
    this.loading.set(true);
    this.http.get<PaymentMethod[]>(`${API}/my/payment-methods`, { headers: this.headers })
      .subscribe({
        next:  m  => { this.methods.set(m); this.loading.set(false); },
        error: () => { this.error.set('Error cargando métodos de pago.'); this.loading.set(false); }
      });
  }

  async openForm(): Promise<void> {
    this.showForm.set(true);
    this.cardError.set(null);
    this.cardSuccess.set(false);

    this.http.post<{ clientSecret: string }>(
      `${API}/my/payment-methods/setup-intent`, {}, { headers: this.headers }
    ).subscribe({
      next: async ({ clientSecret }) => {
        this.clientSecret = clientSecret;
        this.stripe = await loadStripe(environment.stripePk);
        if (!this.stripe) return;

        const elements = this.stripe.elements({ locale: 'es' });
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
        setTimeout(() => this.cardElement!.mount('#stripe-card-payment'), 100);
      },
      error: () => this.cardError.set('Error iniciando el formulario. Inténtalo de nuevo.')
    });
  }

  closeForm(): void {
    if (this.savingCard()) return;
    this.showForm.set(false);
    this.cardError.set(null);
    this.cardElement?.destroy();
    this.cardElement = null;
    this.clientSecret = '';
  }

  async saveCard(): Promise<void> {
    if (!this.stripe || !this.cardElement || !this.clientSecret) return;
    this.savingCard.set(true);
    this.cardError.set(null);

    const { error } = await this.stripe.confirmCardSetup(this.clientSecret, {
      payment_method: { card: this.cardElement }
    });

    if (error) {
      this.cardError.set(error.message ?? 'Error guardando la tarjeta.');
      this.savingCard.set(false);
      return;
    }

    this.savingCard.set(false);
    this.cardSuccess.set(true);
    this.showForm.set(false);
    this.cardElement?.destroy();
    this.cardElement = null;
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

  deleteMethod(id: string): void {
    this.deletingId.set(id);
    this.confirmDeleteId.set(null);
    this.http.delete(`${API}/my/payment-methods/${id}`, { headers: this.headers })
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
    this.cardElement?.destroy();
  }
}