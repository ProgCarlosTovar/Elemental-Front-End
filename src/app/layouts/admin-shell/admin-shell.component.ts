import { Component, inject, signal, computed } from '@angular/core';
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
  readonly auth          = inject(AuthService);
  private readonly router = inject(Router);

  currentPath  = signal('');
  sidebarOpen  = signal(false);

  readonly navLinks = [
    { path: '/admin',            label: 'Dashboard',   icon: 'grid' },
    { path: '/admin/products',   label: 'Productos',   icon: 'box' },
    { path: '/admin/categories', label: 'Categorías',  icon: 'tag' },
    { path: '/admin/orders',     label: 'Pedidos',     icon: 'file-text' },
    { path: '/admin/users',      label: 'Usuarios',    icon: 'users' },
  ];

  currentSection = computed(() => {
    const path = this.currentPath();
    if (path.includes('/admin/products'))   return 'Productos';
    if (path.includes('/admin/categories')) return 'Categorías';
    if (path.includes('/admin/orders'))     return 'Pedidos';
    if (path.includes('/admin/users'))      return 'Usuarios';
    return '';
  });

  constructor() {
    this.currentPath.set(this.router.url);

    this.router.events.pipe(
      filter(e => e instanceof NavigationEnd)
    ).subscribe((e: any) => {
      this.currentPath.set(e.urlAfterRedirects);
      this.sidebarOpen.set(false);
    });
  }

  toggleSidebar(): void { this.sidebarOpen.update(v => !v); }
  closeSidebar():  void { this.sidebarOpen.set(false); }

  logout(): void {
    this.auth.logout();
    this.router.navigate(['/login']);
  }

  isActive(path: string): boolean {
    const current = this.currentPath();
    if (path === '/admin') return current === '/admin';
    return current.startsWith(path);
  }
}