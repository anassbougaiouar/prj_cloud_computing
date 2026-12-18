import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';

import { AuthService } from '../auth/auth.service';
import { ApiService } from '../shared/api.service';
import { describeError } from '../shared/errors';
import { getInitials } from '../shared/format';
import { IconComponent } from '../shared/icon.component';
import { Order, Product, Stock } from '../shared/models';
import { PageHeaderComponent } from '../shared/page-header.component';
import { StatCardComponent } from '../shared/stat-card.component';

interface LowStockRow {
  product: Product;
  quantity: number;
}

@Component({
  selector: 'app-dashboard',
  imports: [
    CommonModule,
    RouterLink,
    PageHeaderComponent,
    StatCardComponent,
    IconComponent,
  ],
  template: `
    <app-page-header
      kicker="Vue d’ensemble"
      title="Tableau de bord"
      [subtitle]="'Bonjour ' + displayName() + ', voici l’activité de votre espace.'"
    >
      <span class="today-chip">
        <app-icon name="calendar" [size]="16"></app-icon>
        {{ today | date: 'd MMMM yyyy' }}
      </span>
      <button type="button" class="btn btn-outline" (click)="load()" [disabled]="isLoading">
        <app-icon name="refresh" [size]="16"></app-icon>
        Actualiser
      </button>
    </app-page-header>

    @if (error) {
      <div class="alert alert-danger" role="alert">
        <app-icon name="alert" [size]="18"></app-icon>
        <span>{{ error }}</span>
      </div>
    }

    <div class="stat-grid">
      <app-stat-card
        label="Produits"
        [value]="isLoading ? '…' : products.length"
        hint="Au catalogue"
        icon="box"
        tone="blue"
      ></app-stat-card>
      <app-stat-card
        label="Unités en stock"
        [value]="isLoading ? '…' : totalStockUnits"
        hint="Toutes références"
        icon="layers"
        tone="teal"
      ></app-stat-card>
      <app-stat-card
        label="Commandes"
        [value]="isLoading ? '…' : orders.length"
        hint="Enregistrées"
        icon="cart"
        tone="indigo"
      ></app-stat-card>
      <app-stat-card
        label="Alertes de stock"
        [value]="isLoading ? '…' : lowStockRows.length"
        hint="5 unités ou moins"
        icon="alert"
        tone="amber"
      ></app-stat-card>
    </div>

    <div class="dashboard-grid">
      <section class="panel">
        <div class="panel-header">
          <div>
            <h2>Stock à surveiller</h2>
            <p>Les produits dont la quantité est la plus faible.</p>
          </div>
          <a class="text-link" routerLink="/inventory">
            Gérer les stocks
            <app-icon name="arrow-right" [size]="15"></app-icon>
          </a>
        </div>

        @if (isLoading) {
          <div class="loading-state">
            <span class="spinner"></span>
            Chargement…
          </div>
        } @else if (lowStockRows.length === 0) {
          <div class="empty-state compact">
            <span class="empty-icon">
              <app-icon name="check" [size]="24"></app-icon>
            </span>
            <h3>Aucune alerte</h3>
            <p>Tous les stocks suivis sont à un niveau satisfaisant.</p>
          </div>
        } @else {
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Produit</th>
                  <th>Quantité</th>
                  <th>Statut</th>
                </tr>
              </thead>
              <tbody>
                @for (row of lowStockRows; track row.product.id) {
                  <tr>
                    <td>
                      <div class="cell-main">
                        <span class="product-avatar">{{ row.product.name.charAt(0) }}</span>
                        <div>
                          <div class="cell-title">{{ row.product.name }}</div>
                          <div class="cell-sub">{{ row.product.category }}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <strong>{{ row.quantity }}</strong>
                      <span class="cell-sub"> unité(s)</span>
                    </td>
                    <td>
                      <span
                        [class]="
                          'badge-soft ' + (row.quantity === 0 ? 'badge-danger' : 'badge-warning')
                        "
                      >
                        {{ row.quantity === 0 ? 'Rupture' : 'Stock faible' }}
                      </span>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>

      <section class="panel">
        <div class="panel-header">
          <div>
            <h2>Dernières commandes</h2>
            <p>Les commandes les plus récentes.</p>
          </div>
          <a class="text-link" routerLink="/orders">
            Voir tout
            <app-icon name="arrow-right" [size]="15"></app-icon>
          </a>
        </div>

        @if (isLoading) {
          <div class="loading-state">
            <span class="spinner"></span>
            Chargement…
          </div>
        } @else if (recentOrders.length === 0) {
          <div class="empty-state compact">
            <span class="empty-icon">
              <app-icon name="cart" [size]="24"></app-icon>
            </span>
            <h3>Aucune commande</h3>
            <p>Créez votre première commande pour suivre votre activité.</p>
            <a class="btn btn-primary btn-sm" routerLink="/orders">Créer une commande</a>
          </div>
        } @else {
          <div class="order-list">
            @for (order of recentOrders; track order.id) {
              <div class="order-item">
                <span class="order-avatar">{{ initials(order.customer) }}</span>
                <div class="order-copy">
                  <strong>{{ order.customer }}</strong>
                  <small>{{ productName(order.productId) }} · {{ order.quantity }} unité(s)</small>
                </div>
                <div class="order-meta">
                  <strong>{{ orderTotal(order) | currency: 'EUR' : 'symbol' : '1.2-2' }}</strong>
                  <small>{{ order.createdAt | date: 'd MMM, HH:mm' }}</small>
                </div>
              </div>
            }
          </div>
        }
      </section>
    </div>

    <section class="panel">
      <div class="panel-header">
        <div>
          <h2>Actions rapides</h2>
          <p>Accédez directement aux tâches courantes.</p>
        </div>
      </div>
      <div class="action-grid">
        <a class="action-card" routerLink="/products">
          <span class="action-icon">
            <app-icon name="plus" [size]="18"></app-icon>
          </span>
          <span class="action-copy">
            <strong>Ajouter un produit</strong>
            <small>Enrichir le catalogue</small>
          </span>
          <app-icon class="action-arrow" name="arrow-right" [size]="16"></app-icon>
        </a>
        <a class="action-card" routerLink="/inventory">
          <span class="action-icon">
            <app-icon name="layers" [size]="18"></app-icon>
          </span>
          <span class="action-copy">
            <strong>Mettre à jour les stocks</strong>
            <small>Ajuster les quantités</small>
          </span>
          <app-icon class="action-arrow" name="arrow-right" [size]="16"></app-icon>
        </a>
        <a class="action-card" routerLink="/orders">
          <span class="action-icon">
            <app-icon name="cart" [size]="18"></app-icon>
          </span>
          <span class="action-copy">
            <strong>Créer une commande</strong>
            <small>Enregistrer une vente</small>
          </span>
          <app-icon class="action-arrow" name="arrow-right" [size]="16"></app-icon>
        </a>
      </div>
    </section>
  `,
})
export class DashboardComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);

  readonly displayName = computed(() => this.auth.username() ?? 'Utilisateur');
  readonly today = new Date();

  products: Product[] = [];
  stocks: Stock[] = [];
  orders: Order[] = [];
  isLoading = false;
  error = '';

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.isLoading = true;
    this.error = '';

    forkJoin({
      products: this.api.getProducts(),
      stocks: this.api.getInventory(),
      orders: this.api.getOrders(),
    }).subscribe({
      next: ({ products, stocks, orders }) => {
        this.products = [...products].sort((a, b) => a.name.localeCompare(b.name, 'fr'));
        this.stocks = stocks;
        this.orders = orders;
        this.isLoading = false;
      },
      error: (error: HttpErrorResponse) => {
        this.error = describeError(error, 'Impossible de charger le tableau de bord.');
        this.isLoading = false;
      },
    });
  }

  get totalStockUnits(): number {
    return this.stocks.reduce((total, stock) => total + stock.quantity, 0);
  }

  get lowStockRows(): LowStockRow[] {
    const stockByProduct = new Map(this.stocks.map((stock) => [stock.productId, stock.quantity]));

    return this.products
      .map((product) => ({ product, quantity: stockByProduct.get(product.id) }))
      .filter(
        (row): row is LowStockRow =>
          row.quantity !== undefined && row.quantity !== null && row.quantity <= 5,
      )
      .sort((a, b) => a.quantity - b.quantity)
      .slice(0, 5);
  }

  get recentOrders(): Order[] {
    return [...this.orders]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 5);
  }

  productName(productId: number): string {
    return this.products.find((product) => product.id === productId)?.name ?? 'Produit indisponible';
  }

  orderTotal(order: Order): number {
    const product = this.products.find((item) => item.id === order.productId);
    return order.quantity * (product?.price ?? 0);
  }

  initials(name: string): string {
    return getInitials(name);
  }
}
