import { Component, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';

@Component({
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './register.page.html',
  styleUrl: './register.page.scss',
})
export class RegisterPage {
  private fb     = inject(FormBuilder);
  private auth   = inject(AuthService);
  private router = inject(Router);
  private cdr    = inject(ChangeDetectorRef);

  loading = false;
  error: string | null = null;

  form = this.fb.group({
    email:     ['', [Validators.required, Validators.email]],
    password:  ['', [Validators.required, Validators.minLength(6)]],
    firstName: ['', Validators.required],
    lastName:  ['', Validators.required],
    phone:     [''],
    marketing: [false],
    terms:     [false, Validators.requiredTrue],
  });

  touched(field: string) {
    const c = this.form.get(field)!;
    return c.invalid && (c.dirty || c.touched);
  }

  submit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      if (this.form.get('terms')?.invalid) {
        this.error = 'Debes aceptar las políticas de privacidad para continuar.';
      }
      return;
    }
    this.loading = true;
    this.error   = null;
    this.auth.register(this.form.getRawValue() as any).subscribe({
      next: () => this.router.navigateByUrl('/'),
      error: (e) => {
  this.loading = false;
  this.error = e?.status === 409
    ? 'Este correo ya está registrado.'
    : (e?.error?.message || 'Error al crear la cuenta.');
  this.cdr.detectChanges();
},
    });
  }
}