import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { RegisterRequest } from '../../../shared/models/user.model';

@Component({
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './register.page.html',
  styleUrl: './register.page.scss',
})
export class RegisterPage {
  private readonly fb     = inject(FormBuilder);
  private readonly auth   = inject(AuthService);
  private readonly router = inject(Router);

  loading      = signal(false);
  error        = signal<string | null>(null);
  showPassword = signal(false);

  form = this.fb.group({
    email:     ['', [Validators.required, Validators.email]],
    password:  ['', [Validators.required, Validators.minLength(6)]],
    firstName: ['', Validators.required],
    lastName:  ['', Validators.required],
    phone:     [''],
    marketing: [false],
    terms:     [false, Validators.requiredTrue],
  });

  touched(field: string): boolean {
    const c = this.form.get(field)!;
    return c.invalid && (c.dirty || c.touched);
  }

  togglePassword(): void {
    this.showPassword.update(v => !v);
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      if (this.form.get('terms')?.invalid) {
        this.error.set('Debes aceptar las políticas de privacidad para continuar.');
      }
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    const { email, password, firstName, lastName, phone } = this.form.getRawValue();
    const payload: RegisterRequest = {
      email: email ?? '',
      password: password ?? '',
      firstName: firstName ?? '',
      lastName: lastName ?? '',
      phone: phone ?? '',
    };
    this.auth.register(payload).subscribe({
      next: () => this.router.navigateByUrl('/'),
      error: (e) => {
        this.loading.set(false);
        this.error.set(
          e?.status === 409
            ? 'Este correo ya está registrado.'
            : e?.error?.message ?? 'Error al crear la cuenta.'
        );
      },
    });
  }
}
