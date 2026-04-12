import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Router } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { NotificationService } from '../../../core/state/notification.service';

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
  private readonly http                = inject(HttpClient);
  private readonly router              = inject(Router);
  private readonly notificationService = inject(NotificationService);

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
        },
        error: () => {
          this.error.set('Error cargando notificaciones');
          this.loading.set(false);
        }
      });
  }

  openNotification(n: Notification) {
    if (!n.read) {
      this.http.put(`${API}/my/notifications/${n.id}/read`, {}, { headers: this.headers })
        .subscribe({
          next: () => {
            this.notifications.update(list =>
              list.map(item => item.id === n.id ? { ...item, read: true } : item)
            );
            this.notificationService.refresh();
          }
        });
    }
    if (n.orderId) {
      this.router.navigate(['/my/orders', n.orderId]);
    }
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