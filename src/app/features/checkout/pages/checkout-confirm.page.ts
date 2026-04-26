import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../environments/environment';
import { NotificationService } from '../../../core/state/notification.service';
import { Order } from '../../../shared/models/order.model';

const API = `${environment.apiUrl}/api`;

@Component({
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './checkout-confirm.page.html',
  styleUrl: './checkout-confirm.page.scss',
})
export class CheckoutConfirmPage implements OnInit {
  private readonly route               = inject(ActivatedRoute);
  private readonly http                = inject(HttpClient);
  private readonly notificationService = inject(NotificationService);

  order   = signal<Order | null>(null);
  loading = signal(true);

  ngOnInit() {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.http.get<Order>(`${API}/my/orders/${id}`).subscribe({
      next: o => {
        this.order.set(o);
        this.loading.set(false);
        this.notificationService.refresh();
      },
      error: () => this.loading.set(false),
    });
  }
}
