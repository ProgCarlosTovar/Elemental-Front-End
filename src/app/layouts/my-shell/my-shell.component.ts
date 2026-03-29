import { Component, inject, signal, computed } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive, Router, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';

interface NavItem {
  index: string;
  label: string;
  path: string;
  disabled?: boolean;
}

@Component({
  selector: 'app-my-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './my-shell.component.html',
  styleUrl: './my-shell.component.scss',
})
export class MyShellComponent {
  private auth   = inject(AuthService);
  private router = inject(Router);

  // Rastrea la URL actual — se actualiza en cada navegación
  currentUrl = signal(this.router.url);

  // El sidebar se oculta en checkout (no queremos distracciones en el proceso de pago)
  showSidebar = computed(() => !this.currentUrl().includes('/checkout'));


navItems: NavItem[] = [
  { index: '01', label: 'COMPRAS',        path: '/my/orders' },
  { index: '02', label: 'FAVORITOS',      path: '/my/favorites' },
  { index: '03', label: 'MIS DATOS',      path: '/my/profile' },
  { index: '04', label: 'MÉTODO DE PAGO', path: '/my/payment' },
  { index: '05', label: 'NOTIFICACIONES', path: '/my/notifications', disabled: true },
];

  constructor() {
    // Escucha cada cambio de ruta y actualiza currentUrl
    // filter(NavigationEnd) descarta eventos intermedios (NavigationStart, etc.)
    this.router.events.pipe(
      filter(e => e instanceof NavigationEnd)
    ).subscribe((e: any) => this.currentUrl.set(e.urlAfterRedirects));
  }
}