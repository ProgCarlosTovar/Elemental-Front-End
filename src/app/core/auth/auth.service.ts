import { Injectable, computed, signal, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { tap } from 'rxjs/operators';
import { TokenService } from './token.service';
import { decodeJwt, isExpired, JwtPayload } from './jwt.util';
import { AuthResponse, LoginRequest, RegisterRequest } from '../../shared/models/user.model';
import { environment } from '../../../environments/environment';

const API = `${environment.apiUrl}/api`;

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http   = inject(HttpClient);
  private readonly tokens = inject(TokenService);

  private readonly tokenSig = signal<string | null>(this.tokens.get());

  private readonly payload = computed<JwtPayload | null>(() => {
    const t = this.tokenSig();
    return t ? decodeJwt(t) : null;
  }); 

  // Public signals
  isAuthenticated = computed(() => {
    const t = this.tokenSig();
    return !!t && !isExpired(t);
  });

  // role singular — el backend devuelve { role: "ROLE_USER" }
  role = computed(() => this.payload()?.role ?? null);

  isAdmin = computed(() => this.role() === 'ROLE_ADMIN');

email = computed(() => this.payload()?.sub ?? null);
name  = computed(() => this.payload()?.name ?? this.payload()?.sub ?? null);
  // --------------------------------------------------------

  token(): string | null {
    return this.isAuthenticated() ? this.tokenSig() : null;
  }

  login(body: LoginRequest) {
    return this.http.post<AuthResponse>(`${API}/auth/login`, body).pipe(
      tap(res => this.save(res.token))
    );
  }

  register(body: RegisterRequest) {
    return this.http.post<AuthResponse>(`${API}/auth/register`, body).pipe(
      tap(res => this.save(res.token))
    );
  }

  logout(): void {
    this.tokens.clear();
    this.tokenSig.set(null);
  }

  private save(token: string): void {
    this.tokens.set(token);
    this.tokenSig.set(token);
  }
}
