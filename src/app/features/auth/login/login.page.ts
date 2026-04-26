import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { LoginRequest } from '../../../shared/models/user.model';

@Component({
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './login.page.html',
  styleUrl: './login.page.scss',
})
export class LoginPage {
  private readonly fb     = inject(FormBuilder);
  private readonly auth   = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route  = inject(ActivatedRoute);

  loading      = signal(false);
  error        = signal<string | null>(null);
  showPassword = signal(false);
  privacyModalOpen = signal(false);

  form = this.fb.group({
    email:    ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  touched(field: string): boolean {
    const c = this.form.get(field)!;
    return c.invalid && (c.dirty || c.touched);
  }

  togglePassword(): void {
    this.showPassword.update(v => !v);
  }

  openPrivacyModal(): void {
    this.privacyModalOpen.set(true);
  }

  closePrivacyModal(): void {
    this.privacyModalOpen.set(false);
  }

  submit(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.loading.set(true);
    this.error.set(null);
    const { email, password } = this.form.getRawValue();
    const payload: LoginRequest = {
      email: email ?? '',
      password: password ?? '',
    };
    this.auth.login(payload).subscribe({
      next: () => {
        this.loading.set(false);
        this.router.navigateByUrl(this.getSafeReturnUrl());
      },
      error: (e) => {
        this.loading.set(false);
        this.error.set(
          e?.status === 401 || e?.status === 403
            ? 'Credenciales incorrectas. ¿No tienes cuenta? Regístrate abajo.'
            : e?.error?.message ?? 'Error al iniciar sesión.'
        );
      },
    });
  }

  private getSafeReturnUrl(): string {
    const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl') ?? '/';
    return returnUrl.startsWith('/') && !returnUrl.startsWith('//') ? returnUrl : '/';
  }
}
