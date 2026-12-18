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
  selector: 'app-admin',
  imports: [CommonModule, RouterLink, PageHeaderComponent, StatCardComponent, IconComponent],
  template: `
    <app-page-header
      kicker="Administration"
      title="Administration"
      subtitle="Vue d’ensemble et accès rapides pour gérer votre espace."
    >
      @if (auth.isAdmin()) {
        <button type="button" class="btn btn-outline" (click)="load()" [disabled]="isLoading">
          <app-icon name="refresh" [size]="16"></app-icon>
          Actualiser
        </button>
      }
    </app-page-header>

    @if (!auth.isAdmin()) {
      <section class="panel access-card" data-testid="access-denied">
        <span class="access-icon">
          <app-icon name="lock" [size]="28"></app-icon>
        </span>
        <h1>Accès réservé</h1>
        <p>
          Cette section est réservée aux administrateurs. Vous pouvez continuer à gérer les
          produits, les stocks et les commandes depuis votre espace.
        </p>
        <a class="btn btn-primary" routerLink="/dashboard">Retour au tableau de bord</a>
      </section>
    } @else {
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
        <app-stat-card
          label="Unités en stock"
          [value]="isLoading ? '…' : totalStockUnits"
          hint="Toutes références"
          icon="layers"
          tone="teal"
        ></app-stat-card>
      </div>

      <div class="dashboard-grid">
        <section class="panel">
          <div class="panel-header">
            <div>
              <h2>Actions de gestion</h2>
              <p>Accédez rapidement aux sections de votre espace.</p>
            </div>
          </div>
          <div class="action-grid action-grid-vertical">
            <a class="action-card" routerLink="/products">
              <span class="action-icon">
                <app-icon name="box" [size]="18"></app-icon>
              </span>
              <span class="action-copy">
                <strong>Gérer le catalogue</strong>
                <small>Consulter et ajouter des produits</small>
              </span>
              <app-icon class="action-arrow" name="arrow-right" [size]="16"></app-icon>
            </a>
            <a class="action-card" routerLink="/inventory">
              <span class="action-icon">
                <app-icon name="layers" [size]="18"></app-icon>
              </span>
              <span class="action-copy">
                <strong>Gérer les stocks</strong>
                <small>Ajuster les quantités disponibles</small>
              </span>
              <app-icon class="action-arrow" name="arrow-right" [size]="16"></app-icon>
            </a>
            <a class="action-card" routerLink="/orders">
              <span class="action-icon">
                <app-icon name="cart" [size]="18"></app-icon>
              </span>
              <span class="action-copy">
                <strong>Gérer les commandes</strong>
                <small>Créer et suivre les ventes</small>
              </span>
              <app-icon class="action-arrow" name="arrow-right" [size]="16"></app-icon>
            </a>
          </div>
        </section>

        <section class="panel">
          <div class="panel-header">
            <div>
              <h2>Votre accès</h2>
              <p>Informations sur votre compte.</p>
            </div>
          </div>
          <div class="panel-body">
            <div class="admin-profile">
              <span class="avatar">{{ initials() }}</span>
              <div>
                <strong>{{ displayName() }}</strong>
                <small>{{ auth.roleLabel() }}</small>
              </div>
            </div>
            <span class="badge-soft badge-blue">
              <app-icon name="shield" [size]="14"></app-icon>
              Accès administrateur
            </span>
            <p class="admin-note">
              Vous disposez des droits nécessaires pour gérer l’ensemble des données de votre espace.
            </p>
          </div>
        </section>
      </div>

      <section class="panel">
        <div class="panel-header">
          <div>
            <h2>Dernières commandes</h2>
            <p>Activité récente de votre espace.</p>
          </div>
          <a class="text-link" routerLink="/orders">
            Voir toutes les commandes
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
            <p>Les commandes récentes apparaîtront ici.</p>
          </div>
        } @else {
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>N°</th>
                  <th>Client</th>
                  <th>Produit</th>
                  <th>Qté</th>
                  <th class="text-right">Total</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                @for (order of recentOrders; track order.id) {
                  <tr>
                    <td class="cell-sub">CMD-{{ order.id }}</td>
                    <td>
                      <div class="cell-title">{{ order.customer }}</div>
                    </td>
                    <td>{{ productName(order.productId) }}</td>
                    <td>{{ order.quantity }}</td>
                    <td class="text-right">
                      <strong>{{ orderTotal(order) | currency: 'EUR' : 'symbol' : '1.2-2' }}</strong>
                    </td>
                    <td class="cell-sub">{{ order.createdAt | date: 'dd MMM yyyy, HH:mm' }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>
    }
  `,
})
export class AdminComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);

  readonly displayName = computed(() => this.auth.username() ?? 'Utilisateur');
  readonly initials = computed(() => getInitials(this.displayName()));

  products: Product[] = [];
  stocks: Stock[] = [];
  orders: Order[] = [];
  isLoading = false;
  error = '';

  ngOnInit(): void {
    if (this.auth.isAdmin()) {
      this.load();
    }
  }

  load(): void {
    if (!this.auth.isAdmin()) {
      return;
    }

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
        this.error = describeError(error, 'Impossible de charger la vue d’ensemble.');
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
      .sort((a, b) => a.quantity - b.quantity);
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
}
