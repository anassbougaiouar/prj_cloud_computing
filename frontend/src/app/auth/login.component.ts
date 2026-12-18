import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, OnInit, ViewChild, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { AuthService } from './auth.service';

@Component({
  selector: 'app-login',
  imports: [FormsModule],
  template: `
    <section class="login-page">
      <div class="login-card">
        <h1 class="login-title">Gestion commerciale</h1>

        @if (error) {
          <div class="alert alert-danger" role="alert" data-testid="login-error">
            <span>{{ error }}</span>
          </div>
        }

        <form (ngSubmit)="login()" #loginForm="ngForm" novalidate>
          <div class="form-field">
            <label for="username">Nom d’utilisateur</label>
            <input
              id="username"
              type="text"
              class="form-control"
              name="username"
              autocomplete="username"
              placeholder="Nom d’utilisateur"
              [(ngModel)]="username"
              (ngModelChange)="error = ''"
              required
            />
          </div>

          <div class="form-field">
            <label for="password">Mot de passe</label>
            <input
              id="password"
              #passwordInput
              type="password"
              class="form-control"
              name="password"
              autocomplete="current-password"
              placeholder="Mot de passe"
              [(ngModel)]="password"
              (ngModelChange)="error = ''"
              required
            />
          </div>

          <button
            type="submit"
            class="btn btn-primary btn-lg w-100"
            [disabled]="loginForm.invalid || isLoading"
            data-testid="login-submit"
          >
            @if (isLoading) {
              <span class="spinner spinner-light"></span>
              Connexion…
            } @else {
              Se connecter
            }
          </button>
        </form>
      </div>
    </section>
  `,
})
export class LoginComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly auth = inject(AuthService);

  @ViewChild('passwordInput') private passwordInput?: ElementRef<HTMLInputElement>;

  username = '';
  password = '';
  error = '';
  isLoading = false;

  ngOnInit(): void {
    if (this.auth.isAuthenticated()) {
      void this.router.navigateByUrl('/dashboard');
    }
  }

  login(): void {
    this.error = '';
    const username = this.username.trim();

    if (!username || !this.password) {
      this.error = 'Veuillez renseigner votre nom d’utilisateur et votre mot de passe.';
      return;
    }

    this.isLoading = true;

    this.auth.login(username, this.password).subscribe({
      next: () => {
        this.isLoading = false;
        const requested = this.route.snapshot.queryParamMap.get('returnUrl');
        const target = requested && requested.startsWith('/') ? requested : '/dashboard';
        void this.router.navigateByUrl(target);
      },
      error: (error: HttpErrorResponse) => {
        this.isLoading = false;
        this.password = '';
        this.error = this.describeLoginError(error);
        setTimeout(() => this.passwordInput?.nativeElement.focus());
      },
    });
  }

  private describeLoginError(error: HttpErrorResponse): string {
    if (error.status === 0) {
      return 'Impossible de se connecter pour le moment. Vérifiez votre connexion puis réessayez.';
    }

    if (error.status === 401 || (error.status === 400 && error.error?.error === 'invalid_grant')) {
      return 'Identifiants incorrects. Vérifiez votre nom d’utilisateur et votre mot de passe.';
    }

    if (error.status === 429) {
      return 'Trop de tentatives de connexion. Patientez quelques instants avant de réessayer.';
    }

    return 'La connexion a échoué. Vérifiez vos informations puis réessayez.';
  }
}
