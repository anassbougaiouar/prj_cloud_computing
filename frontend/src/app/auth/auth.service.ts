import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';

import { environment } from '../../environments/environment';
import { JwtPayload, TokenResponse } from '../shared/models';

const TOKEN_KEY = 'cloudnative_token';
const USERNAME_KEY = 'cloudnative_username';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly tokenSignal = signal<string | null>(sessionStorage.getItem(TOKEN_KEY));
  private readonly usernameSignal = signal<string | null>(sessionStorage.getItem(USERNAME_KEY));

  readonly token = this.tokenSignal.asReadonly();
  readonly username = this.usernameSignal.asReadonly();
  readonly roles = computed(() => this.extractRoles(this.tokenSignal()));
  readonly isAdmin = computed(() => this.roles().includes('ADMIN'));
  readonly roleLabel = computed(() => (this.isAdmin() ? 'Administrateur' : 'Utilisateur'));

  login(username: string, password: string): Observable<TokenResponse> {
    const body = new HttpParams()
      .set('grant_type', 'password')
      .set('client_id', environment.keycloakClientId)
      .set('username', username)
      .set('password', password);

    return this.http
      .post<TokenResponse>(
        `${environment.keycloakUrl}/protocol/openid-connect/token`,
        body.toString(),
        { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } },
      )
      .pipe(tap((response) => this.storeSession(response.access_token)));
  }

  logout(): void {
    this.clearSession();
    void this.router.navigateByUrl('/login');
  }

  isAuthenticated(): boolean {
    const token = this.tokenSignal();

    if (!token) {
      return false;
    }

    const payload = this.decodeToken(token);

    if (!payload?.exp || payload.exp * 1000 <= Date.now() + 5000) {
      this.clearSession();
      return false;
    }

    return true;
  }

  getToken(): string | null {
    return this.isAuthenticated() ? this.tokenSignal() : null;
  }

  private storeSession(token: string): void {
    const payload = this.decodeToken(token);
    const username = payload?.preferred_username ?? payload?.sub ?? 'utilisateur';

    sessionStorage.setItem(TOKEN_KEY, token);
    sessionStorage.setItem(USERNAME_KEY, username);
    this.tokenSignal.set(token);
    this.usernameSignal.set(username);
  }

  private clearSession(): void {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(USERNAME_KEY);
    this.tokenSignal.set(null);
    this.usernameSignal.set(null);
  }

  private decodeToken(token: string): JwtPayload | null {
    try {
      const parts = token.split('.');

      if (parts.length < 2) {
        return null;
      }

      let base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      base64 = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');

      const bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
      const json = new TextDecoder().decode(bytes);

      return JSON.parse(json) as JwtPayload;
    } catch {
      return null;
    }
  }

  private extractRoles(token: string | null): string[] {
    if (!token) {
      return [];
    }

    const payload = this.decodeToken(token);
    return payload?.realm_access?.roles ?? [];
  }
}
