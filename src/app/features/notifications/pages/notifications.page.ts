import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Router } from '@angular/router';
import { environment } from '../../../../environments/environment';

const API = `${environment.apiUrl}/api`;

interface Notification {
  id: number;
  title: string;
  message: string;
  type: string;
  orderId: number | null;
  read: boolean;
  createdAt: string;
}

@Component({
  standalone: true,
  imports: [CommonModule],
  templateUrl: './notifications.page.html',
  styleUrl: './notifications.page.scss',
})
export class NotificationsPage implements OnInit {
  private http   = inject(HttpClient);
  private router = inject(Router);

  notifications = signal<Notification[]>([]);
  loading       = signal(true);
  error         = signal<string | null>(null);

  private get headers(): HttpHeaders {
    const token = localStorage.getItem('token') ?? sessionStorage.getItem('token') ?? '';
    return new HttpHeaders({ Authorization: `Bearer ${token}` });
  }

  ngOnInit() {
    this.load();
  }

  load() {
    this.http.get<Notification[]>(`${API}/my/notifications`, { headers: this.headers })
      .subscribe({
        next: data => {
          this.notifications.set(data);
          this.loading.set(false);
          this.markAllRead();
        },
        error: () => {
          this.error.set('Error cargando notificaciones');
          this.loading.set(false);
        }
      });
  }

  markAllRead() {
    this.http.put(`${API}/my/notifications/read-all`, {}, { headers: this.headers })
      .subscribe();
  }

  goToOrder(orderId: number | null) {
    if (orderId) this.router.navigate(['/my/orders', orderId]);
  }

  typeIcon(type: string): string {
    const map: Record<string, string> = {
      ORDER_CONFIRMED: '✓',
      ORDER_SHIPPED:   '→',
      ORDER_DELIVERED: '◎',
    };
    return map[type] ?? '·';
  }
}