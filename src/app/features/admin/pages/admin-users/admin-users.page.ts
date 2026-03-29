import { Component, OnInit, signal, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../../../environments/environment';

export interface AdminUser {
  id: number;
  email: string;
  role: string;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
}

export interface EditUserForm {
  firstName: string;
  lastName: string;
  phone: string;
  role: string;
  newPassword: string;
}

@Component({
  selector: 'app-admin-users',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-users.page.html',
  styleUrls: ['./admin-users.page.scss']
})
export class AdminUsersPage implements OnInit {
  private http = inject(HttpClient);
  private readonly API = `${environment.apiUrl}/api`;

  // ── Data ──────────────────────────────────────────
  users = signal<AdminUser[]>([]);
  loading = signal(true);
  error = signal<string | null>(null);

  // ── Filtros ───────────────────────────────────────
  searchQuery = signal('');
  filterRole = signal<'ALL' | 'ROLE_USER' | 'ROLE_ADMIN'>('ALL');

  filteredUsers = computed(() => {
    const q = this.searchQuery().toLowerCase().trim();
    const role = this.filterRole();
    return this.users().filter(u => {
      const matchesSearch =
        !q ||
        u.email.toLowerCase().includes(q) ||
        (u.firstName ?? '').toLowerCase().includes(q) ||
        (u.lastName ?? '').toLowerCase().includes(q);
      const matchesRole = role === 'ALL' || u.role === role;
      return matchesSearch && matchesRole;
    });
  });

  totalUsers   = computed(() => this.users().length);
  totalAdmins  = computed(() => this.users().filter(u => u.role === 'ROLE_ADMIN').length);
  totalClients = computed(() => this.users().filter(u => u.role === 'ROLE_USER').length);

  // ── Modal edición ─────────────────────────────────
  editingUser  = signal<AdminUser | null>(null);
  editForm     = signal<EditUserForm>({ firstName: '', lastName: '', phone: '', role: '', newPassword: '' });
  saving       = signal(false);
  saveError    = signal<string | null>(null);
  saveSuccess  = signal(false);
  showPassword = signal(false);

  // ── Modal borrado ─────────────────────────────────
  deletingUser = signal<AdminUser | null>(null);
  deleting     = signal(false);
  deleteError  = signal<string | null>(null);

  ngOnInit(): void { this.loadUsers(); }

  private getAuthHeaders(): HttpHeaders {
    const token = localStorage.getItem('token') ?? sessionStorage.getItem('token') ?? '';
    return new HttpHeaders({ Authorization: `Bearer ${token}` });
  }

  // ── Carga ─────────────────────────────────────────
  loadUsers(): void {
    this.loading.set(true);
    this.error.set(null);
    this.http.get<AdminUser[]>(`${this.API}/admin/users`, { headers: this.getAuthHeaders() })
      .subscribe({
        next: data  => { this.users.set(data); this.loading.set(false); },
        error: ()   => { this.error.set('Error al cargar los usuarios.'); this.loading.set(false); }
      });
  }

  // ── Helpers ───────────────────────────────────────
  fullName(user: AdminUser): string {
    const parts = [user.firstName, user.lastName].filter(Boolean);
    return parts.length ? parts.join(' ') : '—';
  }

  onSearch(value: string): void { this.searchQuery.set(value); }
  setFilter(role: 'ALL' | 'ROLE_USER' | 'ROLE_ADMIN'): void { this.filterRole.set(role); }

  // ── Edición ───────────────────────────────────────
  openEdit(user: AdminUser): void {
    this.editingUser.set(user);
    this.editForm.set({
      firstName:   user.firstName ?? '',
      lastName:    user.lastName  ?? '',
      phone:       user.phone     ?? '',
      role:        user.role,
      newPassword: ''
    });
    this.saveError.set(null);
    this.saveSuccess.set(false);
    this.showPassword.set(false);
  }

  closeEdit(): void { if (!this.saving()) this.editingUser.set(null); }

  saveEdit(): void {
    const user = this.editingUser();
    if (!user) return;
    this.saving.set(true);
    this.saveError.set(null);

    const form = this.editForm();
    const body: Record<string, string> = {
      firstName: form.firstName,
      lastName:  form.lastName,
      phone:     form.phone,
      role:      form.role
    };
    if (form.newPassword.trim()) body['password'] = form.newPassword.trim();

    this.http.put<AdminUser>(`${this.API}/admin/users/${user.id}`, body, { headers: this.getAuthHeaders() })
      .subscribe({
        next: updated => {
          this.users.update(list => list.map(u => u.id === updated.id ? updated : u));
          this.saving.set(false);
          this.saveSuccess.set(true);
          setTimeout(() => { this.editingUser.set(null); this.saveSuccess.set(false); }, 1200);
        },
        error: () => { this.saveError.set('Error al guardar. Inténtalo de nuevo.'); this.saving.set(false); }
      });
  }

  updateForm(field: keyof EditUserForm, value: string): void {
    this.editForm.update(f => ({ ...f, [field]: value }));
  }

  onPhoneInput(input: HTMLInputElement): void {
    const clean = input.value.replace(/\D/g, '').slice(0, 9);
    input.value = clean;
    this.updateForm('phone', clean);
  }

  // ── Borrado ───────────────────────────────────────
  openDelete(user: AdminUser): void { this.deletingUser.set(user); this.deleteError.set(null); }
  closeDelete(): void { if (!this.deleting()) this.deletingUser.set(null); }

  confirmDelete(): void {
    const user = this.deletingUser();
    if (!user) return;
    this.deleting.set(true);
    this.deleteError.set(null);

    this.http.delete(`${this.API}/admin/users/${user.id}`, { headers: this.getAuthHeaders() })
      .subscribe({
        next: () => {
          this.users.update(list => list.filter(u => u.id !== user.id));
          this.deleting.set(false);
          this.deletingUser.set(null);
        },
        error: () => { this.deleteError.set('Error al eliminar. Inténtalo de nuevo.'); this.deleting.set(false); }
      });
  }
}