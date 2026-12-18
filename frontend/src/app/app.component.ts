import { Component, DestroyRef, HostListener, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';

import { AuthService } from './auth/auth.service';
import { getInitials } from './shared/format';
import { IconComponent } from './shared/icon.component';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, IconComponent],
  template: `
    <div class="app-shell">
      @if (!isLoginPage()) {
        <div
          class="sidebar-backdrop"
          [class.show]="menuOpen"
          (click)="closeMenu()"
          aria-hidden="true"
        ></div>

        <aside class="sidebar" [class.open]="menuOpen" aria-label="Navigation principale">
          <a class="sidebar-brand" routerLink="/dashboard" (click)="closeMenu()">
            <span class="brand-icon">
              <app-icon name="box" [size]="22"></app-icon>
            </span>
            <span class="brand-text">
              <strong>Gestion commerciale</strong>
              <small>Produits · Stocks · Commandes</small>
            </span>
          </a>

          <nav class="sidebar-nav">
            <p class="nav-section">Menu</p>
            <a
              class="nav-item"
              routerLink="/dashboard"
              routerLinkActive="active"
              [routerLinkActiveOptions]="{ exact: true }"
              (click)="closeMenu()"
              data-testid="nav-dashboard"
            >
              <app-icon name="dashboard" [size]="19"></app-icon>
              <span>Tableau de bord</span>
            </a>
            <a
              class="nav-item"
              routerLink="/products"
              routerLinkActive="active"
              (click)="closeMenu()"
              data-testid="nav-products"
            >
              <app-icon name="box" [size]="19"></app-icon>
              <span>Produits</span>
            </a>
            <a
              class="nav-item"
              routerLink="/inventory"
              routerLinkActive="active"
              (click)="closeMenu()"
              data-testid="nav-inventory"
            >
              <app-icon name="layers" [size]="19"></app-icon>
              <span>Stocks</span>
            </a>
            <a
              class="nav-item"
              routerLink="/orders"
              routerLinkActive="active"
              (click)="closeMenu()"
              data-testid="nav-orders"
            >
              <app-icon name="cart" [size]="19"></app-icon>
              <span>Commandes</span>
            </a>
            @if (auth.isAdmin()) {
              <a
                class="nav-item"
                routerLink="/admin"
                routerLinkActive="active"
                (click)="closeMenu()"
                data-testid="nav-admin"
              >
                <app-icon name="shield" [size]="19"></app-icon>
                <span>Administration</span>
              </a>
            }
          </nav>

          <div class="sidebar-footer">
            <div class="user-card">
              <span class="avatar">{{ initials() }}</span>
              <div class="user-meta">
                <strong>{{ displayName() }}</strong>
                <small>{{ auth.roleLabel() }}</small>
              </div>
              <button
                type="button"
                class="icon-button"
                (click)="auth.logout()"
                aria-label="Se déconnecter"
                title="Se déconnecter"
                data-testid="logout"
              >
                <app-icon name="logout" [size]="18"></app-icon>
              </button>
            </div>
            <p class="sidebar-copyright">© 2026 Gestion commerciale</p>
          </div>
        </aside>
      }

      <div class="app-main" [class.login-mode]="isLoginPage()">
        @if (!isLoginPage()) {
          <header class="mobile-topbar">
            <button
              type="button"
              class="icon-button"
              (click)="menuOpen = !menuOpen"
              [attr.aria-expanded]="menuOpen"
              aria-label="Ouvrir la navigation"
            >
              <app-icon [name]="menuOpen ? 'close' : 'menu'" [size]="22"></app-icon>
            </button>
            <span class="mobile-brand">
              <span class="brand-icon">
                <app-icon name="box" [size]="17"></app-icon>
              </span>
              Gestion commerciale
            </span>
            <span class="avatar avatar-sm">{{ initials() }}</span>
          </header>
        }

        <main class="app-content">
          <router-outlet></router-outlet>
        </main>
      </div>
    </div>
  `,
})
export class AppComponent {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly displayName = computed(() => this.auth.username() ?? 'Utilisateur');
  readonly initials = computed(() => getInitials(this.displayName()));
  readonly isLoginPage = signal(this.router.url.startsWith('/login'));

  menuOpen = false;

  constructor() {
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((event) => {
        this.isLoginPage.set(event.urlAfterRedirects.startsWith('/login'));
        this.closeMenu();
      });
  }

  closeMenu(): void {
    this.menuOpen = false;
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.closeMenu();
  }
}
