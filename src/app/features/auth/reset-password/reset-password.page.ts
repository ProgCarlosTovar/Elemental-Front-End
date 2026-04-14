import { Component, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators, AbstractControl, ValidationErrors } from '@angular/forms';
import { RouterLink, ActivatedRoute } from '@angular/router';
import { HttpClient } from '@angular/common/http';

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
  private fb    = inject(FormBuilder);
  private http  = inject(HttpClient);
  private route = inject(ActivatedRoute);
  private cdr = inject(ChangeDetectorRef);

  loading    = false;
  error: string | null = null;
  done       = false;
  tokenError = false;
  private token = '';

  form = this.fb.group({
    password: ['', [Validators.required, Validators.minLength(6)]],
    confirm:  ['', Validators.required],
  }, { validators: passwordsMatch });

  ngOnInit() {
    this.token = this.route.snapshot.queryParamMap.get('token') ?? '';
    if (!this.token) this.tokenError = true;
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
    this.loading = true;
    this.error   = null;
    this.http.post('http://localhost:8080/api/auth/reset-password', {
    token: this.token,
    newPassword: this.form.value.password,
    }).subscribe({
      next: () => { this.loading = false; this.done = true; this.cdr.detectChanges();},
      error: (e) => {
        this.loading = false;
        if (e?.status === 404) {
          this.tokenError = true;
        } else {
          this.error = 'Error al restablecer la contraseña.';
        }
        this.cdr.detectChanges();
      },
    });
  }
}