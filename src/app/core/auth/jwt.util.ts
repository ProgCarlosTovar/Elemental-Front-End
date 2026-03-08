export interface JwtPayload {
  sub?: string;
  role?: string;   // singular — el backend devuelve "role": "ROLE_USER"
  exp?: number;
  iat?: number;
}

export function decodeJwt(token: string): JwtPayload | null {
  try {
    const payload = token.split('.')[1];
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(json);
  } catch {
    return null;
  }
}

export function isExpired(token: string, nowSeconds = Math.floor(Date.now() / 1000)): boolean {
  const p = decodeJwt(token);
  if (!p?.exp) return false;
  return p.exp <= nowSeconds;
}
export interface JwtPayload {
  sub?: string;
  role?: string;
  name?: string;  // ← añadir esta línea
  exp?: number;
  iat?: number;
}