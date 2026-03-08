import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink, RouterOutlet, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'app-admin-shell',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink],
  templateUrl: './admin-shell.component.html',
  styleUrl: './admin-shell.component.scss',
})
export class AdminShellComponent {
  auth   = inject(AuthService);
  private router = inject(Router);

  currentPath = signal('');

  readonly navLinks = [
    { path: '/admin',            label: 'DASHBOARD',   icon: 'grid' },
    { path: '/admin/products',   label: 'PRODUCTOS',   icon: 'box' },
    { path: '/admin/categories', label: 'CATEGORÍAS',  icon: 'tag' },
    { path: '/admin/orders',     label: 'PEDIDOS',     icon: 'file-text' },
    { path: '/admin/users',      label: 'USUARIOS',    icon: 'users' },
  ];

  constructor() {
    this.router.events.pipe(
      filter(e => e instanceof NavigationEnd)
    ).subscribe((e: any) => {
      this.currentPath.set(e.urlAfterRedirects);
    });
  }

  logout() {
    this.auth.logout();
    this.router.navigate(['/login']);
  }

  isActive(path: string): boolean {
    const current = this.currentPath();
    if (path === '/admin') return current === '/admin';
    return current.startsWith(path);
  }
}