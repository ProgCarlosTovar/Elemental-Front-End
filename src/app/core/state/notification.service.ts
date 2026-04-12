import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { AuthService } from '../auth/auth.service';
import { environment } from '../../../environments/environment';

const API = `${environment.apiUrl}/api`;

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  readonly unreadCount = signal(0);

  refresh(): void {
    if (!this.auth.isAuthenticated()) return;
    this.http
      .get<{ count: number }>(`${API}/my/notifications/unread-count`)
      .subscribe({
        next: res => this.unreadCount.set(res.count),
        error: ()  => {},
      });
  }

  resetUnread(): void {
    this.unreadCount.set(0);
  }
}
