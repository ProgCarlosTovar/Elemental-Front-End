import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive, Router, NavigationEnd } from '@angular/router';
import { CommonModule } from '@angular/common';
import { filter } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { NotificationService } from '../../core/state/notification.service';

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
  private auth                 = inject(AuthService);
  private router               = inject(Router);
  readonly notificationService = inject(NotificationService);

  currentUrl  = signal(this.router.url);
  showSidebar = computed(() => !this.currentUrl().includes('/checkout'));

  navItems: NavItem[] = [
    { index: '01', label: 'COMPRAS',        path: '/my/orders' },
    { index: '02', label: 'FAVORITOS',      path: '/my/favorites' },
    { index: '03', label: 'MIS DATOS',      path: '/my/profile' },
    { index: '04', label: 'MÉTODO DE PAGO', path: '/my/payment' },
    { index: '05', label: 'NOTIFICACIONES', path: '/my/notifications' },
    { index: '06', label: 'MIS DIRECCIONES', path: '/my/addresses' },
  ];

  adaptNavToRole() {
  if (this.auth.isAdmin()) {
    this.navItems = [
      { index: '01', label: 'MIS DATOS', path: '/my/profile' },
    ];
  }
}

  constructor() {
    this.router.events.pipe(
      filter(e => e instanceof NavigationEnd)
    ).subscribe((e: any) => {
      this.currentUrl.set(e.urlAfterRedirects);
      this.notificationService.refresh();
    });
  }

  ngOnInit() {
    this.notificationService.refresh();
    this.adaptNavToRole();
  }
}