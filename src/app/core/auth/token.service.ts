import { Injectable } from '@angular/core';

const KEY = 'elemental_token';

@Injectable({ providedIn: 'root' })
export class TokenService {
  get(): string | null   { return localStorage.getItem(KEY); }
  set(t: string): void   { localStorage.setItem(KEY, t); }
  clear(): void          { localStorage.removeItem(KEY); }
}
