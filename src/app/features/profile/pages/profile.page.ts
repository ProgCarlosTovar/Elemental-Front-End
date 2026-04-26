import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { AuthService } from '../../../core/auth/auth.service';
import { environment } from '../../../../environments/environment';
import { AuthResponse } from '../../../shared/models/user.model';

interface UserProfile {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
}

@Component({
  standalone: true,
 imports: [CommonModule, FormsModule],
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
  editingPassword = signal(false);
  changingPassword = signal(false);
  editingEmail = signal(false);
  editingPhone = signal(false);
  savingEmail = signal(false);
  savingPhone = signal(false);
  showCurrentPassword = signal(false);
  showEmailPassword = signal(false);
  showNewPassword = signal(false);
  passwordError = signal('');
  newPasswordError = signal('');
  newPasswordTouched = signal(false);
  passwordSuccess = signal('');
  profileMessage = signal('');
  profileError = signal('');
  passwordForm = {
    currentPassword: '',
    newPassword: '',
  };
  emailForm = {
    currentPassword: '',
    newEmail: '',
  };
  phoneForm = {
    prefix: '+34',
    phone: '',
  };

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

  isDetailsView() {
    return !this.editingPassword() && !this.editingEmail() && !this.editingPhone();
  }

  openPasswordForm() {
    this.closeEditors();
    this.editingPassword.set(true);
    this.passwordError.set('');
    this.newPasswordError.set('');
    this.newPasswordTouched.set(false);
    this.passwordSuccess.set('');
    this.showCurrentPassword.set(false);
    this.showNewPassword.set(false);
    this.passwordForm = {
      currentPassword: '',
      newPassword: '',
    };
  }

  closePasswordForm() {
    this.editingPassword.set(false);
    this.passwordError.set('');
    this.newPasswordError.set('');
    this.newPasswordTouched.set(false);
  }

  openEmailForm() {
    this.closeEditors();
    this.editingEmail.set(true);
    this.emailForm = {
      currentPassword: '',
      newEmail: '',
    };
  }

  openPhoneForm() {
    this.closeEditors();
    const rawPhone = this.profile()?.phone || '';
    this.editingPhone.set(true);
    this.phoneForm = this.splitPhone(rawPhone);
  }

  closeEditors() {
    this.editingPassword.set(false);
    this.editingEmail.set(false);
    this.editingPhone.set(false);
    this.profileMessage.set('');
    this.profileError.set('');
    this.passwordError.set('');
    this.newPasswordError.set('');
    this.newPasswordTouched.set(false);
    this.showCurrentPassword.set(false);
    this.showEmailPassword.set(false);
    this.showNewPassword.set(false);
  }

  toggleEmailPasswordVisibility() {
    this.showEmailPassword.update(value => !value);
  }

  updateEmail() {
    const currentPassword = this.emailForm.currentPassword.trim();
    const newEmail = this.emailForm.newEmail.trim();

    this.profileError.set('');
    this.profileMessage.set('');

    if (!currentPassword || !newEmail) {
      this.profileError.set('Completa los campos obligatorios.');
      return;
    }

    this.savingEmail.set(true);
    this.http.patch<AuthResponse>(`${environment.apiUrl}/api/my/profile/email`, {
      currentPassword,
      newEmail,
    }).subscribe({
      next: res => {
        this.savingEmail.set(false);
        this.auth.replaceToken(res.token);
        this.profile.update(profile => profile ? { ...profile, email: res.email || newEmail } : profile);
        this.closeEditors();
        this.profileMessage.set('Email actualizado correctamente.');
      },
      error: err => {
        this.savingEmail.set(false);
        this.profileError.set(err?.error?.message || 'No se pudo actualizar el email.');
      }
    });
  }

  updatePhone() {
    const prefix = this.phoneForm.prefix.trim() || '+34';
    const phone = this.phoneForm.phone.trim();

    this.profileError.set('');
    this.profileMessage.set('');

    if (!phone) {
      this.profileError.set('Introduce un número de teléfono.');
      return;
    }

    const current = this.profile();
    if (!current) return;

    const nextPhone = `${prefix} ${phone}`.trim();
    this.savingPhone.set(true);
    this.http.put<UserProfile>(`${environment.apiUrl}/api/my/profile`, {
      firstName: current.firstName,
      lastName: current.lastName,
      phone: nextPhone,
    }).subscribe({
      next: profile => {
        this.savingPhone.set(false);
        this.profile.set(profile);
        this.closeEditors();
        this.profileMessage.set('Teléfono actualizado correctamente.');
      },
      error: err => {
        this.savingPhone.set(false);
        this.profileError.set(err?.error?.message || 'No se pudo actualizar el teléfono.');
      }
    });
  }

  toggleCurrentPasswordVisibility() {
    this.showCurrentPassword.update(value => !value);
  }

  toggleNewPasswordVisibility() {
    this.showNewPassword.update(value => !value);
  }

  onNewPasswordFocus() {
    this.newPasswordTouched.set(true);
    this.validateNewPasswordField();
  }

  onNewPasswordInput() {
    if (this.newPasswordTouched()) {
      this.validateNewPasswordField();
    }
  }

  shouldShowNewPasswordHelp(): boolean {
    const newPassword = this.passwordForm.newPassword.trim();
    return !this.newPasswordError() && !this.isSecurePassword(newPassword);
  }

  changePassword() {
    const currentPassword = this.passwordForm.currentPassword.trim();
    const newPassword = this.passwordForm.newPassword.trim();

    this.passwordError.set('');
    this.newPasswordError.set('');
    this.newPasswordTouched.set(true);
    this.passwordSuccess.set('');

    if (!currentPassword) {
      this.passwordError.set('Introduce tu contraseña actual.');
      return;
    }

    if (!newPassword) {
      this.validateNewPasswordField();
      return;
    }

    if (!this.isSecurePassword(newPassword)) {
      this.validateNewPasswordField();
      return;
    }

    this.changingPassword.set(true);
    this.http.patch<void>(`${environment.apiUrl}/api/my/profile/password`, {
      currentPassword,
      newPassword,
    }).subscribe({
      next: () => {
        this.changingPassword.set(false);
        this.editingPassword.set(false);
        this.passwordForm = {
          currentPassword: '',
          newPassword: '',
        };
        this.passwordSuccess.set('Contraseña actualizada correctamente.');
      },
      error: err => {
        this.changingPassword.set(false);
        this.passwordError.set(err?.error?.message || 'No se pudo cambiar la contraseña.');
      }
    });
  }

  private isSecurePassword(value: string): boolean {
    return value.length >= 8
      && /[A-Z]/.test(value)
      && /[a-z]/.test(value)
      && /\d/.test(value);
  }

  private validateNewPasswordField() {
    const newPassword = this.passwordForm.newPassword.trim();

    if (!newPassword) {
      this.newPasswordError.set('Este campo es obligatorio.');
      return;
    }

    if (!this.isSecurePassword(newPassword)) {
      this.newPasswordError.set('La contraseña no cumple los requisitos.');
      return;
    }

    this.newPasswordError.set('');
  }

  private splitPhone(value: string) {
    const trimmed = value.trim();
    const match = trimmed.match(/^(\+\d{1,4})\s*(.*)$/);

    if (!match) {
      return { prefix: '+34', phone: trimmed };
    }

    return {
      prefix: match[1],
      phone: match[2],
    };
  }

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
