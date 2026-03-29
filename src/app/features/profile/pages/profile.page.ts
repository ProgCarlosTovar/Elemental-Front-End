import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { AuthService } from '../../../core/auth/auth.service';
import { environment } from '../../../../environments/environment';

interface UserProfile {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
}

@Component({
  standalone: true,
 imports: [CommonModule],
  templateUrl: './profile.page.html',
  styleUrl: './profile.page.scss',
})
export class ProfilePage implements OnInit {
  auth         = inject(AuthService);
  private http   = inject(HttpClient);
  private router = inject(Router);

  profile     = signal<UserProfile | null>(null);
  deleting    = signal(false);
  showConfirm = signal(false);

  ngOnInit() {
    if (!this.auth.isAuthenticated()) {
      this.router.navigateByUrl('/login');
      return;
    }
    this.http.get<UserProfile>(`${environment.apiUrl}/api/my/profile`).subscribe({
      next: p => this.profile.set(p),
    });
  }

  fullName() {
    const p = this.profile();
    if (!p) return '';
    return `${p.firstName} ${p.lastName}`.toUpperCase();
  }

  logout() {
    this.auth.logout();
    this.router.navigateByUrl('/');
  }

  confirmDelete() { this.showConfirm.set(true); }
  cancelDelete()  { this.showConfirm.set(false); }

  deleteAccount() {
    this.deleting.set(true);
    this.http.delete(`${environment.apiUrl}/api/my/profile`).subscribe({
      next: () => {
        this.auth.logout();
        this.router.navigateByUrl('/');
      },
      error: () => {
        this.deleting.set(false);
        this.showConfirm.set(false);
        alert('Error al eliminar la cuenta. Inténtalo de nuevo.');
      }
    });
  }
}