import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators, AbstractControl, ValidationErrors } from '@angular/forms';
import { RouterLink, ActivatedRoute } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../environments/environment';

const API = `${environment.apiUrl}/api`;

function passwordsMatch(control: AbstractControl): ValidationErrors | null {
  const password = control.get('password')?.value;
  const confirm  = control.get('confirm')?.value;
  return password === confirm ? null : { mismatch: true };
}

@Component({
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './reset-password.page.html',
  styleUrl: './reset-password.page.scss',
})
export class ResetPasswordPage implements OnInit {
  private readonly fb    = inject(FormBuilder);
  private readonly http  = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);

  loading    = signal(false);
  error      = signal<string | null>(null);
  done       = signal(false);
  tokenError = signal(false);

  private token = '';

  form = this.fb.group({
    password: ['', [Validators.required, Validators.minLength(6)]],
    confirm:  ['', Validators.required],
  }, { validators: passwordsMatch });

  ngOnInit() {
    this.token = this.route.snapshot.queryParamMap.get('token') ?? '';
    if (!this.token) this.tokenError.set(true);
  }

  touched(field: string) {
    const c = this.form.get(field)!;
    const invalid = field === 'confirm'
      ? (c.invalid || this.form.hasError('mismatch'))
      : c.invalid;
    return invalid && (c.dirty || c.touched);
  }

  submit() {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.loading.set(true);
    this.error.set(null);
    this.http.post(`${API}/auth/reset-password`, {
      token: this.token,
      newPassword: this.form.value.password,
    }).subscribe({
      next: () => { this.loading.set(false); this.done.set(true); },
      error: (e) => {
        this.loading.set(false);
        if (e?.status === 404) {
          this.tokenError.set(true);
        } else {
          this.error.set('Error al restablecer la contraseña.');
        }
      },
    });
  }
}
