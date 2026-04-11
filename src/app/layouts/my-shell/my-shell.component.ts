import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive, Router, NavigationEnd } from '@angular/router';
import { CommonModule } from '@angular/common';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { filter } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { environment } from '../../../environments/environment';

const API = `${environment.apiUrl}/api`;

interface NavItem {
  index: string;
  label: string;
  path: string;
  disabled?: boolean;
}

@Component({
  selector: 'app-my-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, CommonModule],
  templateUrl: './my-shell.component.html',
  styleUrl: './my-shell.component.scss',
})
export class MyShellComponent implements OnInit {
  private auth   = inject(AuthService);
  private router = inject(Router);
  private http   = inject(HttpClient);

  currentUrl  = signal(this.router.url);
  unreadCount = signal(0);

  showSidebar = computed(() => !this.currentUrl().includes('/checkout'));

  navItems: NavItem[] = [
    { index: '01', label: 'COMPRAS',        path: '/my/orders' },
    { index: '02', label: 'FAVORITOS',      path: '/my/favorites' },
    { index: '03', label: 'MIS DATOS',      path: '/my/profile' },
    { index: '04', label: 'MÉTODO DE PAGO', path: '/my/payment' },
    { index: '05', label: 'NOTIFICACIONES', path: '/my/notifications' },
  ];

  private get headers(): HttpHeaders {
    const token = localStorage.getItem('token') ?? sessionStorage.getItem('token') ?? '';
    return new HttpHeaders({ Authorization: `Bearer ${token}` });
  }

  constructor() {
    this.router.events.pipe(
      filter(e => e instanceof NavigationEnd)
    ).subscribe((e: any) => {
      this.currentUrl.set(e.urlAfterRedirects);
      // Refrescar badge al navegar
      this.loadUnreadCount();
    });
  }

  ngOnInit() {
    this.loadUnreadCount();
  }

loadUnreadCount() {
  const token = localStorage.getItem('token') ?? sessionStorage.getItem('token') ?? '';
  if (!token) return; // no llamar si no hay token
  this.http.get<{ count: number }>(`${API}/my/notifications/unread-count`, { headers: this.headers })
    .subscribe({
      next: res => this.unreadCount.set(res.count),
      error: () => this.unreadCount.set(0)
    });
}
}