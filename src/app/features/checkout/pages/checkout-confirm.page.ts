import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../environments/environment';
import { NotificationService } from '../../../core/state/notification.service';

const API = `${environment.apiUrl}/api`;

@Component({
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="container-el page confirm-page">
      <div class="confirm-box" *ngIf="order()">
        <div class="confirm-box__icon">✓</div>
        <h1 class="confirm-box__title">Pedido confirmado</h1>
        <p class="confirm-box__id">Nº {{ order()!.id }}</p>
        <p class="confirm-box__text">
          Hemos recibido tu pedido. Recibirás una confirmación en
          <strong>{{ order()!.customerEmail }}</strong>.
        </p>
        <div class="confirm-box__detail">
          <div class="confirm-row" *ngFor="let item of order()!.items">
            <span>{{ item.productName }} × {{ item.quantity }}</span>
            <span>{{ item.unitPrice * item.quantity | number:'1.2-2' }} €</span>
          </div>
          <hr>
          <div class="confirm-row confirm-row--total">
            <span>Total</span>
            <span>{{ order()!.totalAmount | number:'1.2-2' }} €</span>
          </div>
        </div>
        <div class="confirm-box__actions">
          <a class="btn-confirm btn-confirm--primary" routerLink="/my/orders">Ver mis pedidos</a>
          <a class="btn-confirm btn-confirm--secondary" routerLink="/">Seguir comprando</a>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .confirm-page { display: flex; justify-content: center; }
    .confirm-box {
      max-width: 480px; width: 100%; text-align: center; padding: 48px 0;
      &__icon {
        width: 64px; height: 64px; border-radius: 50%; background: #000;
        color: #fff; font-size: 28px; display: flex; align-items: center;
        justify-content: center; margin: 0 auto 24px;
      }
      &__title { font-size: 18px; font-weight: 300; letter-spacing: 0.15em; text-transform: uppercase; margin-bottom: 8px; }
      &__id { font-size: 11px; color: #666; letter-spacing: 0.1em; margin-bottom: 16px; }
      &__text { font-size: 12px; color: #666; line-height: 1.8; margin-bottom: 32px; }
      &__detail { background: #F5F5F5; padding: 24px; margin-bottom: 32px; text-align: left; }
      &__actions { display: flex; gap: 12px; justify-content: center; flex-wrap: wrap; }
    }
    .confirm-row {
      display: flex; justify-content: space-between; font-size: 12px; margin-bottom: 10px; color: #666;
      &--total { font-size: 14px; font-weight: 500; color: #000; margin-top: 4px; }
    }
    .btn-confirm {
      padding: 12px 24px; font-size: 11px; letter-spacing: 0.15em;
      text-transform: uppercase; text-decoration: none; cursor: pointer;
      font-family: inherit; transition: all 0.2s;
      &--primary { background: #1a1a1a; color: #fff; border: 1px solid #1a1a1a; &:hover { background: #333; } }
      &--secondary { background: #fff; color: #1a1a1a; border: 1px solid #1a1a1a; &:hover { background: #1a1a1a; color: #fff; } }
    }
  `]
})
export class CheckoutConfirmPage implements OnInit {
  private readonly route               = inject(ActivatedRoute);
  private readonly http                = inject(HttpClient);
  private readonly notificationService = inject(NotificationService);

  order   = signal<any>(null);
  loading = signal(true);

  ngOnInit() {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.http.get<any>(`${API}/my/orders/${id}`).subscribe({
      next: o => {
        this.order.set(o);
        this.loading.set(false);
        this.notificationService.refresh();
      },
      error: () => this.loading.set(false),
    });
  }
}
